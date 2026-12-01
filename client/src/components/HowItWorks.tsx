import {
  ArrowRight,
  Ban,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Cog,
  Coins,
  Database,
  FlaskConical,
  HardDrive,
  Layers,
  Lock,
  RotateCcw,
  Route,
  Scale,
  Server,
  ShieldCheck,
  Snowflake,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState, type ReactNode } from 'react';
import type { TocItem } from '../lib/markdown';
import { StatusBadge } from './StatusBadge';

export const HOW_IT_WORKS_SECTIONS: TocItem[] = [
  { id: 'request-flow', text: 'From request to JSON file' },
  { id: 'order-walkthrough', text: 'An order, step by step' },
  { id: 'stock-rules', text: 'Inventory rules' },
  { id: 'money', text: 'Getting totals right' },
  { id: 'storage', text: 'Where the data lives' },
  { id: 'testing', text: 'How it is tested' },
];

const reveal = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const },
};

function Section({ id, title, lead, children }: { id: string; title: string; lead: string; children: ReactNode }) {
  return (
    <motion.section id={id} className="how-section" {...reveal}>
      <h2>{title}</h2>
      <p className="lead-sm">{lead}</p>
      {children}
    </motion.section>
  );
}

export function HowItWorks() {
  return (
    <div className="how">
      <header className="how-intro">
        <h1>How it works</h1>
        <p className="lead">
          What happens behind the scenes when someone places an order: which code handles it, which rules protect the stock, and where
          the data ends up.
        </p>
      </header>
      <RequestFlow />
      <OrderWalkthrough />
      <StockRules />
      <Money />
      <Storage />
      <Testing />
    </div>
  );
}

const FLOW = [
  { icon: Route, title: 'Route', file: 'routes/order.routes.ts', text: 'Matches POST /api/orders. Admin-only routes also check the x-admin-key header here.' },
  { icon: Server, title: 'Controller', file: 'controllers/order.controller.ts', text: 'HTTP only: hands the body to the validator and the result to the service, then sends the response.' },
  { icon: ShieldCheck, title: 'Validator', file: 'validators/order.validators.ts', text: 'Checks the shape: a name, at least one item, whole-number quantities. Unknown fields like "price" are rejected.' },
  { icon: Cog, title: 'Service', file: 'services/order.service.ts', text: 'Runs the use case inside one transaction, so nothing else can change the data halfway through.' },
  { icon: Scale, title: 'Business rules', file: 'domain/order.logic.ts', text: 'Prices each line from the catalogue, checks stock and totals in kobo. Pure functions with no I/O.' },
  { icon: Database, title: 'Data store', file: 'data/file-store.ts', text: 'Writes products.json and orders.json atomically. On Vercel, the same JSON goes to Blob storage.' },
];

function FilePath({ file }: { file: string }) {
  const parts = `server/src/${file}`.split('/');
  return (
    <code className="flow-file">
      {parts.map((part, i) => (
        <span key={`${part}-${i}`}>
          {i > 0 && <wbr />}
          {i > 0 && '/'}
          {part}
        </span>
      ))}
    </code>
  );
}

function RequestFlow() {
  return (
    <Section
      id="request-flow"
      title="From request to JSON file"
      lead="Every request passes through the same layers. Each layer has one job, so the business rules can be tested on their own and the storage can be swapped without touching them."
    >
      <ol className="flow">
        {FLOW.map(({ icon: Icon, title, file, text }, i) => (
          <motion.li
            key={title}
            initial={{ opacity: 0, x: -12 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ delay: i * 0.07 }}
          >
            <span className="flow-step">{i + 1}</span>
            <span className="flow-icon">
              <Icon size={18} />
            </span>
            <div>
              <strong>{title}</strong> <FilePath file={file} />
              <p>{text}</p>
            </div>
          </motion.li>
        ))}
      </ol>
    </Section>
  );
}

interface WalkOrder {
  id: string;
  who: string;
  qty: number;
  status: 'Pending' | 'Completed';
  rejected?: boolean;
}

interface WalkStep {
  title: string;
  text: string;
  stock: number;
  orders: WalkOrder[];
  request?: { method: string; path: string; status: number; label: string };
}

