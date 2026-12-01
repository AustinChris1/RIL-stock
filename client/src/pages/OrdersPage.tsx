import { ArrowRight, ClipboardList, Loader2, RefreshCw, Search } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { OrderDetails } from '../components/OrderDetails';
import { StatusBadge } from '../components/StatusBadge';
import { api, describeError } from '../lib/api';
import { formatDate, formatMoney } from '../lib/format';
import { getMyOrderIds } from '../lib/storage';
import type { Order } from '../lib/types';

export function OrdersPage({ focusedOrderId, onShop }: { focusedOrderId: string | null; onShop: () => void }) {
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [selected, setSelected] = useState<Order | null>(null);
  const [lookupId, setLookupId] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [looking, setLooking] = useState(false);

  const loadMyOrders = useCallback(async () => {
    setLoading(true);
    const results = await Promise.allSettled(getMyOrderIds().map((id) => api.getOrder(id)));
    const orders = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
    setMyOrders(orders);
    setLoading(false);
    return orders;
  }, []);

  useEffect(() => {
    loadMyOrders().then((orders) => {
      setSelected((current) => orders.find((o) => o.id === (focusedOrderId ?? current?.id)) ?? orders[0] ?? null);
    });
  }, [focusedOrderId, loadMyOrders]);

  const lookup = async (event: FormEvent) => {
    event.preventDefault();
    if (!lookupId.trim()) return;
    setLooking(true);
    setError('');
    try {
      setSelected(await api.getOrder(lookupId.trim()));
    } catch (e) {
      setError(describeError(e));
    } finally {
      setLooking(false);
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>My orders</h1>
          <p className="muted">Track your orders, or look one up by its ID.</p>
        </div>
        <button className="btn btn-ghost" onClick={() => void loadMyOrders()}>
          <RefreshCw size={16} className={loading ? 'spin' : ''} /> Refresh
        </button>
      </div>

      <div className="orders-layout">
        <section className="stack">
          <form className="card lookup" onSubmit={lookup}>
            <label className="search">
              <Search size={18} />
              <input
                className="mono"
                placeholder="ORD-20261201-7C1E9A"
                aria-label="Order ID"
                value={lookupId}
                onChange={(e) => setLookupId(e.target.value)}
              />
            </label>
            <button className="btn btn-primary" disabled={looking}>
              {looking ? <Loader2 size={16} className="spin" /> : <ArrowRight size={16} />}
            </button>
          </form>
          <AnimatePresence>
            {error && (
              <motion.div className="alert alert-error" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                {error}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="card list-card">
            <h2 className="list-title">Placed on this device</h2>
            {!loading && myOrders.length === 0 ? (
              <div className="empty-state small">
                <ClipboardList size={32} strokeWidth={1.4} />
                <p className="muted">No orders yet.</p>
                <button className="btn btn-primary btn-sm" onClick={onShop}>
                  Start shopping
                </button>
              </div>
            ) : (
              <motion.ul className="order-list" initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.05 } } }}>
                {myOrders.map((order) => (
                  <motion.li key={order.id} variants={{ hidden: { opacity: 0, x: -10 }, show: { opacity: 1, x: 0 } }}>
                    <button className={`order-row ${selected?.id === order.id ? 'active' : ''}`} onClick={() => setSelected(order)}>
                      <div>
                        <span className="mono">{order.id}</span>
                        <span className="muted small">{formatDate(order.createdAt)}</span>
                      </div>
                      <div className="order-row-end">
                        <strong className="tabular">{formatMoney(order.totalAmount)}</strong>
                        <StatusBadge status={order.status} />
                      </div>
                    </button>
                  </motion.li>
                ))}
              </motion.ul>
            )}
          </div>
        </section>

        <section>
          <AnimatePresence mode="wait">
            {selected ? (
              <OrderDetails key={`${selected.id}-${selected.status}`} order={selected} />
            ) : (
              <motion.div key="empty" className="card empty-state" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <ClipboardList size={40} strokeWidth={1.4} />
                <h3>No order selected</h3>
                <p className="muted">Pick an order on the left or look one up by ID.</p>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </div>
    </div>
  );
}
