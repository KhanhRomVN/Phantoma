export interface Source {
  id: string;
  projectId: string;
  path: string;
  watch: boolean;
}

export interface InboxItem {
  id: string;
  sourceId: string;
  name: string;
  fileCount: number;
  sizeBytes: number;
  foundAt: string;
  status: 'new' | 'imported' | 'ignored';
}

export interface RawImportPolicy {
  mode: 'copy' | 'move' | 'link';
  verify: boolean;
}

export const DEFAULT_RAW_IMPORT_POLICY: RawImportPolicy = { mode: 'copy', verify: true };