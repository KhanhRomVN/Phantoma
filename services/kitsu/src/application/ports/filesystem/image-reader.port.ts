export interface ImageReaderPort {
  readDataUrl(relativePath: string): Promise<string>;
}