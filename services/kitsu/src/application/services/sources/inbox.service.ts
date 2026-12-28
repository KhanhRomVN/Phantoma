import type { Source } from '../../../domain/source/source.types';
import { AppError } from '../../errors/app.error';
import type { SourceScannerPort } from '../../ports/filesystem/source-scanner.port';
import type { SourceWatcherPort } from '../../ports/filesystem/source-watcher.port';
import { asObject, optionalText, requireText } from '../../validation/validation';
import type { ChapterService } from '../chapters/chapter.service';
import type { ProjectCollectionService } from '../projects/project-collection.service';
import type { ProjectService } from '../projects/project.service';

export class InboxService {
  constructor(
    private readonly projects: ProjectService,
    private readonly chapters: ChapterService,
    private readonly sources: ProjectCollectionService<Source>,
    private readonly scanner: SourceScannerPort,
    private readonly watcher: SourceWatcherPort,
    private readonly ignored: ProjectCollectionService<{ id: string; projectId: string; sourceId: string; name: string }>,
  ) {}

  // Đồng bộ watcher theo cờ watch của project rồi trả về mốc thay đổi mới nhất.
  // ASSUMED: source đã xóa vẫn giữ watcher tới khi server dừng.
  async watchStatus(projectId: string): Promise<{ changedAt: number; watching: string[] }> {
    const sources = await this.sources.list(projectId);
    for (const source of sources) {
      if (source.watch) this.watcher.start(source.id, source.path);
      else this.watcher.stop(source.id);
    }
    const active = this.watcher.activeIds();
    return {
      changedAt: Math.max(0, ...sources.map((source) => this.watcher.changedAt(source.id))),
      watching: sources.map((source) => source.id).filter((id) => active.includes(id)),
    };
  }

  async list(projectId: string) {
    const sources = await this.sources.list(projectId);
    const results = await Promise.all(
      sources.map(async (source) => {
        try {
          const folders = await this.scanner.scan(source.path);
          return folders.map((folder) => ({ ...folder, sourceId: source.id }));
        } catch (error) {
          console.warn('[Inbox] source not readable', source.id, error);
          return [];
        }
      }),
    );
    const ignored = await this.ignored.list(projectId);
    return results
      .flat()
      .filter((folder) => !ignored.some((item) => item.sourceId === folder.sourceId && item.name === folder.name));
  }

  // Luôn copy; thư mục raw gốc được giữ nguyên.
  async importRaw(projectId: string, body: unknown) {
    const input = asObject(body);
    const name = requireText(input.name, 'name');
    const source = (await this.sources.list(projectId)).find((item) => item.id === input.sourceId);
    if (!source) throw new AppError('Source not found', 404);
    if (!(await this.scanner.scan(source.path)).some((folder) => folder.name === name)) {
      throw new AppError('Raw folder not found', 404);
    }

    const chapter = await this.chapters.create(projectId, {
      number: input.number,
      title: optionalText(input.title, 'title'),
    });
    const project = await this.projects.get(projectId);
    try {
      const target = `${project.folder}/chapters/${chapter.folder}/00_raw`;
      const fileCount = await this.scanner.copyImages(source.path, name, target);
      return { chapter, fileCount };
    } catch (error) {
      await this.chapters.remove(projectId, chapter.id);
      throw error;
    }
  }
}