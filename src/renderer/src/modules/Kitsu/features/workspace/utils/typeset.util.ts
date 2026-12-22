import type { Page, Project, Layer } from '../../../shared/types/kitsu.types';
import { sfxTable } from "../constants/sample-text.constants";
import { fitSize } from "./text-fit.util";

export function autoTypeset(page: Page, proj: Project, opt: { byChar?: boolean; ai?: boolean }): Layer[] {
  const L: Layer[] = page.bubbles.filter((b) => b.tr).map((b) => {
    const f = b.type === "thought" ? "Patrick Hand" : b.type === "narration" ? "Bricolage Grotesque" : "Comic Neue";
    const chr = opt.byChar === false ? null : (proj.characters || []).find((c) => c.id === b.spk);
    return { id: "t" + b.id, bid: b.id, spk: b.spk, text: b.tr, x: b.x + b.w * 0.12, y: b.y + b.h * 0.14, w: b.w * 0.76, h: b.h * 0.72, font: chr?.font || f, size: +fitSize(b.tr, b.w * 0.76, b.h * 0.72).toFixed(2), lead: 1.1, track: 0, align: "center", color: "#141414", stroke: 0, strokeColor: "#ffffff", bold: b.type === "speech", italic: b.type === "thought", rot: 0, vis: true, kind: "text", ai: !!opt.ai };
  });
  page.sfx.forEach((s) => L.push({ id: "t" + s.id, sid: s.id, text: sfxTable(proj.target)[s.si % 2], x: s.x, y: s.y, w: s.w, h: s.h, font: "Bangers", size: 5.5, lead: 1, track: 0.04, align: "center", color: "#f4f4f4", stroke: 0.5, strokeColor: "#111111", bold: false, italic: false, rot: -8, vis: true, kind: "sfx", ai: !!opt.ai }));
  return L;
}
