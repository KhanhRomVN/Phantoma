import type { Project } from '../../../shared/types/kitsu.types';
import { LANGS } from "../../../shared/constants/language.constants";
import { defaultPrompts } from "../constants/prompt.constants";

export function renderPrompt(proj: Project, t: { chars?: boolean; glossary?: boolean; prevPage?: boolean; tone?: string; honorifics?: string }, lines: { n: number; src: string; spk?: string }[], prev?: string) {
  const P = proj.prompts || defaultPrompts(), cs = proj.characters || [], nm = (id: string) => cs.find((c) => c.id === id)?.name || "Unknown";
  const d = proj.desc || "", V: Record<string, string | undefined> = {
    source: LANGS[proj.lang].n, target: LANGS[proj.target].n, "series.title": proj.name, "series.tags": proj.tags.join(", "), "series.desc": d.slice(0, 420) + (d.length > 420 ? "…" : ""),
    characters: t.chars === false ? "(disabled)" : cs.map((c) => `- ${c.name}${c.tr && c.tr !== c.name ? ` → ${c.tr}` : ""} (${c.role}${c.age ? `, ${c.age}` : ""}): ${c.personality} Speech: ${c.speech}${c.pronouns ? ` Address: ${c.pronouns}.` : ""}`).join("\n") || "(none)",
    glossary: t.glossary === false ? "(disabled)" : (proj.glossary || []).map((g) => `- ${g.src} → ${g.tgt} [${g.type}]${g.note ? ` ${g.note}` : ""}`).join("\n") || "(none)",
    tone: t.tone, honorifics: t.honorifics, prev: t.prevPage === false ? "(disabled)" : prev || "Mio finds a dark lantern and hears a voice inside.",
    lines: lines.map((l) => `${l.n}. [${l.spk ? nm(l.spk) : "?"}] ${l.src}`).join("\n"),
  };
  return P.blocks.filter((b) => b.on).map((b) => ({ id: b.id, title: b.title, text: b.text.replace(/\{\{([\w.]+)\}\}/g, (m: string, k: string) => (k in V ? String(V[k]) : m)) }));
}
