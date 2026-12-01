import {
  parseQueryNumber,
  rejectUnknownFields,
  requireObject,
  validateHttpUrl,
  validateInteger,
  validateOneOf,
  validatePrice,
  validateString,
  ValidationErrors,
  type Body,
} from '../utils/validation.js';

export interface CreateProductInput {
  name: string;
  description: string;
  price: number;
  quantity: number;
  imageUrl?: string | null;
}

export type UpdateProductInput = Partial<CreateProductInput>;

export const PRODUCT_SORTS = ['name_asc', 'name_desc', 'price_asc', 'price_desc', 'stock_asc', 'stock_desc'] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

export interface ProductQuery {
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  sort?: ProductSort;
}

const PRODUCT_FIELDS = ['name', 'description', 'price', 'quantity', 'imageUrl'] as const;
const NAME_RULES = { min: 2, max: 100 };
const DESCRIPTION_RULES = { min: 1, max: 1000 };
const QUANTITY_RULES = { min: 0, max: 1_000_000 };

// Images bundled with the site (e.g. "/products/webcam.jpg") or any http(s) URL.
const SITE_IMAGE_PATH = /^\/[\w\-./]+\.(jpe?g|png|webp|gif|svg)$/i;

function validateImageUrl(value: unknown, errors: ValidationErrors): string | null {
  if (value === null || value === '') return null;
  if (typeof value === 'string' && SITE_IMAGE_PATH.test(value) && !value.includes('..')) return value;
  return validateHttpUrl(value, 'imageUrl', errors);
}

export function validateCreateProduct(input: unknown): CreateProductInput {
  const body = requireObject(input);
  const errors = new ValidationErrors();
  rejectUnknownFields(body, PRODUCT_FIELDS, errors);

  const product: CreateProductInput = {
    name: validateString(body.name, 'name', NAME_RULES, errors),
    description: validateString(body.description, 'description', DESCRIPTION_RULES, errors),
    price: validatePrice(body.price, 'price', errors),
    quantity: validateInteger(body.quantity, 'quantity', QUANTITY_RULES, errors),
  };
  if (body.imageUrl !== undefined) product.imageUrl = validateImageUrl(body.imageUrl, errors);

  errors.throwIfAny();
  return product;
}

export function validateUpdateProduct(input: unknown): UpdateProductInput {
  const body = requireObject(input);
  const errors = new ValidationErrors();
  rejectUnknownFields(body, PRODUCT_FIELDS, errors);
  if (Object.keys(body).length === 0) errors.add('(body)', 'Provide at least one field to update');

  const changes: UpdateProductInput = {};
  if (body.name !== undefined) changes.name = validateString(body.name, 'name', NAME_RULES, errors);
  if (body.description !== undefined) {
    changes.description = validateString(body.description, 'description', DESCRIPTION_RULES, errors);
  }
  if (body.price !== undefined) changes.price = validatePrice(body.price, 'price', errors);
  if (body.quantity !== undefined) changes.quantity = validateInteger(body.quantity, 'quantity', QUANTITY_RULES, errors);
  if (body.imageUrl !== undefined) changes.imageUrl = validateImageUrl(body.imageUrl, errors);

  errors.throwIfAny();
  return changes;
}

export function validateStockAdjustment(input: unknown): number {
  const body = requireObject(input);
  const errors = new ValidationErrors();
  rejectUnknownFields(body, ['adjustment'], errors);

  const adjustment = validateInteger(body.adjustment, 'adjustment', { min: -1_000_000, max: 1_000_000 }, errors);
  if (adjustment === 0) errors.add('adjustment', 'adjustment cannot be 0');

  errors.throwIfAny();
  return adjustment;
}

export function validateProductQuery(query: Body): ProductQuery {
  const errors = new ValidationErrors();
  const result: ProductQuery = {};

  if (query.search !== undefined && query.search !== '') {
    result.search = validateString(query.search, 'search', { min: 1, max: 100 }, errors);
  }
  result.minPrice = parseQueryNumber(query.minPrice, 'minPrice', errors);
  result.maxPrice = parseQueryNumber(query.maxPrice, 'maxPrice', errors);
  if (result.minPrice !== undefined && result.maxPrice !== undefined && result.minPrice > result.maxPrice) {
    errors.add('minPrice', 'minPrice cannot be greater than maxPrice');
  }
  if (query.inStock !== undefined) {
    result.inStock = validateOneOf(query.inStock, 'inStock', ['true', 'false'], errors) === 'true';
  }
  if (query.sort !== undefined) result.sort = validateOneOf(query.sort, 'sort', PRODUCT_SORTS, errors);

  errors.throwIfAny();
  return result;
}
