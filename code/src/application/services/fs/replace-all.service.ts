import { AppError } from '../../errors/app.error';
import type { FileSystemReadPort, FileSystemWritePort } from '../../ports/filesystem.port';
import type { PathAccessPort } from '../../ports/path-access.port';
import { mapWithConcurrency } from '../../../utils/concurrency.util';

const CONCURRENCY = 8;
const MAX_FILES = 20000;

export interface ReplaceAllOptions {
  caseSensitive?: boolean;
  wholeWord?: boolean;
  isRegex?: boolean;
}

export interface ReplaceAllResult {
  replacedFiles: number;
  replacedMatches: number;
  failed: Array<{ file: string; error: string }>;
}

interface FileOutcome {
  file: string;
  matches: number;
  error?: string;
}

function buildSearchRegex(query: string, options: ReplaceAllOptions): RegExp {
  let source = options.isRegex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (options.wholeWord) source = `\\b(?:${source})\\b`;
  try {
    return new RegExp(source, options.caseSensitive ? 'g' : 'gi');
  } catch {
    throw new AppError('Invalid search pattern', 400);
  }
}

export class ReplaceAllService {
  constructor(
    private readonly fsRead: FileSystemReadPort,
    private readonly fsWrite: FileSystemWritePort,
    private readonly pathAccess: PathAccessPort,
  ) {}

  async replaceAll(
    rawFiles: unknown,
    rawQuery: unknown,
    rawReplacement: unknown,
    rawOptions: unknown,
  ): Promise<ReplaceAllResult> {
    if (!Array.isArray(rawFiles)) throw new AppError('files must be an array', 400);
    if (rawFiles.length > MAX_FILES) throw new AppError(`files exceeds ${MAX_FILES} entries`, 400);

    const query = typeof rawQuery === 'string' ? rawQuery : '';
    const replacement = typeof rawReplacement === 'string' ? rawReplacement : '';
    if (!query || rawFiles.length === 0) return { replacedFiles: 0, replacedMatches: 0, failed: [] };

    const options = (rawOptions && typeof rawOptions === 'object' ? rawOptions : {}) as ReplaceAllOptions;
    const regex = buildSearchRegex(query, options);

    const outcomes = await mapWithConcurrency(rawFiles, CONCURRENCY, (raw) =>
      this.replaceInFile(raw, regex, replacement),
    );

    const result: ReplaceAllResult = { replacedFiles: 0, replacedMatches: 0, failed: [] };
    for (const outcome of outcomes) {
      if (outcome.error) result.failed.push({ file: outcome.file, error: outcome.error });
      else if (outcome.matches > 0) {
        result.replacedFiles++;
        result.replacedMatches += outcome.matches;
      }
    }
    return result;
  }

  private async replaceInFile(raw: unknown, regex: RegExp, replacement: string): Promise<FileOutcome> {
    try {
      const filePath = this.pathAccess.safePath(raw, 'file', { write: true, withinProject: true });
      const content = await this.fsRead.readFile(filePath);
      let count = 0;
      const next = content.replace(regex, () => {
        count++;
        return replacement;
      });
      if (count > 0) await this.fsWrite.writeFile(filePath, next);
      return { file: filePath, matches: count };
    } catch (error) {
      return {
        file: typeof raw === 'string' ? raw : '',
        matches: 0,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }
}