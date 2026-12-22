import type { Bubble, ReadDir } from '../../../shared/types/kitsu.types';
export function sortBubbles(bs: Bubble[], dir: ReadDir) {
  const s = [...bs].sort((a, b) => { if (dir === "ttb") return a.y - b.y; const ra = Math.round(a.y / 24), rb = Math.round(b.y / 24); if (ra !== rb) return ra - rb; return dir === "rtl" ? b.x - a.x : a.x - b.x; });
  s.forEach((b, i) => (b.order = i + 1));
  return bs;
}
