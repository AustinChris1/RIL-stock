import {
  Boxes,
  Cable,
  Headphones,
  Keyboard,
  Laptop,
  Monitor,
  Mouse,
  Package,
  PlugZap,
  Usb,
  Webcam,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import type { Product } from '../lib/types';

const ICONS: [RegExp, LucideIcon][] = [
  [/mouse/i, Mouse],
  [/keyboard/i, Keyboard],
  [/hub|usb/i, Usb],
  [/monitor|display|screen/i, Monitor],
  [/laptop|stand/i, Laptop],
  [/headphone|earbud|audio/i, Headphones],
  [/webcam|camera/i, Webcam],
  [/surge|power|charger|plug/i, PlugZap],
  [/cable|hdmi|wire/i, Cable],
  [/bundle|kit|pack/i, Boxes],
];

const PALETTES = [
  ['#d1fae5', '#6ee7b7', '#047857'],
  ['#e0f2fe', '#7dd3fc', '#0369a1'],
  ['#fef3c7', '#fcd34d', '#b45309'],
  ['#ede9fe', '#c4b5fd', '#6d28d9'],
  ['#ffe4e6', '#fda4af', '#be123c'],
  ['#ccfbf1', '#5eead4', '#0f766e'],
] as const;

const hash = (text: string) => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function ProductArt({ product, compact = false }: { product: Pick<Product, 'id' | 'name' | 'imageUrl'>; compact?: boolean }) {
  const [imageFailed, setImageFailed] = useState(false);
  const Icon = ICONS.find(([pattern]) => pattern.test(product.name))?.[1] ?? Package;
  const [light, mid, dark] = PALETTES[hash(product.id) % PALETTES.length]!;

  if (product.imageUrl && !imageFailed) {
    return (
      <div className={`product-art ${compact ? 'compact' : ''}`}>
        <img src={product.imageUrl} alt={product.name} loading="lazy" onError={() => setImageFailed(true)} />
      </div>
    );
  }

  return (
    <div
      className={`product-art ${compact ? 'compact' : ''}`}
      style={{ background: `radial-gradient(circle at 30% 20%, ${light}, ${mid} 140%)`, color: dark }}
      role="img"
      aria-label={product.name}
    >
      <span className="art-ring" style={{ borderColor: dark }} />
      <Icon className="art-icon" strokeWidth={1.5} />
    </div>
  );
}
