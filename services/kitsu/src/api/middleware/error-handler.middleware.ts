import type { NextFunction, Request, Response } from 'express';
import { fail } from '../http/envelope';

export function errorHandler(err: Error & { status?: number }, req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    next(err);
    return;
  }
  const status = err.status && err.status < 500 ? err.status : 500;
  if (status === 500) {
    console.error('[HTTP] request failed', req.method, req.path, err);
    fail(res, status, 'INTERNAL_ERROR', 'Internal server error');
    return;
  }
  fail(res, status, 'BAD_REQUEST', err.message);
}