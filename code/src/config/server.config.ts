import os from 'os';
import path from 'path';

export interface AppConfig {
  port: number;
  host: string;
  allowedOrigins: string[];
  token: string;
  grantSecret: string;
  env: string;
  dataDir: string;
  dbPath: string;
  terminalHistoryDir: string;
  legacyTerminalHistoryDirs: string[];
  jsDebugDirs: string[];
  designNodePaths: string[];
}

function expandHome(p: string): string {
  if (!p.startsWith('~')) return p;
  return path.join(os.homedir(), p.slice(1));
}

function getEnv(key: string, defaultVal: string): string {
  const val = process.env[key];
  return val && val !== '' ? val : defaultVal;
}

const dataDir = expandHome(getEnv('CODE_DATA_DIR', '~/.phantoma/code'));

const currentConfig: AppConfig = {
  port: parseInt(getEnv('CODE_PORT', '3055'), 10),
  host: getEnv('CODE_HOST', '127.0.0.1'),
  allowedOrigins: getEnv('CODE_ALLOWED_ORIGINS', '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  token: getEnv('CODE_TOKEN', ''),
  grantSecret: getEnv('CODE_GRANT_SECRET', 'phantoma-dev-grant-secret-3f9a1c7e5b2d4086'),
  env: getEnv('ENV', 'development'),
  dataDir,
  dbPath: path.join(dataDir, 'code.sql'),
  terminalHistoryDir: path.join(dataDir, 'terminal-history'),
  legacyTerminalHistoryDirs: getEnv('CODE_LEGACY_TERMINAL_HISTORY_DIR', '')
    .split(',')
    .map((d) => expandHome(d.trim()))
    .filter(Boolean),
  jsDebugDirs: [
    ...getEnv('CODE_JS_DEBUG_DIR', '')
      .split(',')
      .map((d) => expandHome(d.trim()))
      .filter(Boolean),
    ...((process as { resourcesPath?: string }).resourcesPath
      ? [path.join((process as { resourcesPath?: string }).resourcesPath as string, 'resources', 'js-debug')]
      : []),
    path.resolve(process.cwd(), 'resources', 'js-debug'),
    path.resolve(process.cwd(), '..', 'resources', 'js-debug'),
  ],
  designNodePaths: [
    ...getEnv('CODE_DESIGN_NODE_PATH', '')
      .split(',')
      .map((d) => expandHome(d.trim()))
      .filter(Boolean),
    path.resolve(process.cwd(), 'node_modules'),
    path.resolve(process.cwd(), '..', 'node_modules'),
  ],
};

if (Number.isNaN(currentConfig.port)) {
  throw new Error('CODE_PORT must be a valid number');
}

export const getConfig = (): AppConfig => currentConfig;