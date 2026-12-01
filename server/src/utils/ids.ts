import { randomBytes } from 'node:crypto';

const randomSuffix = (bytes: number): string => randomBytes(bytes).toString('hex').toUpperCase();

function uniqueId(build: () => string, existingIds: Iterable<string>): string {
  const taken = new Set(existingIds);
  let id = build();
  while (taken.has(id)) id = build();
  return id;
}

export const generateProductId = (existingIds: Iterable<string>): string =>
  uniqueId(() => `PRD-${randomSuffix(4)}`, existingIds);

/** e.g. ORD-20261201-7C1E9A */
export const generateOrderId = (existingIds: Iterable<string>, now = new Date()): string => {
  const date = now.toISOString().slice(0, 10).replaceAll('-', '');
  return uniqueId(() => `ORD-${date}-${randomSuffix(3)}`, existingIds);
};
