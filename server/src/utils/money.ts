/**
 * Money is stored as a decimal number (e.g. 1999.99) so the JSON files stay
 * readable, but all arithmetic is done in integer minor units (kobo) to avoid
 * floating-point drift such as 0.1 + 0.2 = 0.30000000000000004.
 */
export const toMinorUnits = (amount: number): number => Math.round(amount * 100);

export const fromMinorUnits = (minor: number): number => minor / 100;

export const multiplyMoney = (unitPrice: number, quantity: number): number =>
  fromMinorUnits(toMinorUnits(unitPrice) * quantity);

export const sumMoney = (amounts: number[]): number =>
  fromMinorUnits(amounts.reduce((total, amount) => total + toMinorUnits(amount), 0));

export const hasValidMoneyPrecision = (amount: number): boolean =>
  Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-6;
