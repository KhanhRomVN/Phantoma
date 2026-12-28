import path from 'path';

export interface ProcessingConfig {
  pollMs: number;
  dataDir: string;
  libraryRoot: string;
}

export function loadProcessingConfig(env: NodeJS.ProcessEnv = process.env): ProcessingConfig {
  const pollMs = Number(env.KITSU_WORKER_POLL_MS || 1000);
  if (!Number.isInteger(pollMs) || pollMs < 100) throw new Error('KITSU_WORKER_POLL_MS must be an integer >= 100');
  const dataDir = env.KITSU_DATA_DIR || '';
  if (!dataDir) throw new Error('KITSU_DATA_DIR is required');
  return { pollMs, dataDir, libraryRoot: env.KITSU_LIBRARY_ROOT || path.join(dataDir, 'library') };
}
