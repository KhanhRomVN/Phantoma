export interface VolumeCover {
  volume: number;
  file: string;
  dataUrl: string;
  primary: boolean;
}

export interface VolumeCoverStoragePort {
  listCovers(projectFolder: string): Promise<VolumeCover[]>;
  importVolumeCover(sourcePath: string, projectFolder: string, volume: number): Promise<void>;
  setPrimaryCover(projectFolder: string, volume: number): Promise<void>;
  removeVolumeCover(projectFolder: string, volume: number): Promise<void>;
}