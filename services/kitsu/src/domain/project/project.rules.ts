const FORBIDDEN_CHARS = /[<>:"/\\|?*\x00-\x1f]+/g;
const RESERVED_NAMES = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i;

export function toProjectFolderName(name: string): string {
  const folder = name
    .replace(FORBIDDEN_CHARS, '')
    .trim()
    .replace(/\s+/g, '_')
    .replace(/^\.+|\.+$/g, '');
  if (!folder || RESERVED_NAMES.test(folder)) throw new Error('Invalid project name');
  return folder;
}

export function toChapterFolderName(chapterNumber: number): string {
  if (!Number.isFinite(chapterNumber) || chapterNumber < 0) throw new Error('Invalid chapter number');
  const [whole, fraction] = String(chapterNumber).split('.');
  return `ch_${whole.padStart(3, '0')}${fraction ? `_${fraction}` : ''}`;
}