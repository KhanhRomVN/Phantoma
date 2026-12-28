/**
 * ------------------------------------------------------------------
 * Replace-In-File Handler
 * ------------------------------------------------------------------
 * Replaces content in a file using old_str/new_str or SEARCH/REPLACE
 * diff format. Supports exact match with fuzzy fallback via FuzzyMatcher.
 * Serializes writes through a queue with file locking and security
 * validation.
 *
 * Main functions:
 * - handle()             : Replace content in file (exact → fuzzy fallback)
 * - handleValidateFuzzy() : Validate fuzzy match between search block and file
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Services ──
import { ipcService } from '@renderer/services/ipc.service';
import { FileLockManager } from '../shared/file-lock.service';
import { codeApi } from '@renderer/modules/Code/code.api';

// ── Utils ──
import { SecurityValidator } from '../../../shared/utils/security.util';
import { FuzzyMatcher } from '@renderer/utils/fuzzy-matcher.util';
import { resolveWorkspacePath } from '../../../shared/utils/path-resolver.util';

// ── Types ──
import type { ReplaceInFileParams } from '../tool.types';

// ─── Interfaces ─────────────────────────────────────────────────────────
export interface ReplaceInFileResult {
  command: string;
  requestId?: string;
  path?: string;
  success?: boolean;
  diagnostics?: Array<{
    severity: string;
    message: string;
    line: number;
    column: number;
    source?: string;
    code?: string | number;
  }>;
  content?: string;
  error?: string;
}

export interface ValidateFuzzyParams {
  path: string;
  diff: string;
  id: string;
}

export interface ValidateFuzzyResult {
  command: string;
  id: string;
  status: 'exact' | 'fuzzy' | 'none' | 'invalid_format';
  searchBlock?: string;
  foundBlock?: string;
  score?: number;
  startLine?: number;
}

// ─── Class ──────────────────────────────────────────────────────────────
export class ReplaceInFileHandler {
  private replaceQueue: Promise<void> = Promise.resolve();

  constructor(private fileLockManager: FileLockManager) {}

  private enqueueReplace<T>(operation: () => Promise<T>): Promise<T> {
    this.replaceQueue = this.replaceQueue
      .then(() => operation())
      .catch((err) => {
        console.error('[ReplaceInFileHandler] Queue error:', err);
        throw err;
      }) as Promise<void>;
    return this.replaceQueue as Promise<T>;
  }

  /** Thay thế nội dung trong file */
  public async handle(message: ReplaceInFileParams): Promise<ReplaceInFileResult> {
    return this.enqueueReplace(() => this.handleInternal(message));
  }

  private async handleInternal(message: ReplaceInFileParams): Promise<ReplaceInFileResult> {
    const inputPath = message.path || message.filePath || message.file_path;
    if (!inputPath) {
      return {
        command: 'replaceInFileResult',
        requestId: message.requestId,
        error: "The 'path' argument must be of type string.",
      };
    }

    // Resolve relative path against workspace root (same as ReadFileHandler).
    const pathValue = await resolveWorkspacePath(inputPath, (message as any).basePath);

    const api = ipcService;
    if (!api?.invoke) {
      return {
        command: 'replaceInFileResult',
        requestId: message.requestId,
        error: 'IPC not available',
      };
    }

    // Security check
    const sec = SecurityValidator.validatePath(pathValue, true);
    if (!sec.safe) {
      return {
        command: 'replaceInFileResult',
        requestId: message.requestId,
        error: sec.reason || 'Security validation failed',
      };
    }

    // Đọc nội dung file
    let content: string;
    try {
      content = await codeApi.fs.readFile(pathValue);
    } catch {
      return {
        command: 'replaceInFileResult',
        requestId: message.requestId,
        error: `File not found: '${pathValue}'`,
      };
    }

    // Parse search/replace args
    let searchArgs: string;
    let replaceArgs: string;

    if (message.old_str !== undefined && message.new_str !== undefined) {
      const clean = (t: string) => t.replace(/^```[a-zA-Z]*$/gm, '').trim();
      searchArgs = clean(message.old_str);
      replaceArgs = clean(message.new_str);
    } else if (message.diff !== undefined && message.diff !== null) {
      const match = message.diff.match(
        /<<<<<<< SEARCH\s*\n([\s\S]*?)\s*=======\s*\n([\s\S]*?)(?:>>>>>>>|>)\s*REPLACE/,
      );
      if (!match) {
        return {
          command: 'replaceInFileResult',
          requestId: message.requestId,
          error: 'Invalid diff format',
        };
      }
      const clean = (t: string) => t.replace(/^```[a-zA-Z]*$/gm, '').trim();
      searchArgs = clean(match[1]);
      replaceArgs = clean(match[2]);
    } else {
      return {
        command: 'replaceInFileResult',
        requestId: message.requestId,
        error: 'Missing old_str/new_str or diff parameter',
      };
    }

    // Tìm search block (exact → fuzzy fallback)
    let target = searchArgs;
    if (content.indexOf(searchArgs) === -1) {
      const fuzzy = FuzzyMatcher.findMatch(content, searchArgs);
      if (!fuzzy || fuzzy.score > 0.3) {
        return {
          command: 'replaceInFileResult',
          requestId: message.requestId,
          error: 'Search text not found in file',
        };
      }
      target = fuzzy.originalText;
    }

    const newContent = content.replace(target, replaceArgs);
    if (newContent === content) {
      return {
        command: 'replaceInFileResult',
        requestId: message.requestId,
        error: 'No change made',
      };
    }

    // Acquire lock và ghi file
    const release = await this.fileLockManager.acquire(pathValue);
    try {
      await codeApi.fs.writeFile(pathValue, newContent);

      // TODO: Lấy diagnostics
      const diagnostics: any[] = [];

      return {
        command: 'replaceInFileResult',
        requestId: message.requestId,
        path: pathValue,
        success: true,
        diagnostics,
        content: newContent,
      };
    } finally {
      release();
    }
  }

  /** Validate fuzzy match — kiểm tra search block có khớp không */
  public async handleValidateFuzzy(message: ValidateFuzzyParams): Promise<ValidateFuzzyResult> {
    const api = ipcService;
    if (!api?.invoke) {
      return {
        command: 'validateFuzzyMatchResult',
        id: message.id,
        status: 'invalid_format',
      };
    }

    const match = message.diff.match(
      /<<<<<<< SEARCH\s*\n([\s\S]*?)\n\s*=======\s*\n([\s\S]*?)(?:>>>>>>>|>)\s*REPLACE/,
    );
    if (!match) {
      return {
        command: 'validateFuzzyMatchResult',
        id: message.id,
        status: 'invalid_format',
      };
    }

    const clean = (text: string) =>
      text
        .replace(/^```[a-zA-Z]*$/gm, '')
        .trim()
        .replace(/\r\n/g, '\n');
    const search = clean(match[1]);

    try {
      const content: string = await codeApi.fs.readFile(message.path);
      const normalized = content.replace(/\r\n/g, '\n');
      const exact = normalized.indexOf(search);

      if (exact !== -1) {
        return {
          command: 'validateFuzzyMatchResult',
          id: message.id,
          status: 'exact',
          searchBlock: search,
          foundBlock: search,
          score: 1.0,
          startLine: content.substring(0, exact).split(/\r?\n/).length,
        };
      }

      const fuzzy = FuzzyMatcher.findMatch(content, search);
      if (fuzzy) {
        return {
          command: 'validateFuzzyMatchResult',
          id: message.id,
          status: 'fuzzy',
          score: fuzzy.score,
          searchBlock: search,
          foundBlock: fuzzy.originalText,
          startLine: fuzzy.startLine,
        };
      }

      return {
        command: 'validateFuzzyMatchResult',
        id: message.id,
        status: 'none',
        searchBlock: search,
      };
    } catch (e: any) {
      return {
        command: 'validateFuzzyMatchResult',
        id: message.id,
        status: 'invalid_format',
      };
    }
  }
}
