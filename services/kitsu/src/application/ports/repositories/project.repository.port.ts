import type { Project } from '../../../domain/project/project.types';

export interface ProjectRepositoryPort {
  list(): Promise<Project[]>;
  findById(id: string): Promise<Project | null>;
  create(project: Project, location?: string): Promise<Project>;
  save(project: Project): Promise<void>;
  moveToTrash(project: Project): Promise<void>;
}

export interface ProjectRegistryPort {
  find(folder: string): string | undefined;
  folders(): string[];
  add(folder: string, location: string): void;
  remove(folder: string): void;
}