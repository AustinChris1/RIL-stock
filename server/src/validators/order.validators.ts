import { ORDER_STATUSES, type OrderLineRequest, type OrderStatus } from '../types.js';
import {
  rejectUnknownFields,
  requireObject,
  validateEmail,
  validateInteger,
  validateOneOf,
  validateString,
  ValidationErrors,
  type Body,
} from '../utils/validation.js';

export interface CreateOrderInput {
  customerName: string;
  customerEmail?: string;
  items: OrderLineRequest[];
}

export interface OrderQuery {
  status?: OrderStatus;
}

const MAX_ORDER_LINES = 50;

function validateOrderLines(value: unknown, errors: ValidationErrors): OrderLineRequest[] {
  if (!Array.isArray(value)) {
    errors.add('items', 'items must be an array');
    return [];
  }
  if (value.length === 0) errors.add('items', 'An order must contain at least one item');
  if (value.length > MAX_ORDER_LINES) errors.add('items', `An order can contain at most ${MAX_ORDER_LINES} lines`);

  return value.map((line, index) => {
    const prefix = `items.${index}.`;
    if (typeof line !== 'object' || line === null || Array.isArray(line)) {
      errors.add(`items.${index}`, 'Each item must be an object with productId and quantity');
      return { productId: '', quantity: 0 };
    }
    const item = line as Body;
    // Prices are never accepted from the client; they come from the catalogue.
    rejectUnknownFields(item, ['productId', 'quantity'], errors, prefix);
    return {
      productId: validateString(item.productId, `${prefix}productId`, { min: 1, max: 100 }, errors),
      quantity: validateInteger(item.quantity, `${prefix}quantity`, { min: 1, max: 10_000 }, errors),
    };
  });
}

export function validateCreateOrder(input: unknown): CreateOrderInput {
  const body = requireObject(input);
  const errors = new ValidationErrors();
  rejectUnknownFields(body, ['customerName', 'customerEmail', 'items'], errors);

  const order: CreateOrderInput = {
    customerName: validateString(body.customerName, 'customerName', { min: 2, max: 100 }, errors),
    items: validateOrderLines(body.items, errors),
  };
  if (body.customerEmail !== undefined && body.customerEmail !== '') {
    order.customerEmail = validateEmail(body.customerEmail, 'customerEmail', errors);
  }

  errors.throwIfAny();
  return order;
}

export function validateOrderStatusUpdate(input: unknown): OrderStatus {
  const body = requireObject(input);
  const errors = new ValidationErrors();
  rejectUnknownFields(body, ['status'], errors);
  const status = validateOneOf(body.status, 'status', ORDER_STATUSES, errors);
  errors.throwIfAny();
  return status;
}

export function validateOrderQuery(query: Body): OrderQuery {
  if (query.status === undefined) return {};
  const errors = new ValidationErrors();
  const status = validateOneOf(query.status, 'status', ORDER_STATUSES, errors);
  errors.throwIfAny();
  return { status };
}