const CAPACITY = 5;
const WALKTHROUGH: WalkStep[] = [
  {
    title: 'Starting point',
    text: 'The Laptop Stand has 5 units in stock and there are no orders yet.',
    stock: 5,
    orders: [],
  },
  {
    title: 'Ada orders 3',
    text: 'Stock is checked (3 ≤ 5), the price comes from the catalogue, and the order is saved as Pending. Stock is not deducted yet: the brief says to deduct when an order is completed.',
    stock: 5,
    orders: [{ id: 'A', who: 'Ada', qty: 3, status: 'Pending' }],
    request: { method: 'POST', path: '/api/orders', status: 201, label: 'Created' },
  },
  {
    title: 'Bayo orders 3 as well',
    text: 'Also accepted, because 3 ≤ 5 and pending orders don’t hold stock. Both orders can’t be completed, though, and the next steps show what happens.',
    stock: 5,
    orders: [
      { id: 'A', who: 'Ada', qty: 3, status: 'Pending' },
      { id: 'B', who: 'Bayo', qty: 3, status: 'Pending' },
    ],
    request: { method: 'POST', path: '/api/orders', status: 201, label: 'Created' },
  },
  {
    title: 'Admin completes Ada’s order',
    text: 'Stock is checked again and deducted in the same transaction as the status change: 5 − 3 = 2.',
    stock: 2,
    orders: [
      { id: 'A', who: 'Ada', qty: 3, status: 'Completed' },
      { id: 'B', who: 'Bayo', qty: 3, status: 'Pending' },
    ],
    request: { method: 'PATCH', path: '/api/orders/A/status', status: 200, label: 'OK' },
  },
  {
    title: 'Admin tries to complete Bayo’s order',
    text: 'Bayo needs 3 but only 2 are left, so it’s rejected with INSUFFICIENT_STOCK. Nothing changes: stock stays at 2 and the order stays Pending, so stock can never go negative.',
    stock: 2,
    orders: [
      { id: 'A', who: 'Ada', qty: 3, status: 'Completed' },
      { id: 'B', who: 'Bayo', qty: 3, status: 'Pending', rejected: true },
    ],
    request: { method: 'PATCH', path: '/api/orders/B/status', status: 409, label: 'Conflict' },
  },
  {
    title: 'Chidi tries to order 4',
    text: 'Only 2 are in stock, so the order is refused straight away and no order is created. The shop also stops the + button at the stock limit.',
    stock: 2,
    orders: [
      { id: 'A', who: 'Ada', qty: 3, status: 'Completed' },
      { id: 'B', who: 'Bayo', qty: 3, status: 'Pending' },
    ],
    request: { method: 'POST', path: '/api/orders', status: 409, label: 'Conflict' },
  },
];

