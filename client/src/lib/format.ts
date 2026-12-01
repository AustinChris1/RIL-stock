const currency = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' });
const dateTime = new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short' });

export const formatMoney = (amount: number): string => currency.format(amount);
export const formatDate = (iso: string): string => dateTime.format(new Date(iso));

/** Client-side estimate only; the server calculates the authoritative total. */
export const estimateTotal = (lines: { price: number; quantity: number }[]): number =>
  lines.reduce((kobo, line) => kobo + Math.round(line.price * 100) * line.quantity, 0) / 100;
