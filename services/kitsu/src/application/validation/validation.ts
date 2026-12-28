import { AppError } from '../errors/app.error';

export function asObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new AppError('Body must be an object');
  return value as Record<string, unknown>;
}

export function requireText(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim()) throw new AppError(`${field} is required`);
  return value.trim();
}

export function optionalText(value: unknown, field: string, fallback = ''): string {
  if (value === undefined) return fallback;
  if (typeof value !== 'string') throw new AppError(`${field} must be a string`);
  return value;
}

export function textList(value: unknown, field: string, fallback: string[] = []): string[] {
  if (value === undefined) return fallback;
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    throw new AppError(`${field} must be a string array`);
  }
  return value;
}