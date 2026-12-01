// Pure business rules (no I/O), so they can be unit tested directly.
import type { OrderItem, OrderLineRequest, Product } from '../types.js';
import { AppError } from '../utils/app-error.js';
import { multiplyMoney, sumMoney } from '../utils/money.js';

export interface StockShortage {
  productId: string;
  productName: string;
  requested: number;
  available: number;
}

const indexById = (products: Product[]): Map<string, Product> =>
  new Map(products.map((product) => [product.id, product]));

export function mergeOrderLines(lines: OrderLineRequest[]): OrderLineRequest[] {
  const merged = new Map<string, number>();
  for (const { productId, quantity } of lines) {
    merged.set(productId, (merged.get(productId) ?? 0) + quantity);
  }
  return [...merged].map(([productId, quantity]) => ({ productId, quantity }));
}

export function findStockShortages(
  lines: OrderLineRequest[],
  productsById: Map<string, Product>,
): StockShortage[] {
  const shortages: StockShortage[] = [];
  for (const line of lines) {
    const product = productsById.get(line.productId);
    if (product && line.quantity > product.quantity) {
      shortages.push({
        productId: product.id,
        productName: product.name,
        requested: line.quantity,
        available: product.quantity,
      });
    }
  }
  return shortages;
}

function assertProductsExist(lines: OrderLineRequest[], productsById: Map<string, Product>): void {
  const missing = lines.filter((line) => !productsById.has(line.productId)).map((line) => line.productId);
  if (missing.length > 0) {
    throw new AppError(422, 'UNKNOWN_PRODUCT', `Unknown product(s): ${missing.join(', ')}`, {
      productIds: missing,
    });
  }
}

function assertSufficientStock(lines: OrderLineRequest[], productsById: Map<string, Product>): void {
  const shortages = findStockShortages(lines, productsById);
  if (shortages.length > 0) {
    const summary = shortages
      .map((s) => `${s.productName} (requested ${s.requested}, available ${s.available})`)
      .join('; ');
    throw new AppError(409, 'INSUFFICIENT_STOCK', `Insufficient stock: ${summary}`, shortages);
  }
}

export function buildOrderItems(lines: OrderLineRequest[], products: Product[]): OrderItem[] {
  const merged = mergeOrderLines(lines);
  const productsById = indexById(products);

  assertProductsExist(merged, productsById);
  assertSufficientStock(merged, productsById);

  return merged.map(({ productId, quantity }) => {
    const product = productsById.get(productId)!;
    return {
      productId,
      productName: product.name,
      imageUrl: product.imageUrl ?? null,
      unitPrice: product.price,
      quantity,
      lineTotal: multiplyMoney(product.price, quantity),
    };
  });
}

export const calculateOrderTotal = (items: OrderItem[]): number =>
  sumMoney(items.map((item) => item.lineTotal));

/** All-or-nothing: every line is checked before any product is touched, so stock can never go negative. */
export function deductStock(products: Product[], items: OrderItem[], timestamp: string): void {
  const lines = items.map(({ productId, quantity }) => ({ productId, quantity }));
  const productsById = indexById(products);

  assertProductsExist(lines, productsById);
  assertSufficientStock(lines, productsById);

  for (const { productId, quantity } of lines) {
    const product = productsById.get(productId)!;
    product.quantity -= quantity;
    product.updatedAt = timestamp;
  }
}
