import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { estimateTotal } from './format';
import type { Product } from './types';

export interface CartLine {
  product: Product;
  quantity: number;
}

interface CartState {
  lines: CartLine[];
  count: number;
  total: number;
  isOpen: boolean;
  quantityOf: (productId: string) => number;
  setQuantity: (product: Product, quantity: number) => void;
  clear: () => void;
  open: () => void;
  close: () => void;
}

const CartContext = createContext<CartState | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [byId, setById] = useState<Record<string, CartLine>>({});
  const [isOpen, setIsOpen] = useState(false);

  // The server re-checks stock on order; this clamp only keeps the UI honest.
  const setQuantity = useCallback((product: Product, quantity: number) => {
    setById((current) => {
      const next = { ...current };
      const clamped = Math.min(Math.max(0, Math.floor(quantity)), product.quantity);
      if (clamped === 0) delete next[product.id];
      else next[product.id] = { product, quantity: clamped };
      return next;
    });
  }, []);

  const value = useMemo<CartState>(() => {
    const lines = Object.values(byId);
    return {
      lines,
      count: lines.reduce((sum, l) => sum + l.quantity, 0),
      total: estimateTotal(lines.map((l) => ({ price: l.product.price, quantity: l.quantity }))),
      isOpen,
      quantityOf: (id) => byId[id]?.quantity ?? 0,
      setQuantity,
      clear: () => setById({}),
      open: () => setIsOpen(true),
      close: () => setIsOpen(false),
    };
  }, [byId, isOpen, setQuantity]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartState {
  const cart = useContext(CartContext);
  if (!cart) throw new Error('useCart must be used inside <CartProvider>');
  return cart;
}
