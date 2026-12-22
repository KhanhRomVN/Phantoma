import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';

export function requestId(_req: Request, res: Response, next: NextFunction): void {
  const id = crypto.randomUUID();
  res.locals.requestId = id;
  res.setHeader('X-Request-Id', id);
  next();
}