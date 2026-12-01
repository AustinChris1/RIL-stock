import { createHash, timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';
import { AppError } from '../utils/app-error.js';

const digest = (value: string): Buffer => createHash('sha256').update(value).digest();

/** Constant-time comparison so the key cannot be guessed from response timing. */
export function requireAdmin(adminApiKey: string): RequestHandler {
  const expected = digest(adminApiKey);
  return (req, _res, next) => {
    const provided = req.get('x-admin-key');
    if (!provided || !timingSafeEqual(digest(provided), expected)) {
      next(new AppError(401, 'UNAUTHORIZED', 'A valid x-admin-key header is required for this action'));
      return;
    }
    next();
  };
}
