export type GitMetadataChangeReason = 'git-index' | 'git-head' | 'git-ref';

export type RawFileSystemEventType = 'add' | 'change' | 'unlink' | 'addDir' | 'unlinkDir';

export interface FileSystemChangeEvent {
  root: string;
  sequence: number;
  changedDirectories: string[];
  changedPaths: string[];
  removedPaths: string[];
  rescanRequired: boolean;
  occurredAt: number;
}

export interface GitMetadataChangeEvent {
  root: string;
  sequence: number;
  reason: GitMetadataChangeReason;
  occurredAt: number;
}

export interface WatchErrorEvent {
  root: string;
  message: string;
  occurredAt: number;
}

export interface WatchEventMap {
  'fs-change': FileSystemChangeEvent;
  'git-change': GitMetadataChangeEvent;
  'watch-error': WatchErrorEvent;
}

export type WatchEventName = keyof WatchEventMap;