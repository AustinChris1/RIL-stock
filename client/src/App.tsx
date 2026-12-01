import { BookOpen, ClipboardList, ShieldCheck, ShoppingCart, Store } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useEffect, useState, type MouseEvent } from 'react';
import { CartDrawer } from './components/CartDrawer';
import { Wordmark } from './components/Logo';
import { OrderSuccess } from './components/OrderSuccess';
import { ToastProvider } from './components/Toast';
import { CartProvider, useCart } from './lib/cart';
import type { Order } from './lib/types';
import { AdminPage } from './pages/AdminPage';
import { DocsPage, type DocsView } from './pages/DocsPage';
import { OrdersPage } from './pages/OrdersPage';
import { ShopPage } from './pages/ShopPage';

type Tab = 'shop' | 'orders' | 'admin' | 'docs';
const TABS = [
  { id: 'shop', label: 'Shop', icon: Store, path: '/' },
  { id: 'orders', label: 'My orders', icon: ClipboardList, path: '/orders' },
  { id: 'admin', label: 'Admin', icon: ShieldCheck, path: '/admin' },
  { id: 'docs', label: 'Docs', icon: BookOpen, path: '/docs' },
] as const;

const tabFromPath = (path: string): Tab => {
  const segment = path.split('/')[1] ?? '';
  return TABS.find((t) => t.path === `/${segment}`)?.id ?? 'shop';
};

// Links from the earlier hash-based version (e.g. "/#orders") still work.
function initialPath(): string {
  const legacy = TABS.find((t) => window.location.hash === `#${t.id}`);
  if (legacy) window.history.replaceState(null, '', legacy.path);
  return window.location.pathname;
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <CartProvider>
          <Shell />
        </CartProvider>
      </ToastProvider>
    </MotionConfig>
  );
}

function Shell() {
  const cart = useCart();
  const [path, setPath] = useState(initialPath);
  const [focusedOrderId, setFocusedOrderId] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  // Bumped after an order is placed so the shop refetches stock.
  const [catalogVersion, setCatalogVersion] = useState(0);
  const tab = tabFromPath(path);

  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (to: string) => {
    if (to !== window.location.pathname) window.history.pushState(null, '', to);
    setPath(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const go = (next: Tab) => navigate(TABS.find((t) => t.id === next)!.path);

  // Plain links (so they can be opened in a new tab), handled in-app on a normal click.
  const linkTo = (to: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    navigate(to);
  };

  const docsView: DocsView = path.startsWith('/docs/how-it-works') ? 'how-it-works' : 'overview';

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="/" onClick={linkTo('/')} aria-label="RIL Stock home">
            <Wordmark />
          </a>

          <nav className="tabs" aria-label="Sections">
            {TABS.map(({ id, label, icon: Icon, path: to }) => (
              <a key={id} href={to} className={`tab ${tab === id ? 'active' : ''}`} aria-current={tab === id ? 'page' : undefined} onClick={linkTo(to)}>
                {tab === id && (
                  <motion.span layoutId="tab-pill" className="tab-pill" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />
                )}
                <Icon size={16} />
                <span className="tab-label">{label}</span>
              </a>
            ))}
          </nav>

          <div className="topbar-actions">
            <motion.button className="cart-btn" onClick={cart.open} whileTap={{ scale: 0.94 }} aria-label={`Open cart, ${cart.count} items`}>
              <ShoppingCart size={18} />
              <span className="cart-btn-label">Cart</span>
              <AnimatePresence>
                {cart.count > 0 && (
                  <motion.span
                    key={cart.count}
                    className="cart-count"
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: [1.35, 1], opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    transition={{ duration: 0.3 }}
                  >
                    {cart.count}
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </div>
        </div>
      </header>

      <AnimatePresence mode="wait">
        <motion.main
          key={tab}
          className={`content ${tab === 'docs' ? 'content-wide' : ''}`}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
        >
          {tab === 'shop' && <ShopPage catalogVersion={catalogVersion} onTrackOrder={() => go('orders')} />}
          {tab === 'orders' && <OrdersPage focusedOrderId={focusedOrderId} onShop={() => go('shop')} />}
          {tab === 'admin' && <AdminPage />}
          {tab === 'docs' && (
            <DocsPage view={docsView} onViewChange={(view) => navigate(view === 'overview' ? '/docs' : '/docs/how-it-works')} />
          )}
        </motion.main>
      </AnimatePresence>

      <footer className="footer">
        <span>RIL Stock · Mini Inventory & Order Management</span>
        <span className="footer-links">
          <a href="/docs" onClick={linkTo('/docs')}>
            Docs
          </a>
          <a href="/docs/how-it-works" onClick={linkTo('/docs/how-it-works')}>
            How it works
          </a>
          <a href="/api/health" target="_blank" rel="noreferrer">
            API status
          </a>
        </span>
      </footer>

      <CartDrawer
        onOrderPlaced={(order) => {
          setPlacedOrder(order);
          setCatalogVersion((v) => v + 1);
        }}
      />
      <OrderSuccess
        order={placedOrder}
        onClose={() => setPlacedOrder(null)}
        onViewOrder={(order) => {
          setPlacedOrder(null);
          setFocusedOrderId(order.id);
          go('orders');
        }}
      />
    </div>
  );
}
