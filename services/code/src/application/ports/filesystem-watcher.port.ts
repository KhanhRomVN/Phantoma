import type { GitMetadataChangeReason, RawFileSystemEventType } from '../models/filesystem-event.types';

export type FileSystemWatcherEvent =
  | { kind: 'fs'; type: RawFileSystemEventType; path: string }
  | { kind: 'git'; reason: GitMetadataChangeReason }
  | { kind: 'error'; message: string };

export interface FileSystemWatchHandle {
  close(): Promise<void>;
}

export interface FileSystemWatcherPort {
  watch(root: string, onEvent: (event: FileSystemWatcherEvent) => void): Promise<FileSystemWatchHandle>;
}