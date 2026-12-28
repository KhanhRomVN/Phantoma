import crypto from 'crypto';
import { AppError } from '../../errors/app.error';
import type { ProjectFileSystemPort } from '../../ports/filesystem/project-file-system.port';
import { asObject } from '../../validation/validation';
import type { ProjectService } from './project.service';

type Item = { id: string; projectId: string };
type Fields<T> = Omit<T, 'id' | 'projectId'>;

// Một danh sách JSON trong thư mục project (volumes, glossary, characters).
export class ProjectCollectionService<T extends Item> {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly projects: ProjectService,
    private readonly files: ProjectFileSystemPort,
    private readonly options: {
      file: string;
      idPrefix: string;
      read: (input: Record<string, unknown>, current?: T) => Fields<T>;
    },
  ) {}

  async list(projectId: string): Promise<T[]> {
    return (await this.files.readJson<T[]>(await this.path(projectId))) ?? [];
  }

  create(projectId: string, body: unknown): Promise<T> {
    return this.mutate(projectId, (items) => {
      const item = {
        ...this.options.read(asObject(body)),
        id: `${this.options.idPrefix}_${crypto.randomUUID()}`,
        projectId,
      } as T;
      return [[...items, item], item];
    });
  }

  update(projectId: string, id: string, body: unknown): Promise<T> {
    return this.mutate(projectId, (items) => {
      const current = this.find(items, id);
      const item = { ...current, ...this.options.read(asObject(body), current) };
      return [items.map((x) => (x.id === id ? item : x)), item];
    });
  }

  remove(projectId: string, id: string): Promise<T> {
    return this.mutate(projectId, (items) => {
      const item = this.find(items, id);
      return [items.filter((x) => x.id !== id), item];
    });
  }

  private find(items: T[], id: string): T {
    const item = items.find((x) => x.id === id);
    if (!item) throw new AppError('Item not found', 404);
    return item;
  }

  private async path(projectId: string): Promise<string> {
    return `${(await this.projects.get(projectId)).folder}/${this.options.file}`;
  }

  // Tuần tự hóa đọc-sửa-ghi để hai request không ghi đè nhau.
  private mutate(projectId: string, change: (items: T[]) => [T[], T]): Promise<T> {
    const run = this.queue.then(async () => {
      const [items, result] = change(await this.list(projectId));
      await this.files.writeJson(await this.path(projectId), items);
      return result;
    });
    this.queue = run.catch(() => undefined);
    return run;
  }
}