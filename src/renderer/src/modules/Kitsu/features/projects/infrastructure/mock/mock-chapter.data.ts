import { stagesFor } from "../../../workspace";
import { pad } from "../../../../shared/utils/format";

export function mkChapters(pid: string, n: number, perVol: number, progs: number[], seed0: number, titles: string[]) {
  return Array.from({ length: n }, (_, i) => {
    const no = i + 1, p0 = progs[i] ?? 0, prog = p0 <= 1 ? p0 : p0 === 2 ? 1 : p0 - 1;
    return { id: `${pid}-c${no}`, no, title: titles[i] || "", vol: Math.floor(i / perVol) + 1, folder: `ch_${pad(no)}`, pages: 8 + (no % 4), seed: seed0 + no * 3, stages: stagesFor(prog, seed0 + no, prog === 6 && no % 2 ? ["export"] : null), cfg: null, note: "", ocrRun: prog >= 1, rawSource: { path: `D:/Downloads/raws/${pid}/ch_${pad(no)}`, files: 8 + (no % 4), size: `${Math.round((8 + (no % 4)) * 2.1)} MB`, mode: "copy", at: ["Oct 12", "Oct 19", "Oct 26", "Nov 2", "Nov 9", "Nov 16"][i % 6] } };
  });
}
