export interface CoverStoragePort {
  importCover(sourcePath: string, projectFolder: string): Promise<void>;
  readCover(projectFolder: string): Promise<{ mimeType: string; data: Buffer } | null>;
}