function OrderWalkthrough() {
  const [index, setIndex] = useState(0);
  const step = WALKTHROUGH[index]!;
  const last = WALKTHROUGH.length - 1;

  return (
    <Section
      id="order-walkthrough"
      title="An order, step by step"
      lead="Step through what happens to one product as orders come in. These are the same rules the API enforces and the tests check."
    >
      <div className="walk card">
        <div className="walk-progress" aria-hidden>
          {WALKTHROUGH.map((_, i) => (
            <button key={i} className={i <= index ? 'on' : ''} onClick={() => setIndex(i)} tabIndex={-1} />
          ))}
        </div>

        <div className="walk-grid">
          <div className="walk-state">
            <div className="walk-product">
              <span className="muted small">Laptop Stand · in stock</span>
              <motion.strong key={step.stock} className="walk-stock" initial={{ scale: 1.3 }} animate={{ scale: 1 }}>
                {step.stock}
              </motion.strong>
              <div className="stock-cells">
                {Array.from({ length: CAPACITY }, (_, i) => (
                  <motion.span key={i} className="cell" animate={{ opacity: i < step.stock ? 1 : 0.18, scale: i < step.stock ? 1 : 0.85 }} />
                ))}
              </div>
            </div>

            <ul className="walk-orders">
              <AnimatePresence initial={false}>
                {step.orders.map((order) => (
                  <motion.li
                    key={order.id}
                    layout
                    initial={{ opacity: 0, x: -14 }}
                    animate={{ opacity: 1, x: 0, ...(order.rejected ? { x: [0, -6, 6, -4, 4, 0] } : {}) }}
                    exit={{ opacity: 0 }}
                    className={order.rejected ? 'rejected' : ''}
                  >
                    <span>
                      <strong>Order {order.id}</strong> <span className="muted">· {order.who} · qty {order.qty}</span>
                    </span>
                    <StatusBadge status={order.status} />
                  </motion.li>
                ))}
              </AnimatePresence>
              {step.orders.length === 0 && <li className="muted small">No orders yet</li>}
            </ul>
          </div>

          <div className="walk-explain">
            <span className="muted small">
              Step {index + 1} of {WALKTHROUGH.length}
            </span>
            <AnimatePresence mode="wait">
              <motion.div key={index} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
                <h3>{step.title}</h3>
                {step.request && (
                  <div className={`http-chip ${step.request.status >= 400 ? 'bad' : 'good'}`}>
                    <span className="mono">
                      {step.request.method} {step.request.path}
                    </span>
                    <strong>
                      {step.request.status} {step.request.label}
                    </strong>
                  </div>
                )}
                <p>{step.text}</p>
              </motion.div>
            </AnimatePresence>

            <div className="walk-controls">
              <button className="btn btn-ghost btn-sm" disabled={index === 0} onClick={() => setIndex(index - 1)}>
                <ChevronLeft size={16} /> Back
              </button>
              {index < last ? (
                <button className="btn btn-primary btn-sm" onClick={() => setIndex(index + 1)}>
                  Next <ChevronRight size={16} />
                </button>
              ) : (
                <button className="btn btn-primary btn-sm" onClick={() => setIndex(0)}>
                  <RotateCcw size={15} /> Start again
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </Section>
  );
}

const RULES = [
  { icon: Ban, title: 'Never more than the shelf', text: 'Orders above available stock are rejected (409), both when placed and again when completed.' },
  { icon: Layers, title: 'All or nothing', text: 'Every line of an order is checked before any stock is touched. If one line is short, nothing changes.' },
  { icon: Snowflake, title: 'Prices frozen at checkout', text: 'Each order keeps its own copy of the product name and unit price, so later price edits never change it.' },
  { icon: Lock, title: 'Completed is final', text: 'A completed order can’t be completed again or reopened, so stock is never deducted twice.' },
];

function StockRules() {
  return (
    <Section id="stock-rules" title="Inventory rules" lead="The rules that keep stock numbers trustworthy. Each one is enforced on the server and covered by tests.">
      <div className="rule-grid">
        {RULES.map(({ icon: Icon, title, text }) => (
          <div key={title} className="card rule">
            <span className="rule-icon">
              <Icon size={18} />
            </span>
            <strong>{title}</strong>
            <p className="muted">{text}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}

function Money() {
  return (
    <Section
      id="money"
      title="Getting totals right"
      lead="Computers store decimals approximately, which can make totals drift by a fraction. Prices are kept as normal numbers in the JSON, but every calculation happens in whole kobo."
    >
      <div className="money-grid">
        <div className="card money-card bad">
          <span className="muted small">Adding decimals directly</span>
          <code>0.1 + 0.2</code>
          <ArrowRight size={16} />
          <code className="result">0.30000000000000004</code>
        </div>
        <div className="card money-card good">
          <span className="muted small">What the API does</span>
          <code>₦19.99 × 3 → 1999 kobo × 3 = 5997 kobo</code>
          <ArrowRight size={16} />
          <code className="result">₦59.97</code>
        </div>
      </div>
      <p className="muted small">
        <Coins size={14} className="inline-icon" /> Totals are always calculated on the server from catalogue prices. The cart total in the browser is just a preview.
      </p>
    </Section>
  );
}

function Storage() {
  return (
    <Section
      id="storage"
      title="Where the data lives"
      lead="The same JSON data, saved two ways. The business logic doesn't know which one is in use."
    >
      <div className="storage-grid">
        <div className="card storage-card">
          <span className="rule-icon">
            <HardDrive size={18} />
          </span>
          <strong>Running locally</strong>
          <p className="muted">
            <code>server/data/products.json</code> and <code>orders.json</code>. Writes go to a temporary file that is then renamed into place, so a crash can
            never leave half-written JSON. A lock makes sure two requests never edit the files at the same time.
          </p>
        </div>
        <div className="card storage-card">
          <span className="rule-icon">
            <Cloud size={18} />
          </span>
          <strong>Live on Vercel</strong>
          <p className="muted">
            Vercel&rsquo;s servers can&rsquo;t write to disk, so the same JSON is stored as one file in Vercel Blob. Each server keeps a short-lived copy in
            memory, so browsing costs no storage operations.
          </p>
        </div>
      </div>

      <div className="card race">
        <strong>Why two servers can&rsquo;t oversell</strong>
        <p className="muted small">On Vercel, several copies of the server can run at once. Every save says &ldquo;only if the file is still the version I read&rdquo;.</p>
        <ol className="race-steps">
          {[
            ['A', 'Server A and Server B both read version 7: 2 units left.'],
            ['A', 'A completes an order for 2 and saves "only if still v7". Accepted, now v8 with 0 left.'],
            ['B', 'B tries to complete an order for 2, also "only if still v7". Refused: the file is now v8.'],
            ['B', 'B re-reads v8, sees 0 left and rejects its order with 409. Stock never goes negative.'],
          ].map(([who, text], i) => (
            <motion.li
              key={i}
              initial={{ opacity: 0, x: -10 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.12 }}
            >
              <span className={`server-tag server-${who.toLowerCase()}`}>{who}</span>
              {text}
            </motion.li>
          ))}
        </ol>
      </div>
    </Section>
  );
}

function Testing() {
  return (
    <Section id="testing" title="How it is tested" lead="45 automated tests run with one command, each against its own temporary data folder.">
      <div className="card testing">
        <span className="rule-icon">
          <FlaskConical size={18} />
        </span>
        <ul>
          <li>Business rules on their own: totals, merging duplicate lines, unknown products, all-or-nothing stock deduction.</li>
          <li>Every endpoint over real HTTP: validation, admin key, duplicates, malformed JSON, 404s.</li>
          <li>Data survives a server restart, and 5 simultaneous completions for 3 units never oversell.</li>
          <li>The Vercel storage: conflicting writes retry correctly, and cached reads cost no storage operations.</li>
        </ul>
        <code className="cmd">npm test</code>
      </div>
    </Section>
  );
}
