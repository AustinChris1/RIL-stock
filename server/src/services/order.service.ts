import type { DataStore } from '../data/store.js';
import { buildOrderItems, calculateOrderTotal, deductStock } from '../domain/order.logic.js';
import type { Order, OrderStatus } from '../types.js';
import { AppError } from '../utils/app-error.js';
import { generateOrderId } from '../utils/ids.js';
import type { CreateOrderInput, OrderQuery } from '../validators/order.validators.js';

export class OrderService {
  constructor(private readonly store: DataStore) {}

  async list(query: OrderQuery = {}): Promise<Order[]> {
    const orders = (await this.store.read()).orders;
    return orders
      .filter((order) => !query.status || order.status === query.status)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getById(id: string): Promise<Order> {
    const find = async (fresh: boolean) => (await this.store.read({ fresh })).orders.find((o) => o.id === id);
    // A just-placed order may be newer than this instance's cached copy.
    const order = (await find(false)) ?? (await find(true));
    if (!order) throw AppError.notFound('Order', id);
    return order;
  }

  /** Orders start Pending. Prices come from the catalogue, never the client; stock is deducted on completion. */
  create(input: CreateOrderInput): Promise<Order> {
    return this.store.transaction(({ products, orders }) => {
      const items = buildOrderItems(input.items, products);
      const now = new Date();
      const timestamp = now.toISOString();

      const order: Order = {
        id: generateOrderId(
          orders.map((o) => o.id),
          now,
        ),
        customerName: input.customerName,
        customerEmail: input.customerEmail ?? null,
        items,
        totalAmount: calculateOrderTotal(items),
        status: 'Pending',
        createdAt: timestamp,
        updatedAt: timestamp,
        completedAt: null,
      };
      orders.push(order);
      return order;
    });
  }

  /** Completing deducts stock in the same transaction as the status change. Completed orders are final. */
  updateStatus(id: string, status: OrderStatus): Promise<Order> {
    return this.store.transaction(({ products, orders }) => {
      const order = orders.find((o) => o.id === id);
      if (!order) throw AppError.notFound('Order', id);

      if (order.status === 'Completed') {
        throw new AppError(409, 'INVALID_STATUS_TRANSITION', `Order ${id} is already completed and cannot be changed`);
      }
      if (order.status === status) {
        throw new AppError(409, 'INVALID_STATUS_TRANSITION', `Order ${id} is already ${status}`);
      }

      const timestamp = new Date().toISOString();
      deductStock(products, order.items, timestamp);

      order.status = 'Completed';
      order.completedAt = timestamp;
      order.updatedAt = timestamp;
      return order;
    });
  }
}
