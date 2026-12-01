// There are no customer accounts, so this browser remembers the orders it placed.
const ORDERS_KEY = 'ril:my-orders';
const ADMIN_KEY = 'ril:admin-key';

export function getMyOrderIds(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(ORDERS_KEY) ?? '[]');
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function rememberOrder(id: string): void {
  const ids = [id, ...getMyOrderIds().filter((existing) => existing !== id)].slice(0, 25);
  localStorage.setItem(ORDERS_KEY, JSON.stringify(ids));
}

export const getAdminKey = (): string => sessionStorage.getItem(ADMIN_KEY) ?? '';
export const setAdminKey = (key: string): void => sessionStorage.setItem(ADMIN_KEY, key);
