import { beforeEach, describe, expect, it, vi } from 'vitest';

// In-memory fake of Vercel Blob. Like the real service, `head()` returns the API
// ETag that `ifMatch` is checked against, while `get()` returns a different HTTP ETag.
const fake = vi.hoisted(() => {
  class BlobPreconditionFailedError extends Error {}
  class BlobNotFoundError extends Error {}
  const state = { body: null as string | null, version: 0, calls: { head: 0, get: 0, put: 0 } };
  return {
    state,
    BlobPreconditionFailedError,
    BlobNotFoundError,
    head: async () => {
      state.calls.head++;
      if (state.body === null) throw new BlobNotFoundError('not found');
      return { etag: `api-v${state.version}` };
    },
    get: async () => {
      state.calls.get++;
      if (state.body === null) return null;
      return { statusCode: 200, stream: new Response(state.body).body, blob: { etag: `"http-${state.version}"` } };
    },
    put: async (_path: string, body: string, options: { ifMatch?: string; allowOverwrite?: boolean }) => {
      state.calls.put++;
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (options.ifMatch !== undefined && options.ifMatch !== `api-v${state.version}`) {
        throw new BlobPreconditionFailedError('ETag mismatch');
      }
      if (options.ifMatch === undefined && options.allowOverwrite === false && state.body !== null) {
        throw new Error('This blob already exists');
      }
      state.body = body;
      state.version++;
      return { etag: `api-v${state.version}` };
    },
  };
});

vi.mock('@vercel/blob', () => ({
  head: fake.head,
  get: fake.get,
  put: fake.put,
  BlobPreconditionFailedError: fake.BlobPreconditionFailedError,
  BlobNotFoundError: fake.BlobNotFoundError,
}));

const { BlobStore } = await import('../src/data/blob-store.js');
const { fixtureProducts } = await import('./helpers.js');

type Store = InstanceType<typeof BlobStore>;
const newStore = () => new BlobStore('db.json', fixtureProducts());
const stockOf = async (store: Store, id: string) =>
  (await store.read({ fresh: true })).products.find((p) => p.id === id)?.quantity;
const totalCalls = () => fake.state.calls.head + fake.state.calls.get + fake.state.calls.put;

const decrementMouse = (store: Store) =>
  store.transaction(({ products }) => {
    products.find((p) => p.id === 'PRD-MOUSE')!.quantity -= 1;
  });

describe('BlobStore', () => {
  beforeEach(() => {
    fake.state.body = null;
    fake.state.version = 0;
    fake.state.calls = { head: 0, get: 0, put: 0 };
  });

  it('serves the seed catalogue before anything is written', async () => {
    expect((await newStore().read()).products).toHaveLength(3);
    expect(fake.state.calls.put).toBe(0);
  });

  it('can write repeatedly (uses the API ETag, not the download ETag)', async () => {
    const store = newStore();
    await decrementMouse(store);
    await decrementMouse(store);
    await decrementMouse(store);
    expect(await stockOf(store, 'PRD-MOUSE')).toBe(7);
  });

  it('keeps Blob usage low: cached reads are free and a warm write is one put', async () => {
    const store = newStore();
    await decrementMouse(store); // cold start: head + put (blob did not exist yet)
    const before = totalCalls();

    await store.read();
    await store.read();
    await store.read();
    expect(totalCalls()).toBe(before);

    await decrementMouse(store);
    expect(totalCalls()).toBe(before + 1);
    expect(fake.state.calls.put).toBe(2);
  });

  it('retries on ETag conflicts so concurrent writers never lose updates', async () => {
    // Separate instances share nothing in memory, like serverless functions.
    const instances = Array.from({ length: 4 }, newStore);
    await Promise.all(instances.map(decrementMouse));
    expect(await stockOf(instances[0]!, 'PRD-MOUSE')).toBe(6);
  });

  it('re-checks business rules against fresh data before rejecting', async () => {
    const a = newStore();
    const b = newStore();
    await a.read(); // a caches: PRD-EMPTY has 0 in stock
    await b.transaction(({ products }) => {
      products.find((p) => p.id === 'PRD-EMPTY')!.quantity = 5; // another instance restocks
    });

    await a.transaction(({ products }) => {
      const product = products.find((p) => p.id === 'PRD-EMPTY')!;
      if (product.quantity < 1) throw new Error('Insufficient stock');
      product.quantity -= 1;
    });
    expect(await stockOf(a, 'PRD-EMPTY')).toBe(4);
  });

  it('skips the write when nothing changed', async () => {
    await newStore().transaction(() => 'read only');
    expect(fake.state.calls.put).toBe(0);
  });
});
