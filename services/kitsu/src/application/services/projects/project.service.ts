import crypto from 'crypto';
import path from 'path';
import { toProjectFolderName } from '../../../domain/project/project.rules';
import { Project, ReadingDirection, SCHEMA_VERSION } from '../../../domain/project/project.types';
import { AppError } from '../../errors/app.error';
import type { ProjectRepositoryPort } from '../../ports/repositories/project.repository.port';
import { asObject, optionalText, requireText, textList } from '../../validation/validation';

const DIRECTIONS: ReadingDirection[] = ['rtl', 'ltr', 'ttb'];

function readFields(input: Record<string, unknown>, current: Project) {
  const direction = (input.direction ?? current.direction) as ReadingDirection;
  if (!DIRECTIONS.includes(direction)) throw new AppError('direction is invalid');
  const links = input.links ?? current.links;
  if (!Array.isArray(links)) throw new AppError('links must be an array');

  return {
    name: input.name === undefined ? current.name : requireText(input.name, 'name'),
    authors: textList(input.authors, 'authors', current.authors),
    links: links.map((link) => {
      const item = asObject(link);
      return { label: requireText(item.label, 'links.label'), url: requireText(item.url, 'links.url') };
    }),
    description: optionalText(input.description, 'description', current.description),
    tags: textList(input.tags, 'tags', current.tags),
    sourceLang: optionalText(input.sourceLang, 'sourceLang', current.sourceLang),
    targetLang: optionalText(input.targetLang, 'targetLang', current.targetLang),
    direction,
    status: optionalText(input.status, 'status', current.status),
  };
}

export class ProjectService {
  constructor(private readonly projects: ProjectRepositoryPort) {}

  list(): Promise<Project[]> {
    return this.projects.list();
  }

  async get(id: string): Promise<Project> {
    const project = await this.projects.findById(id);
    if (!project) throw new AppError('Project not found', 404);
    return project;
  }

  async create(body: unknown): Promise<Project> {
    const input = asObject(body);
    const name = requireText(input.name, 'name');
    const location = optionalText(input.path, 'path');
    if (location && !path.isAbsolute(location)) throw new AppError('path must be absolute');
    let folder: string;
    try {
      folder = location ? path.basename(path.resolve(location)) : toProjectFolderName(name);
    } catch (error) {
      throw new AppError((error as Error).message);
    }
    const defaults: Project = {
      schemaVersion: SCHEMA_VERSION,
      id: `prj_${crypto.randomUUID()}`,
      folder,
      name,
      authors: [],
      links: [],
      description: '',
      tags: [],
      sourceLang: 'ja',
      targetLang: 'vi',
      direction: 'rtl',
      status: 'Ongoing',
    };
    const project = { ...defaults, ...readFields(input, defaults) };
    try {
      return await this.projects.create(project, location && path.resolve(location));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') throw new AppError('Project folder already exists', 409);
      throw error;
    }
  }

  async remove(id: string): Promise<Project> {
    const project = await this.get(id);
    await this.projects.moveToTrash(project);
    return project;
  }

  async update(id: string, body: unknown): Promise<Project> {
    const current = await this.get(id);
    const project = { ...current, ...readFields(asObject(body), current) };
    await this.projects.save(project);
    return project;
  }
}