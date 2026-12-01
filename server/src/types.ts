export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  quantity: number;
  imageUrl?: string | null;
  createdAt: string;
  updatedAt: string;
}

export const ORDER_STATUSES = ['Pending', 'Completed'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Name and price are copied at order time, so later product edits never change what the customer agreed to pay. */
export interface OrderItem {
  productId: string;
  productName: string;
  imageUrl?: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  customerName: string;
  customerEmail: string | null;
  items: OrderItem[];
  totalAmount: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface OrderLineRequest {
  productId: string;
  quantity: number;
}
