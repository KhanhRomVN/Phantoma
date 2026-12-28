export interface FileTreeStat {
  size: number;
  isFile(): boolean;
  isDirectory(): boolean;
  isSymbolicLink(): boolean;
}

export interface FileTreePort {
  lstat(targetPath: string): Promise<FileTreeStat | null>;
  readdir(dirPath: string): Promise<string[]>;
  readBuffer(filePath: string): Promise<Buffer>;
  copyFileClone(src: string, dest: string): Promise<void>;
  copySymlink(src: string, dest: string): Promise<void>;
  removeTree(targetPath: string): Promise<void>;
  tmpPath(name: string): string;
  withoutAsar<T>(fn: () => Promise<T>): Promise<T>;
}