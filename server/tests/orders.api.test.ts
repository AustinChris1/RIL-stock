import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Order, Product } from '../src/types.js';
import { ADMIN_KEY, createTestContext } from './helpers.js';

let ctx: Awaited<ReturnType<typeof createTestContext>>;
beforeEach(async () => (ctx = await createTestContext()));
afterEach(() => ctx.cleanup());

const placeOrder = (items: { productId: string; quantity: number }[], customerName = 'Ada Obi') =>
  ctx.api.post('/api/orders').send({ customerName, items });

const complete = (id: string) =>
  ctx.api.patch(`/api/orders/${id}/status`).set('x-admin-key', ADMIN_KEY).send({ status: 'Completed' });

const stockOf = async (productId: string) =>
  (await ctx.readFile<Product[]>('products.json')).find((p) => p.id === productId)?.quantity;

describe('POST /api/orders', () => {
  it('creates a Pending order with server-calculated totals', async () => {
    const res = await placeOrder([
      { productId: 'PRD-MOUSE', quantity: 3 },
      { productId: 'PRD-KEYB', quantity: 1 },
    ]).expect(201);

    const order: Order = res.body.data;
    expect(order.id).toMatch(/^ORD-\d{8}-[0-9A-F]{6}$/);
    expect(order.status).toBe('Pending');
    expect(order.totalAmount).toBe(45059.97);
    expect(order.items[0]).toMatchObject({ productName: 'Wireless Mouse', unitPrice: 19.99, lineTotal: 59.97 });
    expect(res.headers.location).toBe(`/api/orders/${order.id}`);
  });

  it('does not deduct stock while the order is Pending', async () => {
    await placeOrder([{ productId: 'PRD-MOUSE', quantity: 3 }]).expect(201);
    expect(await stockOf('PRD-MOUSE')).toBe(10);
  });

  it('ignores any client-supplied price or total', async () => {
    await ctx.api
      .post('/api/orders')
      .send({ customerName: 'Sneaky', items: [{ productId: 'PRD-KEYB', quantity: 1, price: 1 }] })
      .expect(400);
  });

  it('rejects ordering more than is available', async () => {
    const res = await placeOrder([{ productId: 'PRD-KEYB', quantity: 4 }]).expect(409);
    expect(res.body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(res.body.error.details[0]).toMatchObject({ requested: 4, available: 3 });
    expect(await ctx.readFile<Order[]>('orders.json')).toHaveLength(0);
  });

  it('rejects out-of-stock and unknown products', async () => {
    await placeOrder([{ productId: 'PRD-EMPTY', quantity: 1 }]).expect(409);
    const res = await placeOrder([{ productId: 'NOPE', quantity: 1 }]).expect(422);
    expect(res.body.error.code).toBe('UNKNOWN_PRODUCT');
  });

  it('validates the request body', async () => {
    await placeOrder([]).expect(400);
    await placeOrder([{ productId: 'PRD-MOUSE', quantity: 0 }]).expect(400);
    await placeOrder([{ productId: 'PRD-MOUSE', quantity: 1.5 }]).expect(400);
    await placeOrder([{ productId: 'PRD-MOUSE', quantity: 1 }], ' ').expect(400);
  });
});

describe('GET /api/orders', () => {
  it('lists orders newest first, filters by status, and fetches one by id', async () => {
    const first = (await placeOrder([{ productId: 'PRD-MOUSE', quantity: 1 }])).body.data as Order;
    const second = (await placeOrder([{ productId: 'PRD-MOUSE', quantity: 1 }])).body.data as Order;
    await complete(first.id).expect(200);

    const all = await ctx.api.get('/api/orders').expect(200);
    expect(all.body.data.map((o: Order) => o.id)).toEqual([second.id, first.id]);

    const pending = await ctx.api.get('/api/orders?status=Pending').expect(200);
    expect(pending.body.data.map((o: Order) => o.id)).toEqual([second.id]);

    const one = await ctx.api.get(`/api/orders/${first.id}`).expect(200);
    expect(one.body.data.status).toBe('Completed');

    await ctx.api.get('/api/orders/ORD-NOPE').expect(404);
  });
});

describe('PATCH /api/orders/:id/status (completing an order)', () => {
  it('requires the admin key', async () => {
    const order = (await placeOrder([{ productId: 'PRD-MOUSE', quantity: 1 }])).body.data as Order;
    await ctx.api.patch(`/api/orders/${order.id}/status`).send({ status: 'Completed' }).expect(401);
  });

  it('deducts stock and the change survives a server restart', async () => {
    const order = (await placeOrder([{ productId: 'PRD-MOUSE', quantity: 4 }])).body.data as Order;
    const res = await complete(order.id).expect(200);
    expect(res.body.data).toMatchObject({ status: 'Completed', completedAt: expect.any(String) });

    const restarted = ctx.restart();
    const product = await restarted.get('/api/products/PRD-MOUSE').expect(200);
    expect(product.body.data.quantity).toBe(6);
    const stored = await restarted.get(`/api/orders/${order.id}`).expect(200);
    expect(stored.body.data.status).toBe('Completed');
  });

  it('cannot complete an order twice', async () => {
    const order = (await placeOrder([{ productId: 'PRD-MOUSE', quantity: 4 }])).body.data as Order;
    await complete(order.id).expect(200);
    const res = await complete(order.id).expect(409);
    expect(res.body.error.code).toBe('INVALID_STATUS_TRANSITION');
    expect(await stockOf('PRD-MOUSE')).toBe(6);
  });

  it('fails without side effects when stock ran out after the order was placed', async () => {
    const a = (await placeOrder([{ productId: 'PRD-KEYB', quantity: 2 }])).body.data as Order;
    const b = (await placeOrder([{ productId: 'PRD-MOUSE', quantity: 1 }, { productId: 'PRD-KEYB', quantity: 2 }]))
      .body.data as Order;

    await complete(a.id).expect(200);
    const res = await complete(b.id).expect(409);
    expect(res.body.error.code).toBe('INSUFFICIENT_STOCK');

    // Neither line of order B was applied, and B is still Pending.
    expect(await stockOf('PRD-MOUSE')).toBe(10);
    expect(await stockOf('PRD-KEYB')).toBe(1);
    expect((await ctx.api.get(`/api/orders/${b.id}`)).body.data.status).toBe('Pending');
  });

  it('never oversells when completions race each other', async () => {
    const orders = await Promise.all(
      Array.from({ length: 5 }, () => placeOrder([{ productId: 'PRD-KEYB', quantity: 1 }])),
    );
    const results = await Promise.all(orders.map((r) => complete((r.body.data as Order).id)));

    expect(results.filter((r) => r.status === 200)).toHaveLength(3);
    expect(results.filter((r) => r.status === 409)).toHaveLength(2);
    expect(await stockOf('PRD-KEYB')).toBe(0);
  });

  it('rejects invalid statuses', async () => {
    const order = (await placeOrder([{ productId: 'PRD-MOUSE', quantity: 1 }])).body.data as Order;
    await ctx.api.patch(`/api/orders/${order.id}/status`).set('x-admin-key', ADMIN_KEY).send({ status: 'Shipped' }).expect(400);
    await ctx.api.patch(`/api/orders/${order.id}/status`).set('x-admin-key', ADMIN_KEY).send({ status: 'Pending' }).expect(409);
  });
});

describe('GET /api/admin/verify', () => {
  it('accepts the right key and rejects others', async () => {
    await ctx.api.get('/api/admin/verify').set('x-admin-key', ADMIN_KEY).expect(200);
    await ctx.api.get('/api/admin/verify').set('x-admin-key', 'nope').expect(401);
  });
});

describe('unknown routes', () => {
  it('return a JSON 404', async () => {
    const res = await ctx.api.get('/api/nope').expect(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
