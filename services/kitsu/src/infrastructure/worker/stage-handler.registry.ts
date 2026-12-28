import type { StageHandlerPort } from '../../application/ports/processing/stage-handler.port';
import type { StageKey } from '../../domain/pipeline/pipeline.types';
import { exportChapter } from '../export/export-stage.handler';
import { normalizeChapter } from '../imaging/normalize-stage.handler';

export function createStageHandlers(libraryRoot: string): ReadonlyMap<StageKey, StageHandlerPort> {
  const handlers: StageHandlerPort[] = [
    {
      stage: 'normalize',
      run: ({ chapterPath, onProgress, isCancelled }) =>
        normalizeChapter(libraryRoot, chapterPath, onProgress, isCancelled),
    },
    {
      stage: 'export',
      run: ({ chapterPath, onProgress, isCancelled }) =>
        exportChapter(libraryRoot, chapterPath, onProgress, isCancelled),
    },
  ];
  return new Map(handlers.map((handler) => [handler.stage, handler]));
}