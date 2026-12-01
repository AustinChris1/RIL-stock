import { ArrowRight, Check, Copy } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { formatMoney } from '../lib/format';
import type { Order } from '../lib/types';
import { Modal } from './Modal';

interface Props {
  order: Order | null;
  onClose: () => void;
  onViewOrder: (order: Order) => void;
}

export function OrderSuccess({ order, onClose, onViewOrder }: Props) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    if (!order) return;
    await navigator.clipboard?.writeText(order.id).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Modal open={order !== null} onClose={onClose} width={440}>
      {order && (
        <div className="success">
          <svg className="success-check" viewBox="0 0 80 80" aria-hidden="true">
            <motion.circle
              cx="40"
              cy="40"
              r="34"
              fill="none"
              strokeWidth="5"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
            />
            <motion.path
              d="M26 41 36 51 55 31"
              fill="none"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.35, delay: 0.45, ease: 'easeOut' }}
            />
          </svg>
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
            <h2>Order placed!</h2>
            <p className="muted">
              Thanks, {order.customerName.split(' ')[0]}. Your order of {formatMoney(order.totalAmount)} is{' '}
              <strong>Pending</strong> until an administrator completes it.
            </p>
            <button className="order-id-chip" onClick={copy} title="Copy order ID">
              <span className="mono">{order.id}</span>
              {copied ? <Check size={15} /> : <Copy size={15} />}
            </button>
            <div className="success-actions">
              <button className="btn btn-ghost" onClick={onClose}>
                Keep shopping
              </button>
              <button className="btn btn-primary" onClick={() => onViewOrder(order)}>
                View order <ArrowRight size={16} />
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </Modal>
  );
}
