import os from 'os';

let APP_VERSION = '?.?.?';
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const pkg = require('../../package.json');
  APP_VERSION = pkg.version ?? APP_VERSION;
} catch {
  APP_VERSION = '?.?.?';
}

const USE_COLOR = Boolean(process.stdout.isTTY) && !process.env['NO_COLOR'];

const ansi =
  (code: string) =>
  (t: string): string =>
    USE_COLOR ? `\x1b[${code}m${t}\x1b[0m` : t;

const fg256 =
  (n: number) =>
  (t: string): string =>
    USE_COLOR ? `\x1b[38;5;${n}m${t}\x1b[0m` : t;

const bold = ansi('1');
const dim = ansi('2');
const green = ansi('1;32');
const cyan = ansi('1;36');

const ANSI_RE = /\x1b\[[0-9;]*m/g;
const vlen = (s: string): number => s.replace(ANSI_RE, '').length;
const padEnd = (s: string, width: number): string => s + ' '.repeat(Math.max(0, width - vlen(s)));

const print = (lines: string[]): void => lines.forEach((l) => console.log('  ' + l));

function cardWidth(): number {
  const cols = process.stdout.columns || 80;
  return Math.max(44, Math.min(72, cols - 4));
}

function sectionTitle(label: string, width: number): string {
  const rule = '─'.repeat(Math.max(2, width - vlen(label) - 4));
  return `${dim('──')} ${bold(label)} ${dim(rule)}`;
}

const BANNER_LINES = [
  '██████╗ ██████╗  ██████╗ ███████╗██╗██╗     ███████╗',
  '██╔══██╗██╔══██╗██╔═══██╗██╔════╝██║██║     ██╔════╝',
  '██████╔╝██████╔╝██║   ██║█████╗  ██║██║     █████╗  ',
  '██╔═══╝ ██╔══██╗██║   ██║██╔══╝  ██║██║     ██╔══╝  ',
  '██║     ██║  ██║╚██████╔╝██║     ██║███████╗███████╗',
  '╚═╝     ╚═╝  ╚═╝ ╚═════╝ ╚═╝     ╚═╝╚══════╝╚══════╝',
];

const GRADIENT = [45, 39, 33, 27, 21, 57];
const BANNER_WIDTH = 52;

const TOOLS = [
  { name: 'Zen', summary: 'AI coding agent for VS Code', url: 'https://github.com/KhanhRomVN/Zen' },
  { name: 'Phantoma', summary: 'Interconnected security and tooling suite', url: 'https://github.com/KhanhRomVN/Phantoma' },
];

function printIntro(): void {
  const width = cardWidth();
  console.log('  ' + sectionTitle('Companion tools', width));
  for (const tool of TOOLS) {
    console.log();
    console.log('  ' + fg256(39)('◆') + ' ' + bold(tool.name) + '  ' + dim(tool.summary));
    console.log('  ' + dim('│') + '  ' + cyan('↗ ') + cyan(tool.url));
  }
  console.log();
}

export function printBanner(): void {
  const cols = process.stdout.columns || 80;
  console.log();
  if (cols >= BANNER_WIDTH + 4) {
    BANNER_LINES.forEach((line, i) => {
      console.log('  ' + fg256(GRADIENT[i % GRADIENT.length])(line));
    });
    console.log();
  } else {
    console.log('  ' + fg256(45)('◆ ') + bold('PROFILE'));
  }
  console.log('  ' + bold('Phantoma Profile Server') + '  ' + dim(`v${APP_VERSION}`));
  console.log('  ' + dim('Profile sources, browser folders and saved logins'));
  console.log();
  printIntro();
}

function lanAddress(): string | null {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const ni of list ?? []) {
      if (ni.family === 'IPv4' && !ni.internal) return ni.address;
    }
  }
  return null;
}

export function printStarted(port: number, dataDir: string): void {
  const width = cardWidth();
  const LABEL_W = 6;
  const lan = lanAddress();

  const endpoints = (hostname: string): string[] => [
    `${dim(padEnd('API', LABEL_W))}  ${cyan(`http://${hostname}:${port}/api/v1`)}`,
    `${dim(padEnd('Health', LABEL_W))}  ${cyan(`http://${hostname}:${port}/health`)}`,
  ];

  const lines: string[] = [
    `${green('✓')} ${bold('Profile server is running')}`,
    '',
    sectionTitle('Local', width),
    ...endpoints('localhost'),
  ];

  if (lan) lines.push('', sectionTitle('Network', width), ...endpoints(lan));

  lines.push('', sectionTitle('Data', width), `${dim(padEnd('Dir', LABEL_W))}  ${dataDir}`);
  lines.push('', dim('Press Ctrl+C to stop.'));

  console.log();
  print(lines);
  console.log();
}