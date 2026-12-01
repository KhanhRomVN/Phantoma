import crypto from 'crypto';
import { AppError } from '../../errors/app.error';
import type { PathAccessPort } from '../../ports/path-access.port';

const GRANT_TTL_MS = 60_000;
const MAX_GRANTS = 100;

interface Grant {
  path: string;
  expiresAt: number;
}

export interface WriteGrant {
  grantId: string;
  expiresAt: number;
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export class WriteGrantService {
  private readonly grants = new Map<string, Grant>();

  constructor(
    private readonly secret: string,
    private readonly pathAccess: PathAccessPort,
  ) {}

  issue(providedSecret: unknown, rawPath: unknown): WriteGrant {
    if (!this.secret) throw new AppError('Write grants are disabled', 503);
    if (typeof providedSecret !== 'string' || !safeEqual(providedSecret, this.secret)) {
      throw new AppError('Invalid grant secret', 403);
    }
    const filePath = this.pathAccess.safePath(rawPath, 'path', { write: true });
    this.prune();
    if (this.grants.size >= MAX_GRANTS) throw new AppError('Too many pending write grants', 429);
    const grantId = crypto.randomBytes(24).toString('hex');
    const expiresAt = Date.now() + GRANT_TTL_MS;
    this.grants.set(grantId, { path: filePath, expiresAt });
    return { grantId, expiresAt };
  }

  consume(grantId: unknown, resolvedPath: string): void {
    const grant = typeof grantId === 'string' ? this.grants.get(grantId) : undefined;
    if (typeof grantId === 'string') this.grants.delete(grantId);
    if (!grant || grant.expiresAt < Date.now() || grant.path !== resolvedPath) {
      throw new AppError('Write grant is invalid or expired', 403);
    }
  }

  private prune(): void {
    const now = Date.now();
    for (const [id, grant] of this.grants) {
      if (grant.expiresAt < now) this.grants.delete(id);
    }
  }
}