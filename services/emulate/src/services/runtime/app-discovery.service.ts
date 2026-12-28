import fs from 'fs';
import os from 'os';
import path from 'path';

export interface DiscoveredApp {
  name: string;
  exec: string;
  icon?: string;
  description?: string;
  path: string;
}

const APPLICATIONS_PATHS = ['/usr/share/applications', path.join(os.homedir(), '.local/share/applications')];

const ICON_THEME_PATHS = [
  '/usr/share/icons/hicolor/48x48/apps',
  '/usr/share/icons/hicolor/128x128/apps',
  '/usr/share/icons/hicolor/256x256/apps',
  '/usr/share/icons/hicolor/scalable/apps',
  '/usr/share/pixmaps',
  path.join(os.homedir(), '.local/share/icons/hicolor/48x48/apps'),
];

function findIconPath(iconName?: string): string | undefined {
  if (!iconName) return undefined;
  if (path.isAbsolute(iconName)) return fs.existsSync(iconName) ? iconName : undefined;
  return ICON_THEME_PATHS.flatMap((dir) =>
    ['.png', '.svg', '.xpm', ''].map((ext) => path.join(dir, `${iconName}${ext}`)),
  ).find((candidate) => fs.existsSync(candidate));
}

function parseDesktopFile(content: string): Record<string, string> {
  const entry: Record<string, string> = {};
  let inDesktopEntry = false;
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (trimmed.startsWith('[')) inDesktopEntry = trimmed === '[Desktop Entry]';
    const separator = trimmed.indexOf('=');
    if (inDesktopEntry && separator > 0) entry[trimmed.slice(0, separator)] = trimmed.slice(separator + 1);
  }
  return entry;
}

export function listInstalledApps(): DiscoveredApp[] {
  const apps = new Map<string, DiscoveredApp>();
  for (const dir of APPLICATIONS_PATHS) {
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir)) {
      if (!file.endsWith('.desktop')) continue;
      const filePath = path.join(dir, file);
      let entry: Record<string, string>;
      try {
        entry = parseDesktopFile(fs.readFileSync(filePath, 'utf-8'));
      } catch {
        continue;
      }
      if (!entry.Name || !entry.Exec || entry.NoDisplay?.toLowerCase() === 'true') continue;
      const exec = entry.Exec.replace(/%[fFuUdDnNijkvm]/g, '').trim();
      const key = `${entry.Name}:${exec}`;
      if (apps.has(key)) continue;
      apps.set(key, {
        name: entry.Name,
        exec,
        icon: findIconPath(entry.Icon),
        description: entry.Comment,
        path: filePath,
      });
    }
  }
  return [...apps.values()].sort((a, b) => a.name.localeCompare(b.name));
}