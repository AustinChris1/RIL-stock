import { Loader2, ShoppingBag, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type FormEvent } from 'react';
import { api, describeError } from '../lib/api';
import { useCart } from '../lib/cart';
import { formatMoney } from '../lib/format';
import { rememberOrder } from '../lib/storage';
import type { Order } from '../lib/types';
import { AnimatedNumber } from './AnimatedNumber';
import { ProductArt } from './ProductArt';
import { Stepper } from './Stepper';

export function CartDrawer({ onOrderPlaced }: { onOrderPlaced: (order: Order) => void }) {
  const cart = useCart();
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!cart.isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && cart.close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cart]);

  const placeOrder = async (event: FormEvent) => {
    event.preventDefault();
    setPlacing(true);
    setError('');
    try {
      const order = await api.createOrder({
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim() || undefined,
        items: cart.lines.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
      });
      rememberOrder(order.id);
      cart.clear();
      cart.close();
      onOrderPlaced(order);
    } catch (e) {
      setError(describeError(e));
    } finally {
      setPlacing(false);
    }
  };

  return (
    <AnimatePresence>
      {cart.isOpen && (
        <motion.div
          className="overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && cart.close()}
        >
          <motion.aside
            className="drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Your cart"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 34 }}
          >
            <header className="drawer-head">
              <h2>
                <ShoppingBag size={20} /> Your cart
              </h2>
              <button className="icon-btn" aria-label="Close cart" onClick={cart.close}>
                <X size={18} />
              </button>
            </header>

            {cart.lines.length === 0 ? (
              <motion.div className="drawer-empty" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <div className="empty-icon">
                  <ShoppingBag size={34} strokeWidth={1.5} />
                </div>
                <h3>Your cart is empty</h3>
                <p className="muted">Add something from the shop to get started.</p>
                <button className="btn btn-primary" onClick={cart.close}>
                  Browse products
                </button>
              </motion.div>
            ) : (
              <form className="drawer-body" onSubmit={placeOrder}>
                <ul className="cart-lines">
                  <AnimatePresence initial={false}>
                    {cart.lines.map(({ product, quantity }) => (
                      <motion.li
                        key={product.id}
                        layout
                        initial={{ opacity: 0, x: 30 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 40, height: 0, marginBottom: 0, paddingBlock: 0 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 34 }}
                      >
                        <ProductArt product={product} compact />
                        <div className="line-info">
                          <strong>{product.name}</strong>
                          <span className="muted small">{formatMoney(product.price)} each</span>
                          <span className="line-total">{formatMoney(product.price * quantity)}</span>
                        </div>
                        <Stepper
                          value={quantity}
                          max={product.quantity}
                          label={product.name}
                          onChange={(q) => cart.setQuantity(product, q)}
                        />
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>

                <div className="checkout">
                  <div className="cart-total">
                    <span>Total</span>
                    <strong>
                      <AnimatedNumber value={cart.total} format={formatMoney} />
                    </strong>
                  </div>
                  <p className="muted small">The final total is calculated by the server from current prices.</p>
                  <label className="field">
                    <span>Full name</span>
                    <input
                      className="input"
                      required
                      minLength={2}
                      autoComplete="name"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span>
                      Email <span className="muted">(optional)</span>
                    </span>
                    <input
                      className="input"
                      type="email"
                      autoComplete="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                    />
                  </label>
                  <AnimatePresence>
                    {error && (
                      <motion.div
                        className="alert alert-error"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                      >
                        {error}
                      </motion.div>
                    )}
                  </AnimatePresence>
                  <motion.button className="btn btn-primary btn-lg btn-block" whileTap={{ scale: 0.98 }} disabled={placing}>
                    {placing ? <Loader2 className="spin" size={18} /> : null}
                    {placing ? 'Placing order…' : `Place order · ${formatMoney(cart.total)}`}
                  </motion.button>
                </div>
              </form>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
