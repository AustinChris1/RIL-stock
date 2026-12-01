import {
  Boxes,
  ChevronDown,
  CircleCheck,
  Clock,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  PackagePlus,
  Pencil,
  RefreshCw,
  Search,
  TriangleAlert,
  Wallet,
} from 'lucide-react';
import { AnimatePresence, motion, useAnimate } from 'motion/react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { Modal } from '../components/Modal';
import { ProductArt } from '../components/ProductArt';
import { ProductForm } from '../components/ProductForm';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { api, ApiError, describeError } from '../lib/api';
import { formatDate, formatMoney } from '../lib/format';
import { getAdminKey, setAdminKey } from '../lib/storage';
import type { Order, OrderStatus, Product } from '../lib/types';

export function AdminPage() {
  const [adminKey, setKey] = useState(getAdminKey);
  const signOut = () => {
    setAdminKey('');
    setKey('');
  };

  return adminKey ? (
    <Dashboard adminKey={adminKey} onSignOut={signOut} />
  ) : (
    <Unlock
      onUnlock={(key) => {
        setAdminKey(key);
        setKey(key);
      }}
    />
  );
}

function Unlock({ onUnlock }: { onUnlock: (key: string) => void }) {
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [scope, animate] = useAnimate();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setChecking(true);
    setError('');
    try {
      await api.verifyAdmin(key.trim());
      onUnlock(key.trim());
    } catch (e) {
      setError(e instanceof ApiError && e.status === 401 ? 'That admin key is not valid.' : describeError(e));
      animate(scope.current, { x: [0, -10, 10, -6, 6, 0] }, { duration: 0.4 });
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="unlock-wrap">
      <motion.form
        ref={scope}
        className="card unlock"
        onSubmit={submit}
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
      >
        <div className="unlock-icon">
          <Lock size={26} />
        </div>
        <h1>Admin access</h1>
        <p className="muted">Manage products, stock and orders. Enter the admin key to continue.</p>
        <label className="search">
          <KeyRound size={18} />
          <input type="password" placeholder="Admin key" aria-label="Admin key" autoFocus value={key} onChange={(e) => setKey(e.target.value)} />
        </label>
        {error && <div className="alert alert-error">{error}</div>}
        <button className="btn btn-primary btn-lg btn-block" disabled={checking || !key.trim()}>
          {checking && <Loader2 size={18} className="spin" />} Unlock dashboard
        </button>
        <p className="muted small">
          Demo key: <code>rilstock-admin</code>
        </p>
      </motion.form>
    </div>
  );
}

type Section = 'products' | 'orders';

