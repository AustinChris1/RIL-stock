import { describe, expect, it } from 'vitest';
import {
  buildOrderItems,
  calculateOrderTotal,
  deductStock,
  mergeOrderLines,
} from '../src/domain/order.logic.js';
import { AppError } from '../src/utils/app-error.js';
import { multiplyMoney, sumMoney } from '../src/utils/money.js';
import { fixtureProducts } from './helpers.js';

describe('money helpers', () => {
  it('avoids floating point drift', () => {
    expect(0.1 + 0.2).not.toBe(0.3); // the problem…
    expect(sumMoney([0.1, 0.2])).toBe(0.3); // …solved
    expect(multiplyMoney(19.99, 3)).toBe(59.97);
  });
});

describe('mergeOrderLines', () => {
  it('combines duplicate product lines', () => {
    expect(
      mergeOrderLines([
        { productId: 'A', quantity: 1 },
        { productId: 'B', quantity: 4 },
        { productId: 'A', quantity: 2 },
      ]),
    ).toEqual([
      { productId: 'A', quantity: 3 },
      { productId: 'B', quantity: 4 },
    ]);
  });
});

describe('buildOrderItems + calculateOrderTotal', () => {
  it('prices items from the catalogue and totals them', () => {
    const items = buildOrderItems(
      [
        { productId: 'PRD-MOUSE', quantity: 3 },
        { productId: 'PRD-KEYB', quantity: 1 },
      ],
      fixtureProducts(),
    );
    expect(items[0]).toMatchObject({ productName: 'Wireless Mouse', unitPrice: 19.99, lineTotal: 59.97 });
    expect(calculateOrderTotal(items)).toBe(45059.97);
  });

  it('rejects unknown products with 422', () => {
    expect(() => buildOrderItems([{ productId: 'NOPE', quantity: 1 }], fixtureProducts())).toThrowError(
      expect.objectContaining({ statusCode: 422, code: 'UNKNOWN_PRODUCT' }),
    );
  });

  it('rejects quantities above stock with 409, counting merged duplicates', () => {
    const order = () =>
      buildOrderItems(
        [
          { productId: 'PRD-KEYB', quantity: 2 },
          { productId: 'PRD-KEYB', quantity: 2 },
        ],
        fixtureProducts(),
      );
    expect(order).toThrowError(expect.objectContaining({ statusCode: 409, code: 'INSUFFICIENT_STOCK' }));
  });
});

describe('deductStock', () => {
  it('reduces stock for every line', () => {
    const products = fixtureProducts();
    const items = buildOrderItems([{ productId: 'PRD-MOUSE', quantity: 4 }], products);
    deductStock(products, items, 'now');
    expect(products.find((p) => p.id === 'PRD-MOUSE')?.quantity).toBe(6);
  });

  it('is all-or-nothing: one short line means no product is changed', () => {
    const products = fixtureProducts();
    const items = [
      { productId: 'PRD-MOUSE', productName: 'Wireless Mouse', unitPrice: 19.99, quantity: 5, lineTotal: 99.95 },
      { productId: 'PRD-KEYB', productName: 'Mechanical Keyboard', unitPrice: 45000, quantity: 99, lineTotal: 0 },
    ];
    expect(() => deductStock(products, items, 'now')).toThrow(AppError);
    expect(products).toEqual(fixtureProducts());
  });
});
