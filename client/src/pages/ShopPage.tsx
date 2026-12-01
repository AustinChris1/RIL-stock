import { ArrowDown, ClipboardList, PackageSearch, Search, ShoppingCart } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { ProductArt } from '../components/ProductArt';
import { Stepper } from '../components/Stepper';
import { api, describeError } from '../lib/api';
import { useCart } from '../lib/cart';
import { formatMoney } from '../lib/format';
import type { Product, ProductSort } from '../lib/types';

const SORTS: { value: ProductSort; label: string }[] = [
  { value: 'name_asc', label: 'Name A–Z' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'stock_desc', label: 'Most in stock' },
];

export function ShopPage({ catalogVersion, onTrackOrder }: { catalogVersion: number; onTrackOrder: () => void }) {
  const cart = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sort, setSort] = useState<ProductSort>('name_asc');

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const data = await api.listProducts({ search: search.trim(), inStock: inStockOnly || undefined, sort });
        if (!cancelled) {
          setProducts(data);
          setError('');
        }
      } catch (e) {
        if (!cancelled) setError(describeError(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, inStockOnly, sort, catalogVersion]);

  const add = (product: Product) => {
    cart.setQuantity(product, cart.quantityOf(product.id) + 1);
  };

  return (
    <>
      <Hero onTrackOrder={onTrackOrder} />

      <section id="catalog" className="catalog">
        <div className="toolbar">
          <label className="search">
            <Search size={18} />
            <input
              type="search"
              placeholder="Search keyboards, monitors, hubs…"
              aria-label="Search products"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <select className="input" aria-label="Sort products" value={sort} onChange={(e) => setSort(e.target.value as ProductSort)}>
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <button
            className={`chip ${inStockOnly ? 'chip-on' : ''}`}
            aria-pressed={inStockOnly}
            onClick={() => setInStockOnly((v) => !v)}
          >
            <span className="chip-dot" /> In stock only
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <div className="product-grid">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="card skeleton-card">
                <div className="skeleton art" />
                <div className="skeleton line" />
                <div className="skeleton line short" />
              </div>
            ))}
          </div>
        ) : products.length === 0 && !error ? (
          <motion.div className="empty-state" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <PackageSearch size={40} strokeWidth={1.4} />
            <h3>No products found</h3>
            <p className="muted">Try a different search or clear the filters.</p>
          </motion.div>
        ) : (
          <motion.div className="product-grid" layout>
            <AnimatePresence mode="popLayout">
              {products.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  index={index}
                  inCart={cart.quantityOf(product.id)}
                  onAdd={() => add(product)}
                  onChange={(q) => cart.setQuantity(product, q)}
                />
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </section>
    </>
  );
}

const HERO_TILES = [
  { id: 'hero-keyboard', name: 'Mechanical keyboard', imageUrl: '/products/mechanical-keyboard.jpg', cls: 'float-a' },
  { id: 'hero-monitor', name: 'Monitor', imageUrl: '/products/ips-monitor.jpg', cls: 'float-b' },
  { id: 'hero-headphones', name: 'Headphones', imageUrl: '/products/headphones.jpg', cls: 'float-c' },
];

function Hero({ onTrackOrder }: { onTrackOrder: () => void }) {
  return (
    <section className="hero">
      <div className="hero-copy">
        <motion.h1 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
          Everything for a <span className="highlight">better desk setup.</span>
        </motion.h1>
        <motion.p className="lead" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 }}>
          Keyboards, monitors, hubs and more. Stock levels on every product are current, so what you see is what we can send.
        </motion.p>
        <motion.div className="hero-actions" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }}>
          <button
            className="btn btn-primary btn-lg"
            onClick={() => document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' })}
          >
            Browse products <ArrowDown size={18} />
          </button>
          <button className="btn btn-ghost btn-lg" onClick={onTrackOrder}>
            <ClipboardList size={18} /> Track an order
          </button>
        </motion.div>
      </div>

      <div className="hero-visual" aria-hidden>
        {HERO_TILES.map((item, i) => (
          <motion.div
            key={item.id}
            className={`hero-tile ${item.cls}`}
            initial={{ opacity: 0, scale: 0.8, rotate: -6 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ delay: 0.15 + i * 0.12, type: 'spring', stiffness: 200, damping: 18 }}
          >
            <motion.div animate={{ y: [0, -10, 0] }} transition={{ duration: 4 + i, repeat: Infinity, ease: 'easeInOut' }}>
              <ProductArt product={item} />
            </motion.div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

interface CardProps {
  product: Product;
  index: number;
  inCart: number;
  onAdd: () => void;
  onChange: (quantity: number) => void;
}

function ProductCard({ product, index, inCart, onAdd, onChange }: CardProps) {
  const soldOut = product.quantity === 0;
  const low = !soldOut && product.quantity <= 5;

  return (
    <motion.article
      layout
      className={`card product-card ${soldOut ? 'is-sold-out' : ''}`}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 260, damping: 26, delay: Math.min(index, 8) * 0.04 }}
      whileHover={soldOut ? undefined : { y: -4 }}
    >
      <div className="product-media">
        <ProductArt product={product} />
        <span className={`stock-pill ${soldOut ? 'out' : low ? 'low' : ''}`}>
          {soldOut ? 'Sold out' : low ? `Only ${product.quantity} left` : `${product.quantity} in stock`}
        </span>
      </div>
      <div className="product-body">
        <h3>{product.name}</h3>
        <p className="muted clamp-2">{product.description}</p>
        <div className="product-foot">
          <span className="price">{formatMoney(product.price)}</span>
          <AnimatePresence mode="wait" initial={false}>
            {inCart > 0 ? (
              <motion.div key="stepper" className="product-cta" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
                <Stepper value={inCart} max={product.quantity} onChange={onChange} label={product.name} />
              </motion.div>
            ) : (
              <motion.button
                key="add"
                className="btn btn-primary btn-sm product-cta"
                disabled={soldOut}
                onClick={onAdd}
                whileTap={{ scale: 0.92 }}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
              >
                <ShoppingCart size={15} /> Add
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.article>
  );
}
