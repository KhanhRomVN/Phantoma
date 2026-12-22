import { now } from "../../utils/format";

/* ───────────── virtual disk (replace with real fs) ───────────── */
export const fsAdapter = {
  log: [] as { t: string; path: string; bytes: number }[],
  writeJSON(path: string, data: unknown) { this.log.unshift({ t: now(), path, bytes: JSON.stringify(data ?? {}).length }); this.log.length = Math.min(this.log.length, 60); },
  async renameFolder(_from: string, to: string, { locked }: { locked?: boolean }) { if (locked) throw new Error("EBUSY: resource busy or locked"); return to; },
  readJSON() { return null; },
};
