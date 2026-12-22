export interface SourceWatcherPort {
  start(sourceId: string, sourcePath: string): void;
  stop(sourceId: string): void;
  stopAll(): void;
  activeIds(): string[];
  changedAt(sourceId: string): number;
}