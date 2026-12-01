import { CircleCheck, Clock } from 'lucide-react';
import type { OrderStatus } from '../lib/types';

export function StatusBadge({ status }: { status: OrderStatus }) {
  const Icon = status === 'Completed' ? CircleCheck : Clock;
  return (
    <span className={`badge badge-${status.toLowerCase()}`}>
      <Icon size={13} strokeWidth={2.5} />
      {status}
    </span>
  );
}
