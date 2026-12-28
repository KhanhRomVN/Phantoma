import type Database from 'better-sqlite3';
import type { ProjectRegistryPort } from '../../../application/ports/repositories/project.repository.port';
import { setProjectLocator } from '../../filesystem/path-guard';

export class ProjectRegistrySqliteRepository implements ProjectRegistryPort {
  constructor(private readonly db: Database.Database) {
    setProjectLocator((folder) => this.find(folder));
  }

  find(folder: string): string | undefined {
    const row = this.db.prepare('SELECT path FROM projects WHERE folder = ?').get(folder) as { path: string } | undefined;
    return row?.path;
  }

  folders(): string[] {
    return (this.db.prepare('SELECT folder FROM projects').all() as { folder: string }[]).map((row) => row.folder);
  }

  add(folder: string, location: string): void {
    this.db.prepare('INSERT INTO projects (folder, path) VALUES (?, ?)').run(folder, location);
  }

  remove(folder: string): void {
    this.db.prepare('DELETE FROM projects WHERE folder = ?').run(folder);
  }
}