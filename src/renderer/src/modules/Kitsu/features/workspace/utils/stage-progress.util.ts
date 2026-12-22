import type { Chapter, Page, StageKey } from '../../../shared/types/kitsu.types';
import { STAGES } from "../constants/pipeline-stages.constants";

export const stageOf = (k: StageKey) => STAGES.find((s) => s.k === k)!;

export const stagePct = (k: StageKey, ch: Chapter, pages: Page[]) => {
  const n = pages.length || 1, f = (fn: (p: Page) => boolean) => Math.round((pages.filter(fn).length / n) * 100), st = ch.stages[k];
  if (k === "ocr") return ch.ocrRun ? f((p) => p.reviewed) : 0;
  if (k === "clean") return f((p) => p.clean !== "none");
  if (k === "translate") return f((p) => p.bubbles.every((b) => b.tr));
  if (k === "typeset") return f((p) => !p.bubbles.length || p.layers.length > 0);
  return st.s === "done" || st.s === "stale" ? 100 : st.p;
};
