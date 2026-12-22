import type { KitsuApp, Project } from "../../../shared/types/kitsu.types";
import { Tip } from "../../../shared/components/overlays/tip";
import { useState } from "react";
import { defaultCfg } from "../../workspace";
import { Btn } from "../../../shared/components/buttons/btn";
import { Icon } from "../../../shared/components/icons/icon";
import { Fld } from "../../../shared/components/inputs/field";
import { Rng } from "../../../shared/components/inputs/range-slider";
import { SAMPLE, defaultPrompts } from "../constants/prompt.constants";
import { renderPrompt } from "../utils/render-prompt.util";

const HEADING = "m-0 mb-2 text-[11.5px] font-semibold tracking-wide text-text-secondary";
const ICON_BTN = "rounded-lg border-0 bg-transparent p-px text-text-secondary hover:bg-primary/10 hover:text-primary";

export function PromptsTab({ app, proj }: { app: KitsuApp; proj: Project }) {
  const P = proj.prompts || defaultPrompts(), [sel, setSel] = useState(P.blocks[0].id), cur = P.blocks.find((b: any) => b.id === sel) || P.blocks[0];
  const save = (fn: any) => { app.patchProject(proj.id, (p: any) => ({ ...p, prompts: fn(p.prompts || defaultPrompts()) })); app.commit(`${proj.folder}/prompts.json`); };
  const upB = (id: any, patch: any) => save((pr: any) => ({ ...pr, blocks: pr.blocks.map((b: any) => (b.id === id ? { ...b, ...patch } : b)) }));
  const mv = (i: any, d: any) => save((pr: any) => { const bs = [...pr.blocks], t = bs[i + d]; if (!t) return pr; bs[i + d] = bs[i]; bs[i] = t; return { ...pr, blocks: bs }; });
  const tcfg = (proj.chapters.find((c: any) => c.cfg)?.cfg || defaultCfg(proj)).translate;
  const out = renderPrompt(proj, tcfg, SAMPLE(proj), ""), full = out.map((b) => b.text).join("\n\n"), tokens = Math.ceil(full.length / 4);
  const VARS = ["source", "target", "series.title", "series.tags", "series.desc", "characters", "glossary", "tone", "honorifics", "prev", "lines"];
  const COLS = ["#4f8cff", "#a06bff", "#e0a100", "#14b8a6", "#f26d4d", "#3fae4a", "#ec4899", "#64748b"];
  return (
    <div>
      <div className="mb-3.5 flex items-center justify-between gap-2.5"><div><h3 className="m-0 text-lg">Translation prompt</h3><span className="text-text-secondary">Build the prompt from blocks. Variables are filled with this project’s own data at translation time.</span></div>
        <Btn cls="sm" icon="undo" onClick={() => save(() => defaultPrompts())}>Reset to default</Btn></div>
      <div className="grid grid-cols-[260px_1fr_1fr] items-start gap-[18px]">
        <div>
          <p className={HEADING}>Blocks · drag order matters</p>
          {P.blocks.map((b: any, i: any) => (<div key={b.id} className={`mb-[5px] flex w-full items-center gap-2 rounded-r-[9px] px-2.5 py-2 text-left ${sel === b.id ? "bg-primary/10 shadow-[inset_3px_0_0_rgb(var(--primary))]" : "bg-card-background"} ${b.on ? "" : "opacity-50"}`} onClick={() => setSel(b.id)} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setSel(b.id)}>
            <span className="h-2 w-2 flex-none rounded-[3px]" style={{ background: COLS[i % COLS.length] }} /><span className="min-w-0 flex-1 font-semibold">{i + 1}. {b.title}</span>
            <button className={ICON_BTN} aria-label="Move up" onClick={(e) => { e.stopPropagation(); mv(i, -1); }}><Icon n="up" s={13} /></button><button className={ICON_BTN} aria-label="Move down" onClick={(e) => { e.stopPropagation(); mv(i, 1); }}><Icon n="down" s={13} /></button>
            <button className={`relative h-5 w-[34px] flex-none rounded-xl border p-0 ${b.on ? "border-primary bg-primary/10" : "border-border bg-card-hover"}`} role="switch" aria-checked={b.on} aria-label={`Enable ${b.title}`} onClick={(e) => { e.stopPropagation(); upB(b.id, { on: !b.on }); }}><i className={`absolute top-0.5 h-3.5 w-3.5 rounded-full transition-all ${b.on ? "left-4 bg-primary" : "left-0.5 bg-text-secondary"}`} /></button></div>))}
          <div className="mt-3 rounded-xl border border-border bg-card-background p-3"><Rng label="Temperature" v={P.temp} set={(v) => save((pr: any) => ({ ...pr, temp: v }))} min={0} max={1} step={0.05} /><Rng label="Max tokens" v={P.maxTokens} set={(v) => save((pr: any) => ({ ...pr, maxTokens: v }))} min={512} max={8192} step={256} /></div>
        </div>
        <div>
          <p className={HEADING}>Edit block</p>
          <Fld label="Title"><input className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none" value={cur.title} onChange={(e) => upB(cur.id, { title: e.target.value })} /></Fld>
          <Fld label="Template"><textarea className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none min-h-[190px] resize-y font-mono text-[12.5px]" value={cur.text} onChange={(e) => upB(cur.id, { text: e.target.value })} /></Fld>
          <p className={HEADING}>Insert variable</p><div>{VARS.map((v) => <button key={v} className="mb-1 mr-1 inline-block rounded-md border border-border bg-card-hover px-[7px] py-px font-mono text-xs hover:border-primary hover:text-primary" onClick={() => upB(cur.id, { text: cur.text + `{{${v}}}` })}>{`{{${v}}}`}</button>)}</div>
        </div>
        <div className="sticky top-0">
          <div className="flex items-center justify-between gap-2.5"><p className={`${HEADING} !mb-0`}>Live preview</p><span className="inline-flex items-center rounded-full bg-primary/10 px-[9px] py-px text-xs text-primary">≈ {tokens} tokens</span></div>
          <div className="mb-3 mt-2 flex gap-0.5">{out.map((b) => { const idx = P.blocks.findIndex((x: any) => x.id === b.id); return <Tip key={b.id} text={b.title} side="top"><i key={b.id} className="block h-2 rounded-[3px]" style={{ width: Math.max(6, (b.text.length / full.length) * 300), background: COLS[idx % COLS.length] }} /></Tip>; })}</div>
          <div className="max-h-[520px] overflow-auto rounded-xl border border-border bg-card-background p-3.5">{out.map((b) => <div key={b.id} className="mb-3 whitespace-pre-wrap border-l-[3px] py-0.5 pl-3 font-mono text-[12.5px] leading-[1.55]" style={{ borderLeftColor: COLS[P.blocks.findIndex((x: any) => x.id === b.id) % COLS.length] }}><h5 className="m-0 mb-[3px] font-sans text-[11px] font-semibold uppercase tracking-wider text-primary">{b.title}</h5>{b.text}</div>)}</div>
          <p className="text-xs text-text-secondary">Preview uses 4 sample lines. In Translate you can preview the prompt for the real page.</p>
        </div>
      </div>
    </div>
  );
}
