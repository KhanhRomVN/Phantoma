export interface DesignNode {
  id: string;
  name: string;
  route: string;
  file: string;
  x: number;
  y: number;
}

export interface DesignEdge {
  id: string;
  from: string;
  to: string;
}

export interface DesignMeta {
  id: string;
  name: string;
  description: string;
  nodes: DesignNode[];
  edges: DesignEdge[];
  createdAt: number;
  updatedAt: number;
}

export interface CreateDesignInput {
  name: string;
  description?: string;
  nodes: DesignNode[];
  edges?: DesignEdge[];
  files: Record<string, string>;
}

export interface UpdateDesignInput {
  name?: string;
  description?: string;
  nodes?: DesignNode[];
  edges?: DesignEdge[];
}

export interface DesignFileInfo {
  name: string;
  lines: number;
}

export interface DesignStoragePort {
  list(projectPath: string): Promise<DesignMeta[]>;
  get(projectPath: string, designId: string): Promise<DesignMeta | undefined>;
  create(projectPath: string, input: CreateDesignInput): Promise<DesignMeta>;
  update(projectPath: string, designId: string, updates: UpdateDesignInput): Promise<DesignMeta | undefined>;
  remove(projectPath: string, designId: string): Promise<boolean>;
  root(projectPath: string, designId: string): Promise<string>;
  resolveFile(projectPath: string, designId: string, relPath: string): Promise<string>;
  listFiles(projectPath: string, designId: string): Promise<DesignFileInfo[]>;
  readFile(projectPath: string, designId: string, fileName: string): Promise<string>;
  writeFile(
    projectPath: string,
    designId: string,
    fileName: string,
    content: string,
  ): Promise<{ created: boolean }>;
  readSources(projectPath: string, designId: string): Promise<string>;
}