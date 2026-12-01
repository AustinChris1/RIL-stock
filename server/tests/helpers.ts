import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import supertest from 'supertest';
import { createApp } from '../src/app.js';
import { FileStore } from '../src/data/file-store.js';
import type { Product } from '../src/types.js';

export const ADMIN_KEY = 'test-admin-key';

export const fixtureProducts = (): Product[] => [
  {
    id: 'PRD-MOUSE',
    name: 'Wireless Mouse',
    description: 'A mouse',
    price: 19.99,
    quantity: 10,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'PRD-KEYB',
    name: 'Mechanical Keyboard',
    description: 'Clicky keyboard',
    price: 45000,
    quantity: 3,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'PRD-EMPTY',
    name: 'Surge Protector',
    description: 'Out of stock item',
    price: 12000,
    quantity: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

export async function createTestContext() {
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ril-test-'));
  await fs.writeFile(path.join(dataDir, 'products.json'), JSON.stringify(fixtureProducts()));
  await fs.writeFile(path.join(dataDir, 'orders.json'), '[]');

  const build = () => supertest(createApp({ store: new FileStore(dataDir), adminApiKey: ADMIN_KEY }));

  return {
    dataDir,
    api: build(),
    /** A brand-new app instance on the same files — simulates a server restart. */
    restart: build,
    readFile: async <T>(name: 'products.json' | 'orders.json') =>
      JSON.parse(await fs.readFile(path.join(dataDir, name), 'utf8')) as T,
    cleanup: () => fs.rm(dataDir, { recursive: true, force: true }),
  };
}
