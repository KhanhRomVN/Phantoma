import type { Chapter } from '../../../shared/types/kitsu.types';
import { STAGES } from "../../workspace";

export const chProg = (ch: Chapter) => Math.round(STAGES.reduce((a, s) => a + (ch.stages[s.k].s === "done" ? 1 : ch.stages[s.k].s === "wip" ? ch.stages[s.k].p / 100 : 0), 0) / STAGES.length * 100);

export const firstOpen = (ch: Chapter) => { const i = STAGES.findIndex((s) => ch.stages[s.k].s === "todo" || ch.stages[s.k].s === "wip"); return i < 0 ? STAGES.length - 1 : i; };
