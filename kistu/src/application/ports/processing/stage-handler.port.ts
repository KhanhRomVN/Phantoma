import type { StageKey } from '../../../domain/pipeline/pipeline.types';

export interface StageContext {
  chapterPath: string;
  onProgress: (progress: number) => void;
  isCancelled: () => boolean;
}

export interface StageHandlerPort {
  readonly stage: StageKey;
  // Trả về false khi bị hủy giữa chừng.
  run(context: StageContext): Promise<boolean>;
}