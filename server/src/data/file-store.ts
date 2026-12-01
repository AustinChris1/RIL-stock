import path from 'node:path';
import type { Order, Product } from '../types.js';
import { JsonFile } from './json-file.js';
import { Mutex } from './mutex.js';
import type { DataSnapshot, DataStore, TransactionWork } from './store.js';

export class FileStore implements DataStore {
  private readonly productsFile: JsonFile<Product[]>;
  private readonly ordersFile: JsonFile<Order[]>;
  // Async I/O lets requests interleave between read and write; the lock serialises them.
  private readonly lock = new Mutex();

  constructor(dataDir: string, seedProducts: Product[] = []) {
    this.productsFile = new JsonFile(path.join(dataDir, 'products.json'), seedProducts);
    this.ordersFile = new JsonFile(path.join(dataDir, 'orders.json'), []);
  }

  async initialize(): Promise<void> {
    await this.lock.runExclusive(async () => {
      if (!(await this.productsFile.exists())) await this.productsFile.write(await this.productsFile.read());
      if (!(await this.ordersFile.exists())) await this.ordersFile.write([]);
    });
  }

  async read(): Promise<DataSnapshot> {
    const [products, orders] = await Promise.all([this.productsFile.read(), this.ordersFile.read()]);
    return { products, orders };
  }

  transaction<T>(work: TransactionWork<T>): Promise<T> {
    return this.lock.runExclusive(async () => {
      const draft = await this.read();
      const original = { products: JSON.stringify(draft.products), orders: JSON.stringify(draft.orders) };

      const result = await work(draft);

      const productsChanged = JSON.stringify(draft.products) !== original.products;
      const ordersChanged = JSON.stringify(draft.orders) !== original.orders;

      if (productsChanged) await this.productsFile.write(draft.products);
      if (ordersChanged) {
        try {
          await this.ordersFile.write(draft.orders);
        } catch (error) {
          // Keep the two files consistent: undo the products write.
          if (productsChanged) await this.productsFile.write(JSON.parse(original.products) as Product[]);
          throw error;
        }
      }
      return result;
    });
  }
}
