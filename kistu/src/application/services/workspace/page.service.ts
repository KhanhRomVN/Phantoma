import crypto from 'crypto';
import type { Page } from '../../../domain/page/page.types';
import { SCHEMA_VERSION } from '../../../domain/project/project.types';
import { AppError } from '../../errors/app.error';
import type { ProjectFileSystemPort } from '../../ports/filesystem/project-file-system.port';
import { asObject } from '../../validation/validation';
import type { ChapterService } from '../chapters/chapter.service';
import type { ProjectService } from '../projects/project.service';

export interface ChapterPage extends Page {
  rawFile: string;
}

const IMAGE_FILE = /\.(png|jpe?g|webp)$/i;

export class PageService {
  constructor(
    private readonly projects: ProjectService,
    private readonly chapters: ChapterService,
    private readonly files: ProjectFileSystemPort,
  ) {}

  async list(projectId: string, chapterId: string): Promise<ChapterPage[]> {
    const { path, chapter } = await this.locate(projectId, chapterId);
    const pages = await Promise.all(
      chapter.pageIds.map((id) => this.files.readJson<ChapterPage>(`${path}/pages/${id}.json`)),
    );
    return pages.filter((page): page is ChapterPage => page !== null);
  }

  // Đăng ký các ảnh đã nằm trong 00_raw; chạy lại không tạo trùng.
  async importRaw(projectId: string, chapterId: string): Promise<ChapterPage[]> {
    const { path, chapter } = await this.locate(projectId, chapterId);
    const existing = await this.list(projectId, chapterId);
    const known = new Set(existing.map((page) => page.rawFile));
    const names = (await this.files.listFiles(`${path}/00_raw`))
      .filter((name) => IMAGE_FILE.test(name) && !known.has(name))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    const added: ChapterPage[] = names.map((rawFile, index) => ({
      schemaVersion: SCHEMA_VERSION,
      id: `page_${crypto.randomUUID()}`,
      chapterId,
      number: existing.length + index + 1,
      width: 0,
      height: 0,
      regions: [],
      soundEffects: [],
      strokes: [],
      layers: [],
      reviewed: false,
      version: 1,
      rawFile,
    }));
    for (const page of added) await this.files.writeJson(`${path}/pages/${page.id}.json`, page);
    const pages = [...existing, ...added];
    await this.files.writeJson(`${path}/chapter.json`, { ...chapter, pageIds: pages.map((page) => page.id) });
    return pages;
  }

  async rawImagePath(projectId: string, chapterId: string, pageId: string): Promise<string> {
    const { path } = await this.locate(projectId, chapterId);
    const page = (await this.list(projectId, chapterId)).find((item) => item.id === pageId);
    if (!page) throw new AppError('Page not found', 404);
    return `${path}/00_raw/${page.rawFile}`;
  }

  // chapter.pageIds là thứ tự đọc.
  async reorder(projectId: string, chapterId: string, body: unknown): Promise<ChapterPage[]> {
    const { pageIds } = asObject(body);
    const { path, chapter } = await this.locate(projectId, chapterId);
    const valid =
      Array.isArray(pageIds) &&
      pageIds.length === chapter.pageIds.length &&
      new Set(pageIds).size === pageIds.length &&
      pageIds.every((id) => chapter.pageIds.includes(id as string));
    if (!valid) throw new AppError('pageIds must list every page exactly once');
    await this.files.writeJson(`${path}/chapter.json`, { ...chapter, pageIds });
    return this.list(projectId, chapterId);
  }

  async update(projectId: string, chapterId: string, pageId: string, body: unknown): Promise<ChapterPage> {
    const input = asObject(body);
    const { path } = await this.locate(projectId, chapterId);
    const page = (await this.list(projectId, chapterId)).find((item) => item.id === pageId);
    if (!page) throw new AppError('Page not found', 404);
    if (input.version !== page.version) throw new AppError('Page was changed by someone else', 409);
    for (const key of ['regions', 'soundEffects', 'strokes', 'layers'] as const) {
      if (input[key] !== undefined && !Array.isArray(input[key])) throw new AppError(`${key} must be an array`);
    }
    const next: ChapterPage = {
      ...page,
      regions: (input.regions as Page['regions']) ?? page.regions,
      soundEffects: (input.soundEffects as Page['soundEffects']) ?? page.soundEffects,
      strokes: (input.strokes as Page['strokes']) ?? page.strokes,
      layers: (input.layers as Page['layers']) ?? page.layers,
      reviewed: typeof input.reviewed === 'boolean' ? input.reviewed : page.reviewed,
      version: page.version + 1,
    };
    await this.files.writeJson(`${path}/pages/${page.id}.json`, next);
    return next;
  }

  private async locate(projectId: string, chapterId: string) {
    const project = await this.projects.get(projectId);
    const chapter = (await this.chapters.list(projectId)).find((item) => item.id === chapterId);
    if (!chapter) throw new AppError('Chapter not found', 404);
    return { chapter, path: `${project.folder}/chapters/${chapter.folder}` };
  }
}