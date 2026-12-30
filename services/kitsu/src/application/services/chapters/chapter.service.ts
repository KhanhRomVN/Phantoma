import crypto from 'crypto';
import { createStageStates } from '../../../domain/pipeline/pipeline.types';
import { toChapterFolderName } from '../../../domain/project/project.rules';
import { Chapter, SCHEMA_VERSION } from '../../../domain/project/project.types';
import { AppError } from '../../errors/app.error';
import type { ProjectFileSystemPort } from '../../ports/filesystem/project-file-system.port';
import { asObject, optionalText } from '../../validation/validation';
import type { ProjectService } from '../projects/project.service';

export class ChapterService {
  constructor(
    private readonly projects: ProjectService,
    private readonly files: ProjectFileSystemPort,
  ) {}

  async list(projectId: string): Promise<Chapter[]> {
    const root = `${(await this.projects.get(projectId)).folder}/chapters`;
    await this.ensureDirectory(root);
    const folders = await this.files.listDirectories(root);
    const chapters = await Promise.all(
      folders.map((folder) => this.files.readJson<Chapter>(`${root}/${folder}/chapter.json`)),
    );
    return chapters.filter((chapter): chapter is Chapter => chapter !== null).sort((a, b) => a.number - b.number);
  }

  async create(projectId: string, body: unknown): Promise<Chapter> {
    const input = asObject(body);
    const number = input.number;
    if (typeof number !== 'number' || !Number.isFinite(number) || number < 0) throw new AppError('number is invalid');
    const root = `${(await this.projects.get(projectId)).folder}/chapters`;
    const folder = toChapterFolderName(number);
    await this.ensureDirectory(root);
    try {
      await this.files.createDirectory(`${root}/${folder}`);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') throw new AppError('Chapter already exists', 409);
      throw error;
    }
    const chapter: Chapter = {
      schemaVersion: SCHEMA_VERSION,
      id: `ch_${crypto.randomUUID()}`,
      projectId,
      volumeId: optionalText(input.volumeId, 'volumeId') || null,
      number,
      title: optionalText(input.title, 'title'),
      folder,
      pageIds: [],
      stages: createStageStates(),
      note: '',
    };
    await this.files.createDirectory(`${root}/${folder}/00_raw`);
    await this.files.writeJson(`${root}/${folder}/chapter.json`, chapter);
    return chapter;
  }

  async addRaw(projectId: string, chapterId: string, name: string, data: unknown): Promise<{ name: string }> {
    if (/[\\/]/.test(name) || !/\.(png|jpe?g|webp)$/i.test(name)) throw new AppError('File name is invalid');
    if (!Buffer.isBuffer(data) || data.length === 0) throw new AppError('File is empty');
    const { path } = await this.locate(projectId, chapterId);
    await this.files.writeFile(`${path}/00_raw/${name}`, data);
    return { name };
  }

  async update(projectId: string, chapterId: string, body: unknown): Promise<Chapter> {
    const input = asObject(body);
    const { chapter, path } = await this.locate(projectId, chapterId);
    // Số chapter gắn với tên thư mục nên không đổi ở đây.
    const next: Chapter = {
      ...chapter,
      title: optionalText(input.title, 'title', chapter.title),
      note: optionalText(input.note, 'note', chapter.note),
      volumeId: optionalText(input.volumeId, 'volumeId', chapter.volumeId ?? '') || null,
    };
    await this.files.writeJson(`${path}/chapter.json`, next);
    return next;
  }

  // Người dùng chủ động bỏ qua stage để các stage sau được phép chạy.
  async skipStage(projectId: string, chapterId: string, stage: string): Promise<Chapter> {
    if (!['ocr', 'clean', 'translate', 'typeset'].includes(stage)) throw new AppError('Stage cannot be skipped');
    const { chapter, path } = await this.locate(projectId, chapterId);
    const key = stage as keyof Chapter['stages'];
    const next: Chapter = {
      ...chapter,
      stages: { ...chapter.stages, [key]: { ...chapter.stages[key], status: 'skipped' } },
    };
    await this.files.writeJson(`${path}/chapter.json`, next);
    return next;
  }

  // Không xóa hẳn: chuyển thư mục vào .trash của project.
  async remove(projectId: string, chapterId: string): Promise<Chapter> {
    const { chapter, path } = await this.locate(projectId, chapterId);
    const trash = `${(await this.projects.get(projectId)).folder}/.trash`;
    await this.ensureDirectory(trash);
    await this.files.rename(path, `${trash}/${chapter.folder}_${Date.now()}`);
    return chapter;
  }

  private async locate(projectId: string, chapterId: string) {
    const chapter = (await this.list(projectId)).find((item) => item.id === chapterId);
    if (!chapter) throw new AppError('Chapter not found', 404);
    const project = await this.projects.get(projectId);
    return { chapter, path: `${project.folder}/chapters/${chapter.folder}` };
  }

  private async ensureDirectory(path: string): Promise<void> {
    try {
      await this.files.createDirectory(path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
  }
}