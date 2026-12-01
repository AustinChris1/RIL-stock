import { Minus, Plus, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface StepperProps {
  value: number;
  max: number;
  onChange: (value: number) => void;
  label: string;
}

export function Stepper({ value, max, onChange, label }: StepperProps) {
  return (
    <div className="stepper" role="group" aria-label={`Quantity of ${label}`}>
      <motion.button
        type="button"
        whileTap={{ scale: 0.85 }}
        aria-label={value === 1 ? `Remove ${label}` : 'Decrease quantity'}
        onClick={() => onChange(value - 1)}
      >
        {value === 1 ? <Trash2 size={15} /> : <Minus size={15} />}
      </motion.button>
      <span className="stepper-value" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={value}
            initial={{ y: -12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 12, opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </span>
      <motion.button
        type="button"
        whileTap={{ scale: 0.85 }}
        aria-label="Increase quantity"
        title={value >= max ? `Only ${max} in stock` : undefined}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus size={15} />
      </motion.button>
    </div>
  );
}
