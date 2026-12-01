import { AppError } from './app-error.js';
import { hasValidMoneyPrecision } from './money.js';

export type Body = Record<string, unknown>;

export interface FieldError {
  field: string;
  message: string;
}

export class ValidationErrors {
  private readonly errors: FieldError[] = [];

  add(field: string, message: string): void {
    this.errors.push({ field, message });
  }

  throwIfAny(): void {
    if (this.errors.length > 0) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Request validation failed', this.errors);
    }
  }
}

export function requireObject(input: unknown, label = 'Request body'): Body {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new AppError(400, 'VALIDATION_ERROR', `${label} must be a JSON object`);
  }
  return input as Body;
}

export function rejectUnknownFields(body: Body, allowed: readonly string[], errors: ValidationErrors, prefix = ''): void {
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) errors.add(`${prefix}${key}`, `Unknown field "${key}"`);
  }
}

// The validators below always return the value so callers can build their
// result; it is only used after `errors.throwIfAny()` has passed.

export function validateString(
  value: unknown,
  field: string,
  rules: { min: number; max: number },
  errors: ValidationErrors,
): string {
  if (value === undefined) {
    errors.add(field, `${field} is required`);
    return '';
  }
  if (typeof value !== 'string') {
    errors.add(field, `${field} must be a string`);
    return '';
  }
  const trimmed = value.trim();
  if (trimmed.length < rules.min) {
    errors.add(field, rules.min === 1 ? `${field} is required` : `${field} must be at least ${rules.min} characters`);
  } else if (trimmed.length > rules.max) {
    errors.add(field, `${field} must be at most ${rules.max} characters`);
  }
  return trimmed;
}

export function validateInteger(
  value: unknown,
  field: string,
  rules: { min: number; max: number },
  errors: ValidationErrors,
): number {
  if (value === undefined) {
    errors.add(field, `${field} is required`);
  } else if (typeof value !== 'number' || !Number.isFinite(value)) {
    errors.add(field, `${field} must be a number`);
  } else if (!Number.isInteger(value)) {
    errors.add(field, `${field} must be a whole number`);
  } else if (value < rules.min) {
    errors.add(field, rules.min === 0 ? `${field} cannot be negative` : `${field} must be at least ${rules.min}`);
  } else if (value > rules.max) {
    errors.add(field, `${field} is too large`);
  }
  return value as number;
}

export function validatePrice(value: unknown, field: string, errors: ValidationErrors): number {
  if (value === undefined) {
    errors.add(field, `${field} is required`);
  } else if (typeof value !== 'number' || !Number.isFinite(value)) {
    errors.add(field, `${field} must be a number`);
  } else if (value <= 0) {
    errors.add(field, `${field} must be greater than 0`);
  } else if (value > 100_000_000) {
    errors.add(field, `${field} is too large`);
  } else if (!hasValidMoneyPrecision(value)) {
    errors.add(field, `${field} can have at most 2 decimal places`);
  }
  return value as number;
}

export function validateOneOf<T extends string>(
  value: unknown,
  field: string,
  allowed: readonly T[],
  errors: ValidationErrors,
): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    errors.add(field, `${field} must be one of: ${allowed.join(', ')}`);
  }
  return value as T;
}

export function validateHttpUrl(value: unknown, field: string, errors: ValidationErrors): string {
  let url: URL | null = null;
  if (typeof value === 'string' && value.length <= 2000) {
    try {
      url = new URL(value);
    } catch {
      url = null;
    }
  }
  if (!url || (url.protocol !== 'http:' && url.protocol !== 'https:')) {
    errors.add(field, `${field} must be an http(s) URL`);
  }
  return value as string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(value: unknown, field: string, errors: ValidationErrors): string {
  if (typeof value !== 'string' || value.length > 254 || !EMAIL_PATTERN.test(value.trim())) {
    errors.add(field, `${field} must be a valid email`);
    return '';
  }
  return value.trim();
}

export function parseQueryNumber(value: unknown, field: string, errors: ValidationErrors): number | undefined {
  if (value === undefined || value === '') return undefined;
  const number = typeof value === 'string' ? Number(value) : NaN;
  if (!Number.isFinite(number) || number < 0) {
    errors.add(field, `${field} must be a non-negative number`);
    return undefined;
  }
  return number;
}
