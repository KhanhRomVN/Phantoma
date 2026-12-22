export interface RawFolder {
  name: string;
  fileCount: number;
  sizeBytes: number;
}

// Đọc thư mục raw nằm ngoài LibraryRoot do người dùng khai báo.
export interface SourceScannerPort {
  scan(sourcePath: string): Promise<RawFolder[]>;
  copyImages(sourcePath: string, folderName: string, targetRelativePath: string): Promise<number>;
}