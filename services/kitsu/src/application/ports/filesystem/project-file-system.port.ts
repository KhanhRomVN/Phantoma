// Mọi path là path tương đối so với LibraryRoot.
export interface ProjectFileSystemPort {
  readJson<T>(relativePath: string): Promise<T | null>;
  writeJson(relativePath: string, data: unknown): Promise<void>;
  writeFile(relativePath: string, data: Uint8Array): Promise<void>;
  listDirectories(relativePath: string): Promise<string[]>;
  listFiles(relativePath: string): Promise<string[]>;
  createDirectory(relativePath: string): Promise<void>;
  copyFile(sourceRelativePath: string, targetRelativePath: string): Promise<void>;
  rename(fromRelativePath: string, toRelativePath: string): Promise<void>;
}