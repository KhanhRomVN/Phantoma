import type { Settings } from '../../../domain/settings/settings.types';
import { AppError } from '../../errors/app.error';
import type { ProjectFileSystemPort } from '../../ports/filesystem/project-file-system.port';
import { asObject, optionalText } from '../../validation/validation';

const FILE = 'settings.json';

function flag(value: unknown, field: string, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  if (typeof value !== 'boolean') throw new AppError(`${field} must be a boolean`);
  return value;
}

function nullableText(value: unknown, field: string, fallback: string | null): string | null {
  if (value === undefined) return fallback;
  return value === null ? null : optionalText(value, field) || null;
}

export class SettingsService {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly files: ProjectFileSystemPort,
    private readonly libraryRoot: string,
  ) {}

  async get(): Promise<Settings> {
    const stored = await this.files.readJson<Partial<Settings>>(FILE);
    return {
      fontsDir: '',
      markLaterStagesStale: true,
      confirmDestructive: true,
      translationProvider: null,
      inpaintingEngine: null,
      pythonPath: null,
      ...stored,
      // LibraryRoot do config server quyết định, không sửa qua API.
      libraryRoot: this.libraryRoot,
    };
  }

  // Chỉ nhận field đã biết nên secret gửi kèm không bao giờ được ghi xuống đĩa.
  update(body: unknown): Promise<Settings> {
    const run = this.queue.then(async () => {
      const input = asObject(body);
      const current = await this.get();
      const next: Settings = {
        libraryRoot: this.libraryRoot,
        fontsDir: optionalText(input.fontsDir, 'fontsDir', current.fontsDir),
        markLaterStagesStale: flag(input.markLaterStagesStale, 'markLaterStagesStale', current.markLaterStagesStale),
        confirmDestructive: flag(input.confirmDestructive, 'confirmDestructive', current.confirmDestructive),
        translationProvider: nullableText(input.translationProvider, 'translationProvider', current.translationProvider),
        inpaintingEngine: nullableText(input.inpaintingEngine, 'inpaintingEngine', current.inpaintingEngine),
        pythonPath: nullableText(input.pythonPath, 'pythonPath', current.pythonPath),
      };
      await this.files.writeJson(FILE, next);
      return next;
    });
    this.queue = run.catch(() => undefined);
    return run;
  }
}