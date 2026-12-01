import { AppError } from '../../errors/app.error';
import type {
  DesignEdge,
  DesignMeta,
  DesignNode,
  DesignStoragePort,
  UpdateDesignInput,
} from '../../ports/design/design-storage.port';
import type { PathAccessPort } from '../../ports/path-access.port';
import { requireString } from '../../validation/validation';

export class DesignService {
  constructor(
    private readonly storage: DesignStoragePort,
    private readonly pathAccess: PathAccessPort,
  ) {}

  // ASSUMED: projectPath của Design nằm trong worktree đã đăng ký — upgrade path: ánh xạ project id <-> worktree khi hai hệ ID thống nhất
  private project(raw: unknown): string {
    return this.pathAccess.safePath(raw, 'projectPath', { withinProject: true });
  }

  private async requireDesign(projectPath: string, designId: unknown): Promise<DesignMeta> {
    const meta = await this.storage.get(projectPath, requireString(designId, 'designId'));
    if (!meta) throw new AppError('Design not found', 404);
    return meta;
  }

  list = (rawProject: unknown): Promise<DesignMeta[]> => this.storage.list(this.project(rawProject));

  create = async (rawProject: unknown, input: unknown): Promise<DesignMeta> => {
    const body = (input ?? {}) as Record<string, unknown>;
    const files = body.files;
    if (!files || typeof files !== 'object' || Array.isArray(files)) {
      throw new AppError('files is required', 400);
    }
    return this.storage.create(this.project(rawProject), {
      name: requireString(body.name, 'name'),
      description: typeof body.description === 'string' ? body.description : undefined,
      nodes: Array.isArray(body.nodes) ? (body.nodes as DesignNode[]) : [],
      edges: Array.isArray(body.edges) ? (body.edges as DesignEdge[]) : undefined,
      files: files as Record<string, string>,
    });
  };

  update = async (rawProject: unknown, designId: unknown, updates: unknown): Promise<DesignMeta> => {
    const projectPath = this.project(rawProject);
    const id = requireString(designId, 'designId');
    const body = (updates ?? {}) as Record<string, unknown>;
    const patch: UpdateDesignInput = {};
    if (typeof body.name === 'string') patch.name = body.name;
    if (typeof body.description === 'string') patch.description = body.description;
    if (Array.isArray(body.nodes)) patch.nodes = body.nodes as DesignNode[];
    if (Array.isArray(body.edges)) patch.edges = body.edges as DesignEdge[];
    const meta = await this.storage.update(projectPath, id, patch);
    if (!meta) throw new AppError('Design not found', 404);
    return meta;
  };

  remove = async (rawProject: unknown, designId: unknown): Promise<void> => {
    const deleted = await this.storage.remove(this.project(rawProject), requireString(designId, 'designId'));
    if (!deleted) throw new AppError('Design not found', 404);
  };

  listFiles = async (rawProject: unknown, designId: unknown) => {
    const projectPath = this.project(rawProject);
    await this.requireDesign(projectPath, designId);
    return this.storage.listFiles(projectPath, designId as string);
  };

  readFile = async (rawProject: unknown, designId: unknown, fileName: unknown): Promise<string> => {
    const projectPath = this.project(rawProject);
    await this.requireDesign(projectPath, designId);
    return this.storage.readFile(projectPath, designId as string, requireString(fileName, 'fileName'));
  };

  writeFile = async (
    rawProject: unknown,
    designId: unknown,
    fileName: unknown,
    content: unknown,
  ): Promise<{ created: boolean; node?: DesignNode }> => {
    const projectPath = this.project(rawProject);
    const meta = await this.requireDesign(projectPath, designId);
    const name = requireString(fileName, 'fileName');
    const text = typeof content === 'string' ? content : '';
    const { created } = await this.storage.writeFile(projectPath, meta.id, name, text);
    const isPage = created && /\.tsx$/.test(name) && /export\s+default/.test(text);
    const node = isPage ? await this.addPageNode(projectPath, meta, name) : undefined;
    return { created, node };
  };

  private async addPageNode(projectPath: string, meta: DesignMeta, fileName: string): Promise<DesignNode | undefined> {
    if (meta.nodes.some((n) => n.file === fileName)) return undefined;
    const stem = fileName.replace(/\.tsx$/, '');
    const slug = stem.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
    const node: DesignNode = {
      id: `node_${Date.now()}_${slug}`,
      name: stem,
      route: `/${slug}`,
      file: fileName,
      x: meta.nodes.length ? Math.max(...meta.nodes.map((n) => n.x)) + 400 : 80,
      y: meta.nodes.length ? meta.nodes[0].y : 120,
    };
    await this.storage.update(projectPath, meta.id, { nodes: [...meta.nodes, node] });
    return node;
  }
}