function Dashboard({ adminKey, onSignOut }: { adminKey: string; onSignOut: () => void }) {
  const toast = useToast();
  const [section, setSection] = useState<Section>('products');
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [p, o] = await Promise.all([api.listProducts({ sort: 'name_asc' }), api.listOrders()]);
      setProducts(p);
      setOrders(o);
    } catch (e) {
      toast({ tone: 'error', title: 'Could not load data', message: describeError(e) });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Any 401 means the stored key is stale; send the admin back to the unlock screen.
  const guard = useCallback(
    async <T,>(action: () => Promise<T>): Promise<T> => {
      try {
        return await action();
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) {
          toast({ tone: 'error', title: 'Session expired', message: 'Please enter the admin key again.' });
          onSignOut();
        }
        throw e;
      }
    },
    [onSignOut, toast],
  );

  const stats = useMemo(
    () => ({
      units: products.reduce((sum, p) => sum + p.quantity, 0),
      low: products.filter((p) => p.quantity <= 5).length,
      pending: orders.filter((o) => o.status === 'Pending').length,
      revenue: orders.filter((o) => o.status === 'Completed').reduce((sum, o) => sum + Math.round(o.totalAmount * 100), 0) / 100,
    }),
    [products, orders],
  );

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">Inventory and order management.</p>
        </div>
        <div className="row">
          <button className="btn btn-ghost" onClick={() => void refresh()}>
            <RefreshCw size={16} className={loading ? 'spin' : ''} /> Refresh
          </button>
          <button className="btn btn-ghost" onClick={onSignOut}>
            <LogOut size={16} /> Lock
          </button>
        </div>
      </div>

      <motion.div className="stats" initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.06 } } }}>
        <Stat icon={Boxes} label="Units in stock" value={stats.units} tone="green" />
        <Stat icon={TriangleAlert} label="Low / out of stock" value={stats.low} tone="amber" />
        <Stat icon={Clock} label="Pending orders" value={stats.pending} tone="blue" />
        <Stat icon={Wallet} label="Completed revenue" value={stats.revenue} tone="violet" format={formatMoney} />
      </motion.div>

      <div className="segmented" role="tablist">
        {(['products', 'orders'] as const).map((s) => (
          <button key={s} role="tab" aria-selected={section === s} className={section === s ? 'active' : ''} onClick={() => setSection(s)}>
            {section === s && <motion.span layoutId="segment-pill" className="segment-pill" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
            <span>
              {s === 'products' ? 'Products' : 'Orders'}
              <span className="count">{s === 'products' ? products.length : orders.length}</span>
            </span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={section} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
          {section === 'products' ? (
            <ProductsPanel products={products} adminKey={adminKey} guard={guard} onChanged={refresh} />
          ) : (
            <OrdersPanel orders={orders} adminKey={adminKey} guard={guard} onChanged={refresh} />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  tone,
  format,
}: {
  icon: typeof Boxes;
  label: string;
  value: number;
  tone: string;
  format?: (n: number) => string;
}) {
  return (
    <motion.div className={`card stat stat-${tone}`} variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}>
      <span className="stat-icon">
        <Icon size={18} />
      </span>
      <span className="muted small">{label}</span>
      <strong className="stat-value">
        <AnimatedNumber value={value} format={format} />
      </strong>
    </motion.div>
  );
}

type Guard = <T>(action: () => Promise<T>) => Promise<T>;

interface PanelProps {
  adminKey: string;
  guard: Guard;
  onChanged: () => Promise<void>;
}

function ProductsPanel({ products, adminKey, guard, onChanged }: PanelProps & { products: Product[] }) {
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const visible = products.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()));

  const adjust = async (product: Product, adjustment: number) => {
    setBusyId(product.id);
    try {
      const updated = await guard(() => api.adjustStock(product.id, adjustment, adminKey));
      toast({ tone: 'success', title: `${updated.name}: ${updated.quantity} in stock` });
      await onChanged();
    } catch (e) {
      toast({ tone: 'error', title: 'Stock not updated', message: describeError(e) });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="card table-card">
      <div className="table-toolbar">
        <label className="search">
          <Search size={18} />
          <input placeholder="Filter products" aria-label="Filter products" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <button className="btn btn-primary" onClick={() => setEditing('new')}>
          <PackagePlus size={16} /> New product
        </button>
      </div>

      <div className="table-scroll">
        <table className="table">
          <thead>
            <tr>
              <th>Product</th>
              <th className="num">Price</th>
              <th className="num">Stock</th>
              <th className="num">Adjust stock</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <AnimatePresence initial={false}>
              {visible.map((product) => (
                <motion.tr key={product.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <td>
                    <div className="product-cell">
                      <ProductArt product={product} compact />
                      <div>
                        <strong>{product.name}</strong>
                        <span className="muted small mono">{product.id}</span>
                      </div>
                    </div>
                  </td>
                  <td className="num tabular">{formatMoney(product.price)}</td>
                  <td className="num">
                    <motion.span
                      key={product.quantity}
                      className={`stock-num ${product.quantity === 0 ? 'out' : product.quantity <= 5 ? 'low' : ''}`}
                      initial={{ scale: 1.4 }}
                      animate={{ scale: 1 }}
                    >
                      {product.quantity}
                    </motion.span>
                  </td>
                  <td className="num">
                    <div className="adjust">
                      {[-1, 1, 10].map((n) => (
                        <button
                          key={n}
                          className="btn btn-ghost btn-xs"
                          disabled={busyId === product.id || product.quantity + n < 0}
                          onClick={() => void adjust(product, n)}
                        >
                          {n > 0 ? `+${n}` : n}
                        </button>
                      ))}
                    </div>
                  </td>
                  <td className="num">
                    <button className="icon-btn" aria-label={`Edit ${product.name}`} onClick={() => setEditing(product)}>
                      <Pencil size={16} />
                    </button>
                  </td>
                </motion.tr>
              ))}
            </AnimatePresence>
          </tbody>
        </table>
      </div>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'New product' : 'Edit product'} width={640}>
        {editing !== null && (
          <ProductForm
            initial={editing === 'new' ? undefined : editing}
            onCancel={() => setEditing(null)}
            onSubmit={async (input) => {
              const saved = await guard(() =>
                editing === 'new' ? api.createProduct(input, adminKey) : api.updateProduct(editing.id, input, adminKey),
              );
              toast({ tone: 'success', title: editing === 'new' ? 'Product added' : 'Product updated', message: saved.name });
              setEditing(null);
              await onChanged();
            }}
          />
        )}
      </Modal>
    </div>
  );
}

const FILTERS: (OrderStatus | 'All')[] = ['All', 'Pending', 'Completed'];

function OrdersPanel({ orders, adminKey, guard, onChanged }: PanelProps & { orders: Order[] }) {
  const toast = useToast();
  const [filter, setFilter] = useState<OrderStatus | 'All'>('All');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [completing, setCompleting] = useState<string | null>(null);

  const visible = filter === 'All' ? orders : orders.filter((o) => o.status === filter);

  const complete = async (order: Order) => {
    setCompleting(order.id);
    try {
      await guard(() => api.completeOrder(order.id, adminKey));
      toast({ tone: 'success', title: 'Order completed', message: `Stock deducted for ${order.id}` });
      await onChanged();
    } catch (e) {
      toast({ tone: 'error', title: 'Could not complete order', message: describeError(e) });
    } finally {
      setCompleting(null);
    }
  };

  return (
    <div className="card table-card">
      <div className="table-toolbar">
        <div className="filter-chips">
          {FILTERS.map((f) => (
            <button key={f} className={`chip ${filter === f ? 'chip-on' : ''}`} onClick={() => setFilter(f)}>
              {f}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="empty-state small">
          <CircleCheck size={32} strokeWidth={1.4} />
          <p className="muted">No {filter === 'All' ? '' : filter.toLowerCase()} orders.</p>
        </div>
      ) : (
        <ul className="admin-orders">
          {visible.map((order) => {
            const open = expanded === order.id;
            return (
              <motion.li key={order.id} layout className={open ? 'open' : ''}>
                <div className="admin-order-row">
                  <button className="expand" aria-expanded={open} onClick={() => setExpanded(open ? null : order.id)}>
                    <motion.span animate={{ rotate: open ? 180 : 0 }}>
                      <ChevronDown size={16} />
                    </motion.span>
                    <span className="mono">{order.id}</span>
                  </button>
                  <span className="hide-sm">{order.customerName}</span>
                  <span className="muted small hide-sm">{formatDate(order.createdAt)}</span>
                  <strong className="tabular">{formatMoney(order.totalAmount)}</strong>
                  <StatusBadge status={order.status} />
                  {order.status === 'Pending' ? (
                    <button className="btn btn-primary btn-sm" disabled={completing === order.id} onClick={() => void complete(order)}>
                      {completing === order.id ? <Loader2 size={14} className="spin" /> : <CircleCheck size={14} />} Complete
                    </button>
                  ) : (
                    <span className="muted small">{order.completedAt && formatDate(order.completedAt)}</span>
                  )}
                </div>
                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div
                      className="admin-order-items"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                    >
                      <div className="admin-order-items-inner">
                        {order.items.map((item) => (
                          <div key={item.productId} className="mini-line">
                            <span>
                              {item.quantity} × {item.productName}
                            </span>
                            <span className="tabular">{formatMoney(item.lineTotal)}</span>
                          </div>
                        ))}
                        {order.customerEmail && <div className="muted small">Contact: {order.customerEmail}</div>}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
