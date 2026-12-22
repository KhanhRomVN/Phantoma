import path from 'path';

export interface ServerConfig {
  host: string;
  port: number;
  token: string;
  allowedOrigins: string[];
  dataDir: string;
  libraryRoot: string;
}

const LOOPBACK_HOSTS = ['127.0.0.1', '::1', 'localhost'];

export function loadServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const host = env.KITSU_HOST || '127.0.0.1';
  const port = Number(env.KITSU_PORT || 3065); // ASSUMED: cổng dev mặc định, host sẽ cấp cổng ngẫu nhiên
  const token = env.KITSU_TOKEN || '';
  const allowedOrigins = (env.KITSU_ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin && origin !== '*');

  if (!LOOPBACK_HOSTS.includes(host)) throw new Error('KITSU_HOST must be a loopback address');
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('KITSU_PORT is invalid');
  if (!token) throw new Error('KITSU_TOKEN is required');
  const dataDir = env.KITSU_DATA_DIR || '';
  if (!dataDir) throw new Error('KITSU_DATA_DIR is required');

  // ASSUMED: chưa có màn chọn LibraryRoot nên mặc định nằm trong dataDir
  const libraryRoot = env.KITSU_LIBRARY_ROOT || path.join(dataDir, 'library');

  return { host, port, token, allowedOrigins, dataDir, libraryRoot };
}