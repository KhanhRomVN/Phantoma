// ── React ──
import { useEffect, useState } from 'react';

// ── Services ──
import { gitSnapshots } from '../../../shared/services/git-snapshot.service';

// ─── Types ───────────────────────────────────────────────────────────────────
export type GitFileStatus = 'added' | 'modified';
export type GitStatusMap = Record<string, GitFileStatus>;

// ─── Constants ───────────────────────────────────────────────────────────────
const EMPTY: GitStatusMap = {};

// ─── Functions ───────────────────────────────────────────────────────────────
function sameMap(a: GitStatusMap, b: GitStatusMap): boolean {
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((k) => a[k] === b[k]);
}

// ─── Hook ────────────────────────────────────────────────────────────────────
/** Đọc trạng thái file Git từ snapshot dùng chung của Code server (không polling). */
export function useGitFileStatus(root?: string): GitStatusMap {
  // ── State ──
  const [map, setMap] = useState<GitStatusMap>(() =>
    root ? (gitSnapshots.latest(root)?.fileStatus ?? EMPTY) : EMPTY,
  );

  // ── Effects ──
  useEffect(() => {
    if (!root) {
      setMap(EMPTY);
      return;
    }
    return gitSnapshots.subscribe(root, (snapshot) => {
      const next = snapshot?.fileStatus ?? EMPTY;
      setMap((prev) => (sameMap(prev, next) ? prev : next));
    });
  }, [root]);

  return map;
}