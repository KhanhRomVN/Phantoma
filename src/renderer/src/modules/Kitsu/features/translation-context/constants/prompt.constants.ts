import type { Project } from '../../../shared/types/kitsu.types';
import { SRC } from "../../workspace";

export const defaultPrompts = () => ({ temp: 0.4, maxTokens: 4096, blocks: [
  { id: "sys", title: "Role & rules", on: true, text: "You are a professional manga translator working from {{source}} into {{target}}. Preserve tone, humor and each character’s voice. Never add commentary or explanations." },
  { id: "series", title: "Series context", on: true, text: "Series: {{series.title}}\nGenre: {{series.tags}}\nSynopsis: {{series.desc}}" },
  { id: "chars", title: "Characters", on: true, text: "Cast and how they speak:\n{{characters}}" },
  { id: "gloss", title: "Glossary", on: true, text: "Always use these fixed translations:\n{{glossary}}" },
  { id: "style", title: "Style guide", on: true, text: "Tone: {{tone}}. Honorifics: {{honorifics}}. Keep lines short enough to fit inside speech bubbles." },
  { id: "prev", title: "Previous context", on: true, text: "Summary of the previous page: {{prev}}" },
  { id: "input", title: "Page input", on: true, text: "Translate these lines, in reading order. Each line is numbered and tagged with its speaker:\n{{lines}}" },
  { id: "out", title: "Output format", on: true, text: "Return only valid JSON: [{\"n\": number, \"text\": string}]" },
] });

export const SAMPLE = (proj: Project) => { const cs = proj.characters || []; return SRC[proj.lang].slice(0, 4).map((src, i) => ({ n: i + 1, src, spk: cs.length ? cs[i % cs.length].id : "" })); };
