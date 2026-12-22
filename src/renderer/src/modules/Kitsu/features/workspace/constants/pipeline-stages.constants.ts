import type { Project, StageKey, Stages } from '../../../shared/types/kitsu.types';
import { rng } from "../../../shared/utils/math";
import { OCR_ENGINES, PRESETS } from "./stage-options.constants";

export const STAGES: { k: StageKey; n: string; c: string; dir: string; cfg: string; d: string }[] = [
  { k: "normalize", n: "Normalize", c: "#4f8cff", dir: "01_normalize", cfg: "normalize.json", d: "Pixel standard, levels, spreads" },
  { k: "ocr", n: "OCR & Review", c: "#a06bff", dir: "02_ocr", cfg: "ocr.json", d: "Read text, fix it right away" },
  { k: "clean", n: "Clean", c: "#14b8a6", dir: "03_clean", cfg: "clean.json", d: "Mask, AI inpaint, refine" },
  { k: "translate", n: "Translate", c: "#e0a100", dir: "04_translate", cfg: "translation.json", d: "Manual + AI assist" },
  { k: "typeset", n: "Typeset", c: "#f26d4d", dir: "05_typeset", cfg: "typeset.json", d: "Manual, auto & AI lettering" },
  { k: "export", n: "Export", c: "#3fae4a", dir: "06_export", cfg: "export.json", d: "PNG, PSD, PDF, CBZ…" },
];

export const defaultCfg = (proj: Project) => ({
  normalize: { preset: "scan-bw", ...PRESETS[0].cfg, trim: true, split: true, format: "png", naming: "{nnn}" },
  ocr: { engine: OCR_ENGINES[proj.lang][0], detector: "comic-text-detector", sfx: true, onArt: true, autoMask: true, minConf: 0.6 },
  clean: { model: "LaMa (fast)", strength: 70, feather: 2 },
  translate: { mode: "assist", chars: true, glossary: true, prevPage: true, tone: "Natural", honorifics: "Keep" },
  typeset: { preset: "Standard", autoFit: true, byChar: true },
  export: { formats: ["png", "cbz"], jpgQ: 92, naming: "{series} - c{ch} - p{nnn}", maxW: 0, dpi: 72, credits: true, folder: "06_export" },
});

export function stagesFor(prog: number, seed: number, stale?: StageKey[] | null): Stages {
  const R = rng(seed * 7);
  const o = {} as Stages;
  STAGES.forEach((s, i) => {
    o[s.k] = i < prog ? { s: "done", p: 100 } : i === prog ? { s: "wip", p: Math.floor(15 + R() * 70) } : { s: "todo", p: 0 };
  });
  if (stale) stale.forEach((k) => (o[k] = { s: "stale", p: 100 }));
  return o;
}
