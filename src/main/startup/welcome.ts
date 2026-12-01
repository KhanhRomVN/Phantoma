/**
 * ------------------------------------------------------------------
 * Welcome TUI (Electron main)
 * ------------------------------------------------------------------
 * In banner PHANTOMA + phần giới thiệu Zen / Phantoma ra terminal khi
 * tiến trình chính Electron khởi động. Bỏ qua khi stdout không phải TTY.
 *
 * Main functions:
 * - printWelcome() : In banner, tagline và danh sách công cụ
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Electron ──
import { app } from 'electron';

// ─── ANSI helpers ───────────────────────────────────────────────────────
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
const cyan = ansi('1;36');

// eslint-disable-next-line no-control-regex
const ANSI_RE = /\x1b\[[0-9;]*m/g;
const vlen = (s: string): number => s.replace(ANSI_RE, '').length;

// ─── Constants ──────────────────────────────────────────────────────────
const BANNER_LINES = [
  '██████╗ ██╗  ██╗ █████╗ ███╗   ██╗████████╗ ██████╗ ███╗   ███╗ █████╗ ',
  '██╔══██╗██║  ██║██╔══██╗████╗  ██║╚══██╔══╝██╔═══██╗████╗ ████║██╔══██╗',
  '██████╔╝███████║███████║██╔██╗ ██║   ██║   ██║   ██║██╔████╔██║███████║',
  '██╔═══╝ ██╔══██║██╔══██║██║╚██╗██║   ██║   ██║   ██║██║╚██╔╝██║██╔══██║',
  '██║     ██║  ██║██║  ██║██║ ╚████║   ██║   ╚██████╔╝██║ ╚═╝ ██║██║  ██║',
  '╚═╝     ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═══╝   ╚═╝    ╚═════╝ ╚═╝     ╚═╝╚═╝  ╚═╝',
];

// Gradient: orange → gold (256-color palette)
const GRADIENT = [208, 214, 220, 226, 221, 215];

const TAGLINE = 'Phantoma Desktop';
const BANNER_WIDTH = 71;
const MIN_WIDTH = 44;
const MAX_WIDTH = 72;

const AUTHOR = {
  name: 'KhanhRomVN',
  role: 'Author of Phantoma and its components',
  url: 'https://github.com/KhanhRomVN',
};

const TOOLS = [
  {
    name: 'Zen',
    summary: 'AI coding agent for VS Code',
    url: 'https://github.com/KhanhRomVN/Zen',
  },
  {
    name: 'Phantoma',
    summary: 'Interconnected security and tooling suite',
    url: 'https://github.com/KhanhRomVN/Phantoma',
  },
];

// ─── Helpers ────────────────────────────────────────────────────────────

const cardWidth = (): number => {
  const cols = process.stdout.columns || 80;
  return Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, cols - 4));
};

const sectionTitle = (label: string, width: number): string => {
  const rule = '─'.repeat(Math.max(2, width - vlen(label) - 4));
  return `${dim('──')} ${bold(label)} ${dim(rule)}`;
};

// ─── Functions ──────────────────────────────────────────────────────────

export const printWelcome = (): void => {
  if (!process.stdout.isTTY) return;

  const cols = process.stdout.columns || 80;
  const width = cardWidth();
  const bar = dim('│') + '  ';

  console.log();
  if (cols >= BANNER_WIDTH + 4) {
    BANNER_LINES.forEach((line, i) => {
      console.log('  ' + fg256(GRADIENT[i % GRADIENT.length])(line));
    });
    console.log();
  } else {
    console.log('  ' + fg256(214)('◆ ') + bold('PHANTOMA'));
  }
  console.log('  ' + bold(TAGLINE) + '  ' + dim(`v${app.getVersion()}`));
  console.log();

  console.log('  ' + sectionTitle('Developer', width));
  console.log();
  console.log('  ' + fg256(39)('◆') + ' ' + bold(AUTHOR.name));
  console.log('  ' + bar + dim(AUTHOR.role));
  console.log('  ' + bar + cyan('↗ ') + cyan(AUTHOR.url));
  console.log();

  console.log('  ' + sectionTitle('Companion tools', width));
  for (const tool of TOOLS) {
    console.log();
    console.log('  ' + fg256(39)('◆') + ' ' + bold(tool.name) + '  ' + dim(tool.summary));
    console.log('  ' + bar + cyan('↗ ') + cyan(tool.url));
  }
  console.log();
};