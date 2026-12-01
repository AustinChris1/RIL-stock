import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Product } from '../src/types.js';
import { ADMIN_KEY, createTestContext } from './helpers.js';

let ctx: Awaited<ReturnType<typeof createTestContext>>;
beforeEach(async () => (ctx = await createTestContext()));
afterEach(() => ctx.cleanup());

const newProduct = { name: 'HDMI Cable', description: '2m braided cable', price: 3500.5, quantity: 20 };

describe('GET /api/products', () => {
  it('lists all products', async () => {
    const res = await ctx.api.get('/api/products').expect(200);
    expect(res.body.meta.count).toBe(3);
  });

  it('supports search, filters and sorting', async () => {
    const search = await ctx.api.get('/api/products?search=MOUSE').expect(200);
    expect(search.body.data.map((p: Product) => p.id)).toEqual(['PRD-MOUSE']);

    const inStock = await ctx.api.get('/api/products?inStock=true&sort=price_desc').expect(200);
    expect(inStock.body.data.map((p: Product) => p.id)).toEqual(['PRD-KEYB', 'PRD-MOUSE']);

    const range = await ctx.api.get('/api/products?minPrice=100&maxPrice=20000').expect(200);
    expect(range.body.data.map((p: Product) => p.id)).toEqual(['PRD-EMPTY']);
  });

  it('rejects invalid query params', async () => {
    const res = await ctx.api.get('/api/products?minPrice=500&maxPrice=10').expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 404 for an unknown product', async () => {
    const res = await ctx.api.get('/api/products/NOPE').expect(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('POST /api/products', () => {
  it('requires the admin key', async () => {
    await ctx.api.post('/api/products').send(newProduct).expect(401);
    await ctx.api.post('/api/products').set('x-admin-key', 'wrong').send(newProduct).expect(401);
  });

  it('creates a product with a generated id and persists it', async () => {
    const res = await ctx.api.post('/api/products').set('x-admin-key', ADMIN_KEY).send(newProduct).expect(201);
    expect(res.body.data).toMatchObject({ ...newProduct, id: expect.stringMatching(/^PRD-/) });

    const stored = await ctx.readFile<Product[]>('products.json');
    expect(stored).toHaveLength(4);
  });

  it('validates input and reports every bad field', async () => {
    const res = await ctx.api
      .post('/api/products')
      .set('x-admin-key', ADMIN_KEY)
      .send({ name: '', price: -5, quantity: 1.5, id: 'hack' })
      .expect(400);
    const fields = res.body.error.details.map((d: { field: string }) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'description', 'price', 'quantity']));
  });

  it('rejects prices with more than 2 decimals', async () => {
    await ctx.api
      .post('/api/products')
      .set('x-admin-key', ADMIN_KEY)
      .send({ ...newProduct, price: 1.234 })
      .expect(400);
  });

  it('accepts an optional http(s) imageUrl and rejects other schemes', async () => {
    const imageUrl = 'https://example.com/cable.jpg';
    const ok = await ctx.api
      .post('/api/products')
      .set('x-admin-key', ADMIN_KEY)
      .send({ ...newProduct, imageUrl })
      .expect(201);
    expect(ok.body.data.imageUrl).toBe(imageUrl);

    await ctx.api
      .post('/api/products')
      .set('x-admin-key', ADMIN_KEY)
      .send({ ...newProduct, name: 'Other', imageUrl: 'javascript:alert(1)' })
      .expect(400);
  });

  it('accepts site image paths but not path traversal', async () => {
    await ctx.api.put('/api/products/PRD-MOUSE').set('x-admin-key', ADMIN_KEY).send({ imageUrl: '/products/mouse.jpg' }).expect(200);
    await ctx.api.put('/api/products/PRD-MOUSE').set('x-admin-key', ADMIN_KEY).send({ imageUrl: '/../secret.jpg' }).expect(400);
  });

  it('rejects duplicate names (case-insensitive)', async () => {
    const res = await ctx.api
      .post('/api/products')
      .set('x-admin-key', ADMIN_KEY)
      .send({ ...newProduct, name: 'wireless MOUSE' })
      .expect(409);
    expect(res.body.error.code).toBe('DUPLICATE_PRODUCT');
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await ctx.api
      .post('/api/products')
      .set('x-admin-key', ADMIN_KEY)
      .set('Content-Type', 'application/json')
      .send('{"name": ')
      .expect(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });
});

describe('PUT /api/products/:id', () => {
  it('updates details and stock quantity', async () => {
    const res = await ctx.api
      .put('/api/products/PRD-MOUSE')
      .set('x-admin-key', ADMIN_KEY)
      .send({ price: 25, quantity: 50 })
      .expect(200);
    expect(res.body.data).toMatchObject({ id: 'PRD-MOUSE', name: 'Wireless Mouse', price: 25, quantity: 50 });
  });

  it('never allows a negative quantity', async () => {
    await ctx.api.put('/api/products/PRD-MOUSE').set('x-admin-key', ADMIN_KEY).send({ quantity: -1 }).expect(400);
  });

  it('rejects an empty update and unknown ids', async () => {
    await ctx.api.put('/api/products/PRD-MOUSE').set('x-admin-key', ADMIN_KEY).send({}).expect(400);
    await ctx.api.put('/api/products/NOPE').set('x-admin-key', ADMIN_KEY).send({ price: 1 }).expect(404);
  });
});

describe('PATCH /api/products/:id/stock', () => {
  it('restocks and removes stock', async () => {
    await ctx.api.patch('/api/products/PRD-KEYB/stock').set('x-admin-key', ADMIN_KEY).send({ adjustment: 7 }).expect(200);
    const res = await ctx.api
      .patch('/api/products/PRD-KEYB/stock')
      .set('x-admin-key', ADMIN_KEY)
      .send({ adjustment: -10 })
      .expect(200);
    expect(res.body.data.quantity).toBe(0);
  });

  it('refuses adjustments that would make stock negative', async () => {
    const res = await ctx.api
      .patch('/api/products/PRD-KEYB/stock')
      .set('x-admin-key', ADMIN_KEY)
      .send({ adjustment: -4 })
      .expect(422);
    expect(res.body.error.code).toBe('INVALID_STOCK_ADJUSTMENT');
    const stored = await ctx.readFile<Product[]>('products.json');
    expect(stored.find((p) => p.id === 'PRD-KEYB')?.quantity).toBe(3);
  });
});
