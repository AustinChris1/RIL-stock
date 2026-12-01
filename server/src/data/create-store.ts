import type { AppConfig } from '../config/index.js';
import { BlobStore } from './blob-store.js';
import { FileStore } from './file-store.js';
import { seedProducts } from './seed-products.js';
import type { DataStore } from './store.js';

export function createStore(config: AppConfig): DataStore {
  return config.storage === 'blob' ? new BlobStore(config.blobPathname, seedProducts) : new FileStore(config.dataDir, seedProducts);
}
