import type { KitsuApp, Project } from "../../../shared/types/kitsu.types";
import { useRef, useState } from "react";
import { defaultCfg } from "../../workspace";
import { Btn } from "../../../shared/components/buttons/Btn";
import { Rng } from "../../../shared/components/inputs/RangeSlider";
import { SAMPLE, defaultPrompts } from "../constants/prompt.constants";
import { renderPrompt } from "../utils/render-prompt.util";
import { TabHeader } from "../../../shared/components/layout/TabHeader";


const VARS = ["source", "target", "series.title", "series.tags", "series.desc", "characters", "glossary", "tone", "honorifics", "prev", "lines"];
const COLS = ["#4f8cff", "#a06bff", "#e0a100", "#14b8a6", "#f26d4d", "#3fae4a", "#ec4899", "#64748b"];
const INPUT = "w-full rounded-lg border border-border bg-background px-3 py-2 !outline-none focus:border-primary";

export function PromptsTab({ app, proj }: { app: KitsuApp; proj: Project }) {
  const P = proj.prompts || defaultPrompts();
  const [sel, setSel] = useState(P.blocks[0]?.id);
  const [drag, setDrag] = useState<number | null>(null);
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [armed, setArmed] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);
  const cur: any = P.blocks.find((b: any) => b.id === sel) || P.blocks[0];
  const save = (fn: any) => { app.patchProject(proj.id, (p: any) => ({ ...p, prompts: fn(p.prompts || defaultPrompts()) })); app.commit(`${proj.folder}/prompts.json`); };
  const setBlocks = (fn: (bs: any[]) => any[]) => save((pr: any) => ({ ...pr, blocks: fn(pr.blocks) }));
  const upB = (id: any, patch: any) => setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  const drop = (to: number) => {
    if (drag === null || drag === to) return;
    setBlocks((bs) => { const next = [...bs]; next.splice(to, 0, ...next.splice(drag, 1)); return next; });
    setDrag(null);
  };
  const addBlock = (source?: any) => {
    const block = { ...(source || { text: "", on: true }), id: `block-${Date.now()}`, title: source ? `${source.title} copy` : "New block" };
    setBlocks((bs) => [...bs, block]);
    setSel(block.id);
  };
  const confirmThen = (key: string, action: () => void) => {
    if (armed !== key) return setArmed(key);
    action();
    setArmed("");
  };
  const insert = (name: string) => {
    const el = area.current, token = `{{${name}}}`;
    const start = el?.selectionStart ?? cur.text.length, end = el?.selectionEnd ?? start;
    upB(cur.id, { text: cur.text.slice(0, start) + token + cur.text.slice(end) });
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(start + token.length, start + token.length); });
  };
  const tcfg = (proj.chapters.find((c: any) => c.cfg)?.cfg || defaultCfg(proj)).translate;
  const out = renderPrompt(proj, tcfg, SAMPLE(proj), ""), full = out.map((b) => b.text).join("\n\n"), tokens = Math.ceil(full.length / 4);
  const color = (id: any) => COLS[Math.max(0, P.blocks.findIndex((b: any) => b.id === id)) % COLS.length];

  return (
    <div>
      <TabHeader title="Translation prompt" desc="Build the prompt from blocks." hint="Variables are filled with this project’s own data at translation time.">
        <Btn cls="soft sm" icon="undo" onClick={() => confirmThen("reset", () => save(() => defaultPrompts()))}>{armed === "reset" ? "Click again to reset" : "Reset to default"}</Btn>
      </TabHeader>
      <div className="mb-3 flex h-3 gap-0.5 overflow-hidden rounded-full bg-card-background">
        {out.map((b) => <button key={b.id} title={`${b.title} · ≈${Math.ceil(b.text.length / 4)} tokens`} className="border-0 p-0" style={{ flexGrow: b.text.length || 1, background: color(b.id) }} onClick={() => setSel(b.id)} />)}
      </div>
      <div className="grid grid-cols-[280px_minmax(0,1fr)] items-start gap-4">
        <aside className="rounded-2xl border border-border bg-card-background p-2">
          {P.blocks.map((b: any, i: number) => (
            <div key={b.id} draggable onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()} onDrop={() => drop(i)} className={`mb-1 flex cursor-grab items-center gap-2 rounded-lg border px-2.5 py-2 ${cur?.id === b.id ? "border-primary bg-primary/10" : "border-transparent hover:bg-card-hover"} ${b.on ? "" : "opacity-50"}`}>
              <span className="h-6 w-1 flex-none rounded-full" style={{ background: color(b.id) }} />
              <button className="min-w-0 flex-1 truncate border-0 bg-transparent p-0 text-left font-semibold" onClick={() => setSel(b.id)}>{b.title || "Untitled"}</button>
              <input type="checkbox" checked={b.on} aria-label={`Enable ${b.title}`} onChange={() => upB(b.id, { on: !b.on })} />
            </div>
          ))}
          <Btn cls="sm" icon="plus" onClick={() => addBlock()}>Add block</Btn>
          <div className="mt-3 border-t border-border pt-3">
            <Rng label="Temperature" v={P.temp} set={(v) => save((pr: any) => ({ ...pr, temp: v }))} min={0} max={1} step={0.05} />
            <Rng label="Max tokens" v={P.maxTokens} set={(v) => save((pr: any) => ({ ...pr, maxTokens: v }))} min={512} max={8192} step={256} />
          </div>
        </aside>
        <section className="rounded-2xl border border-border bg-card-background p-4">
          <div className="mb-3 flex items-center gap-2">
            {(["edit", "preview"] as const).map((v) => <button key={v} className={`rounded-full border-0 px-3 py-1 capitalize ${view === v ? "bg-primary/10 text-primary" : "bg-transparent text-text-secondary"}`} onClick={() => setView(v)}>{v}</button>)}
            <span className="ml-auto text-xs text-text-secondary">≈ {tokens} tokens</span>
            <Btn cls="sm" onClick={() => navigator.clipboard.writeText(full)}>Copy prompt</Btn>
          </div>
          {view === "preview" ? (
            <div className="max-h-[520px] overflow-auto">
              {out.map((b) => <div key={b.id} className="mb-3 whitespace-pre-wrap border-l-[3px] pl-3 font-mono text-[12.5px]" style={{ borderLeftColor: color(b.id) }}><h5 className="m-0 mb-1 text-[11px] uppercase text-primary">{b.title}</h5>{b.text}</div>)}
            </div>
          ) : cur ? (
            <>
              <div className="mb-2 flex items-center gap-2">
                <input className={INPUT} aria-label="Block title" value={cur.title} onChange={(e) => upB(cur.id, { title: e.target.value })} />
                <Btn cls="sm" onClick={() => addBlock(cur)}>Duplicate</Btn>
                <Btn cls="sm bad" icon="trash" disabled={P.blocks.length < 2} onClick={() => confirmThen(cur.id, () => setBlocks((bs) => bs.filter((b) => b.id !== cur.id)))}>{armed === cur.id ? "Confirm" : "Delete"}</Btn>
              </div>
              <textarea ref={area} className={`${INPUT} min-h-[300px] resize-y font-mono text-[12.5px]`} aria-label="Template" value={cur.text} onChange={(e) => upB(cur.id, { text: e.target.value })} />
              <div className="mt-2 flex flex-wrap gap-1">
                {VARS.map((v) => <button key={v} className="rounded-md border border-border bg-card-hover px-2 py-px font-mono text-xs hover:border-primary hover:text-primary" onClick={() => insert(v)}>{`{{${v}}}`}</button>)}
              </div>
            </>
          ) : null}
        </section>
      </div>
    </div>
  );
}
