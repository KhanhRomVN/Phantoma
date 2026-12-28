import os from 'os';
import path from 'path';

export interface ServerConfig {
  host: string;
  port: number;
  dataDir: string;
  libraryRoot: string;
}

export function loadServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const host = env.KITSU_HOST || '127.0.0.1';
  const port = Number(env.KITSU_PORT || 0);

  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('KITSU_PORT is invalid');
  // ASSUMED: mặc định theo quy ước ~/.phantoma/<service> của các service khác
  const dataDir = env.KITSU_DATA_DIR || path.join(os.homedir(), '.phantoma', 'kitsu');

  // ASSUMED: chưa có màn chọn LibraryRoot nên mặc định nằm trong dataDir
  const libraryRoot = env.KITSU_LIBRARY_ROOT || path.join(dataDir, 'library');

  return { host, port, dataDir, libraryRoot };
}