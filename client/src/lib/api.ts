import type { Order, OrderStatus, Product, ProductFilters, ProductInput } from './types';

/** Empty in dev (Vite proxies /api) and when Express serves the built app. */
const BASE_URL = import.meta.env.VITE_API_URL ?? '';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH';
  body?: unknown;
  adminKey?: string;
}

async function request<T>(path: string, { method = 'GET', body, adminKey }: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (adminKey) headers['x-admin-key'] = adminKey;

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server. Is the API running?');
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const error = payload?.error;
    throw new ApiError(
      response.status,
      error?.code ?? 'UNKNOWN',
      error?.message ?? `Request failed (${response.status})`,
      error?.details,
    );
  }
  return payload.data as T;
}

export function describeError(error: unknown): string {
  if (!(error instanceof ApiError)) return error instanceof Error ? error.message : 'Unexpected error';
  if (error.code === 'VALIDATION_ERROR' && Array.isArray(error.details)) {
    return error.details.map((d: { field: string; message: string }) => d.message).join(' · ');
  }
  return error.message;
}

const toQuery = (params: Record<string, string | number | boolean | undefined>): string => {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `?${text}` : '';
};

export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || error.code !== 'VALIDATION_ERROR' || !Array.isArray(error.details)) return {};
  return Object.fromEntries(error.details.map((d: { field: string; message: string }) => [d.field, d.message]));
}

export const api = {
  verifyAdmin: (adminKey: string) => request<{ valid: boolean }>('/admin/verify', { adminKey }),
  listProducts: (filters: ProductFilters = {}) => request<Product[]>(`/products${toQuery({ ...filters })}`),
  createProduct: (input: ProductInput, adminKey: string) =>
    request<Product>('/products', { method: 'POST', body: input, adminKey }),
  updateProduct: (id: string, changes: Partial<ProductInput>, adminKey: string) =>
    request<Product>(`/products/${encodeURIComponent(id)}`, { method: 'PUT', body: changes, adminKey }),
  adjustStock: (id: string, adjustment: number, adminKey: string) =>
    request<Product>(`/products/${encodeURIComponent(id)}/stock`, { method: 'PATCH', body: { adjustment }, adminKey }),

  listOrders: (status?: OrderStatus) => request<Order[]>(`/orders${toQuery({ status })}`),
  getOrder: (id: string) => request<Order>(`/orders/${encodeURIComponent(id)}`),
  createOrder: (input: { customerName: string; customerEmail?: string; items: { productId: string; quantity: number }[] }) =>
    request<Order>('/orders', { method: 'POST', body: input }),
  completeOrder: (id: string, adminKey: string) =>
    request<Order>(`/orders/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: { status: 'Completed' }, adminKey }),
};
