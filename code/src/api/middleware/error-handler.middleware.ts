import { Request, Response, NextFunction } from 'express';
import { AppError } from '../../application/errors/app.error';
import { fail } from '../http/envelope';

const FS_ERROR_STATUS: Record<string, number> = {
  ENOENT: 404,
  ENOTDIR: 400,
  EISDIR: 400,
  EEXIST: 409,
  EACCES: 403,
  EPERM: 403,
};

export function errorHandler(rawErr: Error, req: Request, res: Response, _next: NextFunction): void {
  const code = (rawErr as NodeJS.ErrnoException).code;
  const fsStatus = code ? FS_ERROR_STATUS[code] : undefined;
  const err = fsStatus && !(rawErr instanceof AppError) ? new AppError(rawErr.message, fsStatus) : rawErr;
  if (err instanceof AppError && err.statusCode < 500) {
    console.warn(`[HTTP] ${req.method} ${req.originalUrl} -> ${err.message}`);
  } else {
    console.error(`[HTTP] ${req.method} ${req.originalUrl} -> ${err.message}`, err);
  }
  if (err instanceof AppError) {
    fail(res, err.statusCode, err.message);
    return;
  }
  const message = process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message;
  fail(res, 500, message);
}