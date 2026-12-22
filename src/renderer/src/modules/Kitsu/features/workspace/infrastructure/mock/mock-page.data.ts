import type { Chapter, Project, Page, Bubble, StageKey } from '../../../../shared/types/kitsu.types';
import { rng } from "../../../../shared/utils/math";
import { TEMPLATES } from "../../constants/page-templates.constants";
import { SRC, trTable } from "../../constants/sample-text.constants";
import { sortBubbles } from "../../utils/reading-order.util";
import { autoTypeset } from "../../utils/typeset.util";

export function genPages(ch: Chapter, proj: Project) {
  const lang = proj.lang, out: Page[] = [], cs = proj.characters || [];
  const st = (k: StageKey) => ch.stages[k].s;
  const past = (k: StageKey) => st(k) === "done" || st(k) === "stale";
  for (let i = 0; i < ch.pages; i++) {
    const R = rng(ch.seed * 131 + i * 17 + 7), ti = Math.floor(R() * 4), T = TEMPLATES[ti];
    const bubbles: Bubble[] = []; let id = 0;
    T.forEach((p, pi) => {
      const k = R() < 0.75 ? (R() < 0.4 ? 2 : 1) : 0;
      for (let j = 0; j < k; j++) {
        const w = 15 + R() * 8, h = 13 + R() * 9, x = p[0] + 2 + R() * (p[2] - w - 4);
        const y = j ? p[1] + p[3] - h - 2 : p[1] + 2 + R() * 4, si = Math.floor(R() * 7), conf = +(0.6 + R() * 0.39).toFixed(2);
        const ty = R() < 0.8 ? "speech" : R() < 0.5 ? "thought" : "narration";
        bubbles.push({ id: "b" + id++, order: 0, type: ty, x, y, w, h, si, src: SRC[lang][si], tr: past("translate") ? trTable(proj.target)[si] : "", conf, flag: conf < 0.72 ? "low-conf" : "", panel: pi, spk: cs.length ? cs[(si + pi + i) % cs.length].id : "" });
      }
    });
    sortBubbles(bubbles, proj.dir);
    if (i % 3 === 1 && bubbles.length > 1) { const a = bubbles[0].order; bubbles[0].order = bubbles[1].order; bubbles[1].order = a; bubbles[0].flag = bubbles[0].flag || "order"; }
    const sfx = R() < 0.55 ? [{ id: "s0", x: 10 + R() * 55, y: 10 + R() * 100, w: 22, h: 11, si: Math.floor(R() * 2), kind: R() < 0.5 ? "on-art" : "texture", cleaned: past("clean") }] : [];
    const dims = [[1200, 1700], [1280, 1810], [1500, 2120], [2000, 2830], [3000, 2120]][Math.floor(R() * 5)];
    const issues: string[] = [];
    if (dims[0] > dims[1]) issues.push("spread");
    if (R() < 0.35) issues.push("low contrast");
    if (R() < 0.25) issues.push("border noise");
    const pg: Page = { id: `${ch.id}-p${i + 1}`, no: i + 1, src: dims, issues, bubbles, sfx, strokes: [], layers: [], reviewed: past("ocr"), clean: past("clean") ? "cleaned" : "none", versions: past("clean") ? ["v1 · AI inpaint"] : [], seed: ch.seed + i, hue: proj.hue, tpl: ti, lang };
    if (past("ocr")) { pg.bubbles.forEach((b) => (b.flag = "")); sortBubbles(pg.bubbles, proj.dir); }
    if (past("typeset")) pg.layers = autoTypeset(pg, proj, {});
    out.push(pg);
  }
  return out;
}
