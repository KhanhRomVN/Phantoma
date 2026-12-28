import fs from 'fs/promises';
import path from 'path';
import type { ProjectFileSystemPort } from '../../../application/ports/filesystem/project-file-system.port';
import type { ProjectRegistryPort, ProjectRepositoryPort } from '../../../application/ports/repositories/project.repository.port';
import type { Project } from '../../../domain/project/project.types';

const manifest = (folder: string) => path.join(folder, 'project.json');
const exists = () => Object.assign(new Error('Project already exists'), { code: 'EEXIST' });

export class ProjectJsonRepository implements ProjectRepositoryPort {
  constructor(private readonly files: ProjectFileSystemPort, private readonly registry: ProjectRegistryPort) {}

  async list(): Promise<Project[]> {
    const folders = [...new Set([...(await this.files.listDirectories('.')), ...this.registry.folders()])];
    const results = await Promise.allSettled(folders.map((folder) => this.load(folder)));
    return results.flatMap((result, index) => {
      if (result.status === 'fulfilled') return result.value ? [result.value] : [];
      console.warn('[ProjectRepository] skipped unreadable manifest', folders[index], result.reason);
      return [];
    });
  }

  async findById(id: string): Promise<Project | null> {
    return (await this.list()).find((project) => project.id === id) ?? null;
  }

  async create(project: Project, location?: string): Promise<Project> {
    const taken = this.registry.find(project.folder) || (await this.files.listDirectories('.')).includes(project.folder);
    if (taken) throw exists();
    if (!location) {
      await this.files.createDirectory(project.folder);
      await this.save(project);
      return project;
    }
    await fs.mkdir(location, { recursive: true });
    this.registry.add(project.folder, location);
    try {
      const imported = await this.load(project.folder);
      if (imported) return imported;
      await this.save(project);
      return project;
    } catch (error) {
      this.registry.remove(project.folder);
      throw error;
    }
  }

  async save(project: Project): Promise<void> {
    await this.files.writeJson(manifest(project.folder), project);
  }

  async moveToTrash(project: Project): Promise<void> {
    // Thư mục ngoài library là của người dùng: chỉ gỡ đăng ký, không di chuyển file.
    if (this.registry.find(project.folder)) return this.registry.remove(project.folder);
    try {
      await this.files.createDirectory('.trash');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
    await this.files.rename(project.folder, path.join('.trash', `${project.folder}_${Date.now()}`));
  }

  // Tên thư mục trên đĩa là nguồn đúng, kể cả khi người dùng đổi tên thư mục bên ngoài.
  private async load(folder: string): Promise<Project | null> {
    const project = await this.files.readJson<Project>(manifest(folder));
    return project && { ...project, folder };
  }
}