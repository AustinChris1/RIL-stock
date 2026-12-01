import { CircleCheck, Clock, Receipt } from 'lucide-react';
import { motion } from 'motion/react';
import { formatDate, formatMoney } from '../lib/format';
import type { Order } from '../lib/types';
import { ProductArt } from './ProductArt';
import { StatusBadge } from './StatusBadge';

export function OrderDetails({ order }: { order: Order }) {
  const completed = order.status === 'Completed';

  return (
    <motion.article
      key={order.id}
      className="card order-details"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
    >
      <header className="order-head">
        <div className="order-title">
          <span className="icon-tile">
            <Receipt size={20} />
          </span>
          <div>
            <div className="muted small">Order ID</div>
            <h3 className="mono">{order.id}</h3>
          </div>
        </div>
        <StatusBadge status={order.status} />
      </header>

      <ol className="timeline" aria-label="Order progress">
        <li className="done">
          <span className="dot">
            <CircleCheck size={16} />
          </span>
          <div>
            <strong>Placed</strong>
            <span className="muted small">{formatDate(order.createdAt)}</span>
          </div>
        </li>
        <li className="track" aria-hidden>
          <motion.span
            className="track-fill"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: completed ? 1 : 0.5 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
          />
        </li>
        <li className={completed ? 'done' : 'waiting'}>
          <span className="dot">{completed ? <CircleCheck size={16} /> : <Clock size={16} />}</span>
          <div>
            <strong>{completed ? 'Completed' : 'Awaiting completion'}</strong>
            <span className="muted small">{order.completedAt ? formatDate(order.completedAt) : 'Stock is deducted on completion'}</span>
          </div>
        </li>
      </ol>

      <div className="customer-line">
        <span className="muted">Customer</span>
        <span>
          {order.customerName}
          {order.customerEmail && <span className="muted"> · {order.customerEmail}</span>}
        </span>
      </div>

      <ul className="receipt">
        {order.items.map((item, index) => (
          <motion.li
            key={item.productId}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 + index * 0.05 }}
          >
            <ProductArt product={{ id: item.productId, name: item.productName, imageUrl: item.imageUrl }} compact />
            <div className="line-info">
              <strong>{item.productName}</strong>
              <span className="muted small">
                {item.quantity} × {formatMoney(item.unitPrice)}
              </span>
            </div>
            <span className="tabular">{formatMoney(item.lineTotal)}</span>
          </motion.li>
        ))}
      </ul>

      <div className="receipt-total">
        <span>Total</span>
        <strong>{formatMoney(order.totalAmount)}</strong>
      </div>
    </motion.article>
  );
}
