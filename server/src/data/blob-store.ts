import { BlobNotFoundError, BlobPreconditionFailedError, get, head, put } from '@vercel/blob';
import type { Product } from '../types.js';
import { AppError } from '../utils/app-error.js';
import { emptySnapshot, type DataSnapshot, type DataStore, type ReadOptions, type TransactionWork } from './store.js';

const MAX_ATTEMPTS = 6;
const READ_CACHE_MS = 10_000;

interface Cached {
  data: DataSnapshot;
  etag: string | null;
  loadedAt: number;
}

/**
 * Stores products and orders as one private JSON document in Vercel Blob.
 *
 * Blob's free tier limits operations, so each instance keeps the last version
 * it saw in memory: reads within READ_CACHE_MS cost nothing, and writes go
 * straight out as a single conditional `put`.
 *
 * Correctness comes from the ETag, not the cache: every write only succeeds if
 * the stored document is still the version this instance read. If another
 * serverless instance wrote first, the write is rejected and the transaction
 * re-reads and re-runs, so stock can never be oversold.
 */
export class BlobStore implements DataStore {
  private cache: Cached | null = null;

  constructor(
    private readonly pathname: string,
    private readonly seedProducts: Product[],
  ) {}

  async read({ fresh = false }: ReadOptions = {}): Promise<DataSnapshot> {
    if (!fresh && this.cache && Date.now() - this.cache.loadedAt < READ_CACHE_MS) {
      return structuredClone(this.cache.data);
    }
    return structuredClone((await this.load()).data);
  }

  async transaction<T>(work: TransactionWork<T>): Promise<T> {
    let useCache = this.cache !== null;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const base = useCache && this.cache ? this.cache : await this.load();
      const draft = structuredClone(base.data);

      let result: T;
      try {
        result = await work(draft);
      } catch (error) {
        // A business rule failed against cached data (e.g. "out of stock"):
        // confirm against the latest data before rejecting the request.
        if (useCache) {
          useCache = false;
          continue;
        }
        throw error;
      }
      if (JSON.stringify(draft) === JSON.stringify(base.data)) return result;

      try {
        const saved = await put(this.pathname, JSON.stringify(draft), {
          access: 'private',
          contentType: 'application/json',
          addRandomSuffix: false,
          ...(base.etag ? { ifMatch: base.etag } : { allowOverwrite: false }),
        });
        this.cache = { data: draft, etag: saved.etag, loadedAt: Date.now() };
        return result;
      } catch (error) {
        const conflict = error instanceof BlobPreconditionFailedError || (!base.etag && isAlreadyExists(error));
        if (!conflict) throw error;
        useCache = false;
        if (attempt > 1) await sleep(30 * attempt + Math.random() * 60);
      }
    }
    throw new AppError(503, 'STORAGE_BUSY', 'The store is busy with other updates, please try again');
  }

  private async load(): Promise<Cached> {
    // ETag first, from the Blob API (the one `ifMatch` is checked against; the
    // download's HTTP ETag differs). If the blob changes between the two calls,
    // the conditional write fails and the transaction retries, so this is safe.
    let etag: string;
    try {
      etag = (await head(this.pathname)).etag;
    } catch (error) {
      if (!(error instanceof BlobNotFoundError)) throw error;
      return this.remember(emptySnapshot(this.seedProducts), null);
    }
    const blob = await get(this.pathname, { access: 'private', useCache: false });
    if (!blob || blob.statusCode !== 200) return this.remember(emptySnapshot(this.seedProducts), null);
    const data = JSON.parse(await new Response(blob.stream).text()) as DataSnapshot;
    return this.remember(data, etag);
  }

  private remember(data: DataSnapshot, etag: string | null): Cached {
    this.cache = { data, etag, loadedAt: Date.now() };
    return this.cache;
  }
}

const isAlreadyExists = (error: unknown): boolean =>
  error instanceof Error && /already exists/i.test(error.message);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
