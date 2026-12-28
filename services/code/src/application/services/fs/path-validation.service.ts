import { AppError } from '../../errors/app.error';
import type { FileSystemReadPort } from '../../ports/filesystem.port';
import type { PathAccessPort } from '../../ports/path-access.port';
import { mapWithConcurrency } from '../../../utils/concurrency.util';

const CONCURRENCY = 16;
const MAX_PATHS = 5000;

export interface PathValidationResult {
  validCount: number;
  invalidPaths: string[];
}

export class PathValidationService {
  constructor(
    private readonly fsRead: FileSystemReadPort,
    private readonly pathAccess: PathAccessPort,
  ) {}

  async validate(rawPaths: unknown): Promise<PathValidationResult> {
    if (!Array.isArray(rawPaths)) throw new AppError('paths must be an array', 400);
    if (rawPaths.length > MAX_PATHS) throw new AppError(`paths exceeds ${MAX_PATHS} entries`, 400);

    // ASSUMED: không giới hạn withinProject — ProjectPanel dùng để dọn project có thể chưa đăng ký worktree; chỉ trả về "là thư mục tồn tại hay không"
    const valid = await mapWithConcurrency(rawPaths, CONCURRENCY, async (raw) => {
      try {
        const resolved = this.pathAccess.safePath(raw, 'path');
        return (await this.fsRead.stat(resolved)).isDirectory;
      } catch {
        return false;
      }
    });

    const invalidPaths = rawPaths
      .filter((_, index) => !valid[index])
      .map((raw) => (typeof raw === 'string' ? raw : ''));
    return { validCount: rawPaths.length - invalidPaths.length, invalidPaths };
  }
}