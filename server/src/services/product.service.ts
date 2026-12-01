import type { DataStore } from '../data/store.js';
import type { Product } from '../types.js';
import { AppError } from '../utils/app-error.js';
import { generateProductId } from '../utils/ids.js';
import type { CreateProductInput, ProductQuery, UpdateProductInput } from '../validators/product.validators.js';

type SortKey = NonNullable<ProductQuery['sort']>;

const comparators: Record<SortKey, (a: Product, b: Product) => number> = {
  name_asc: (a, b) => a.name.localeCompare(b.name),
  name_desc: (a, b) => b.name.localeCompare(a.name),
  price_asc: (a, b) => a.price - b.price,
  price_desc: (a, b) => b.price - a.price,
  stock_asc: (a, b) => a.quantity - b.quantity,
  stock_desc: (a, b) => b.quantity - a.quantity,
};

const normalise = (value: string): string => value.trim().toLowerCase();

export class ProductService {
  constructor(private readonly store: DataStore) {}

  async list(query: ProductQuery = {}): Promise<Product[]> {
    const products = (await this.store.read()).products;
    const search = query.search ? normalise(query.search) : '';

    const filtered = products.filter(
      (p) =>
        (!search || normalise(p.name).includes(search) || normalise(p.description).includes(search)) &&
        (query.minPrice === undefined || p.price >= query.minPrice) &&
        (query.maxPrice === undefined || p.price <= query.maxPrice) &&
        (query.inStock === undefined || (p.quantity > 0) === query.inStock),
    );

    return query.sort ? filtered.sort(comparators[query.sort]) : filtered;
  }

  async getById(id: string): Promise<Product> {
    const find = async (fresh: boolean) => (await this.store.read({ fresh })).products.find((p) => p.id === id);
    const product = (await find(false)) ?? (await find(true));
    if (!product) throw AppError.notFound('Product', id);
    return product;
  }

  create(input: CreateProductInput): Promise<Product> {
    return this.store.transaction(({ products }) => {
      assertUniqueName(products, input.name);
      const now = new Date().toISOString();
      const product: Product = {
        id: generateProductId(products.map((p) => p.id)),
        ...input,
        createdAt: now,
        updatedAt: now,
      };
      products.push(product);
      return product;
    });
  }

  update(id: string, changes: UpdateProductInput): Promise<Product> {
    return this.store.transaction(({ products }) => {
      const product = findOrThrow(products, id);
      if (changes.name !== undefined) assertUniqueName(products, changes.name, id);
      Object.assign(product, changes, { updatedAt: new Date().toISOString() });
      return product;
    });
  }

  adjustStock(id: string, adjustment: number): Promise<Product> {
    return this.store.transaction(({ products }) => {
      const product = findOrThrow(products, id);
      const newQuantity = product.quantity + adjustment;
      if (newQuantity < 0) {
        throw new AppError(
          422,
          'INVALID_STOCK_ADJUSTMENT',
          `Cannot remove ${-adjustment} units from "${product.name}": only ${product.quantity} in stock`,
          { productId: id, currentQuantity: product.quantity, adjustment },
        );
      }
      product.quantity = newQuantity;
      product.updatedAt = new Date().toISOString();
      return product;
    });
  }
}

function findOrThrow(products: Product[], id: string): Product {
  const product = products.find((p) => p.id === id);
  if (!product) throw AppError.notFound('Product', id);
  return product;
}

function assertUniqueName(products: Product[], name: string, ignoreId?: string): void {
  const clash = products.find((p) => p.id !== ignoreId && normalise(p.name) === normalise(name));
  if (clash) {
    throw new AppError(409, 'DUPLICATE_PRODUCT', `A product named "${clash.name}" already exists`, {
      productId: clash.id,
    });
  }
}
