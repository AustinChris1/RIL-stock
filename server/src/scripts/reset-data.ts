import { promises as fs } from 'node:fs';
import path from 'node:path';
import { config } from '../config/index.js';
import { createStore } from '../data/create-store.js';
import { FileStore } from '../data/file-store.js';

await fs.rm(path.join(config.dataDir, 'products.json'), { force: true });
await fs.rm(path.join(config.dataDir, 'orders.json'), { force: true });
const store = createStore({ ...config, storage: 'file' });
if (store instanceof FileStore) await store.initialize();
console.log(`Data reset to seed in ${config.dataDir}`);
