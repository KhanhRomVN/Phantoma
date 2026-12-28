import { FSWatcher, watch } from 'fs';
import type { SourceWatcherPort } from '../../application/ports/filesystem/source-watcher.port';

// Chỉ theo dõi cấp đầu của source: ảnh thêm vào thư mục con có sẵn không phát sự kiện, cần recursive watch nếu cần.
export class NodeSourceWatcher implements SourceWatcherPort {
  private readonly watchers = new Map<string, { path: string; watcher: FSWatcher }>();
  private readonly changes = new Map<string, number>();

  start(sourceId: string, sourcePath: string): void {
    if (this.watchers.get(sourceId)?.path === sourcePath) return;
    this.stop(sourceId);
    try {
      const watcher = watch(sourcePath, () => this.changes.set(sourceId, Date.now()));
      watcher.on('error', (error) => {
        console.warn('[SourceWatcher] watcher stopped', sourceId, error);
        this.stop(sourceId);
      });
      this.watchers.set(sourceId, { path: sourcePath, watcher });
    } catch (error) {
      console.warn('[SourceWatcher] cannot watch source', sourceId, error);
    }
  }

  stop(sourceId: string): void {
    this.watchers.get(sourceId)?.watcher.close();
    this.watchers.delete(sourceId);
  }

  stopAll(): void {
    [...this.watchers.keys()].forEach((id) => this.stop(id));
  }

  activeIds(): string[] {
    return [...this.watchers.keys()];
  }

  changedAt(sourceId: string): number {
    return this.changes.get(sourceId) ?? 0;
  }
}