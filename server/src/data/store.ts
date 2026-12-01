import type { Order, Product } from '../types.js';

export interface DataSnapshot {
  products: Product[];
  orders: Order[];
}

export type TransactionWork<T> = (draft: DataSnapshot) => T | Promise<T>;

export interface ReadOptions {
  /** Skip any cache and read the latest stored data. */
  fresh?: boolean;
}

export interface DataStore {
  read(options?: ReadOptions): Promise<DataSnapshot>;
  /** `work` mutates the draft and is saved only if it does not throw. It may be re-run on write conflicts. */
  transaction<T>(work: TransactionWork<T>): Promise<T>;
}

export const emptySnapshot = (seedProducts: Product[]): DataSnapshot => ({
  products: structuredClone(seedProducts),
  orders: [],
});
