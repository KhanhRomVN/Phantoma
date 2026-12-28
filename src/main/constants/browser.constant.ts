import type { ForkDef } from '../types/browser.type';

export const EXE_NAME = process.platform === 'win32' ? 'chrome.exe' : 'chrome';

export const LATEST_TTL_MS = 10 * 60 * 1000;
export const ERROR_TTL_MS = 60 * 1000;
export const VERSION_RE = /^\d+\.\d+\.\d+\.\d+-\d+$/;

export const FORK_DEFS: ForkDef[] = [
  {
    id: 'ungoogled',
    name: 'Ungoogled Chromium',
    desc: 'Chromium without Google services, privacy first',
    badge: 'Privacy',
    tone: 'success',
    url: 'https://ungoogled-software.github.io/',
    dirPrefix: 'ungoogled-chromium',
    systemDirs: ['/opt/ungoogled-chromium'],
    source: {
      listUrl:
        'https://ungoogled-software.github.io/ungoogled-chromium-binaries/releases/linux_portable/64bit/',
      downloadUrl: (v) =>
        `https://github.com/ungoogled-software/ungoogled-chromium-portablelinux/releases/download/${v}/ungoogled-chromium-${v}-x86_64_linux.tar.xz`,
    },
  },
];
