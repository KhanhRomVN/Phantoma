import { useEffect, useState } from "react";
import { Boxes, Canvas, SFXS, sfxTable, trTable } from "../../..";
import { Btn } from "../../../../../shared/components/buttons/btn";
import { Fld } from "../../../../../shared/components/inputs/field";
import { Seg } from "../../../../../shared/components/inputs/segmented";
import { Sel } from "../../../../../shared/components/inputs/select";
import { Tog } from "../../../../../shared/components/inputs/toggle";
import { LANGS } from "../../../../../shared/constants/language.constants";
import { Sec } from "../../../components/stage-section";
import { StaleNote } from "../../../components/stale-note";
import { ViewBar } from "../../../components/view-bar";
import { CharCard } from "./char-card";

/* ───────────── stage 4 · translate (page left, table right) ───────────── */
export function TranslateStage({ S }: { S: any }) {
  const { page, cfg, setCfg, proj, ch, pages } = S, c = cfg.translate, set = (p: any) => setCfg("translate", p), [sel, setSel] = useState(null), [busy, setBusy] = useState({}), [zoom, setZoom] = useState(100);
  const rows = [...page.bubbles].sort((a, b) => a.order - b.order).map((b) => ({ k: "b", id: b.id, n: b.order, src: b.src, tr: b.tr, si: b.si, st: b.trSt || "draft", tag: b.type, spk: b.spk })).concat(page.sfx.map((s: any) => ({ k: "s", id: s.id, n: "FX", src: s.txt ?? SFXS[page.lang as keyof typeof SFXS][s.si % 2], tr: s.tr || "", si: s.si, st: s.trSt || "draft", tag: s.kind })));
  const spk = (r: any) => (proj.characters || []).find((x: any) => x.id === r.spk);
  const upr = (r: any, p: any) => S.setPageById(page.id, (pg: any) => (r.k === "b" ? { ...pg, bubbles: pg.bubbles.map((b: any) => (b.id === r.id ? { ...b, ...p } : b)) } : { ...pg, sfx: pg.sfx.map((s: any) => (s.id === r.id ? { ...s, ...p } : s)) }), "04_translate/translation.json");
  const ai = (r: any, delay = 0) => { if (c.chars && spk(r) && !delay) S.toast(`Using ${spk(r).name}’s personality and speech style`); setBusy((b) => ({ ...b, [r.id]: 1 })); setTimeout(() => { upr(r, { tr: r.k === "b" ? trTable(proj.target)[r.si] : sfxTable(proj.target)[r.si % 2], trSt: "ai" }); setBusy((b) => ({ ...b, [r.id]: 0 })); }, 600 + delay); };
  const done = pages.reduce((a: any, p: any) => a + p.bubbles.filter((b: any) => b.tr).length, 0), total = pages.reduce((a: any, p: any) => a + p.bubbles.length, 0);
  const sel2 = rows.find((r) => r.id === sel);
  useEffect(() => { sel && document.getElementById("trow-" + sel)?.scrollIntoView({ block: "nearest" }); }, [sel]);
  return (
    <>
      <div className="flex min-h-0 min-w-0 flex-col bg-background">
        <ViewBar S={S} zoom={zoom} setZoom={setZoom} label={`${LANGS[proj.lang as keyof typeof LANGS].n} → ${LANGS[proj.target as keyof typeof LANGS].n} · ${done}/${total} lines`} />
        <div className="grid min-w-0 flex-1 place-items-start justify-center overflow-auto p-4 flex-1"><Canvas page={page} zoom={zoom} showText uidp="t">{() => <Boxes page={page} sel={sel} onSel={setSel} masks={false} />}</Canvas></div>
      </div>
      <aside className="min-w-0 overflow-auto border-l border-border bg-panel-background p-3.5">
        <StaleNote S={S} k="translate" />
        <div className="mb-3 rounded-xl border border-border bg-card-background p-3.5">
          <div className="flex items-center justify-between gap-2.5"><span className="text-[11.5px] font-semibold tracking-wide text-text-secondary">Translation progress</span><span className="inline-flex items-center rounded-full bg-primary/10 px-[9px] py-px text-xs text-primary">{c.mode === "manual" ? "Manual" : c.mode === "assist" ? "AI assist" : "AI draft"}</span></div>
          <div className="mb-1.5 mt-1 font-['Bricolage_Grotesque'] text-[28px] font-bold">{total ? Math.round((done / total) * 100) : 0}%</div>
          <div className="flex h-[5px] overflow-hidden rounded-[5px] bg-card-hover"><i className="block h-full bg-primary" style={{ width: (total ? (done / total) * 100 : 0) + "%" }} /></div>
          <span className="text-xs text-text-secondary">{done} of {total} lines · {pages.filter((p: any) => p.bubbles.every((b: any) => b.tr)).length}/{pages.length} pages complete</span>
        </div>
        <Sec icon="spark" title="AI assist" right={`${c.tone} · ${c.honorifics}`} open={false}>
          <Seg v={c.mode} set={(v) => set({ mode: v })} opts={[["manual", "Manual"], ["assist", "Assist"], ["full", "AI draft"]]} />
          <div className="h-2.5" />
          <Tog label="Send glossary" on={c.glossary} set={(v) => set({ glossary: v })} /><Tog label="Send character profiles" on={c.chars} set={(v) => set({ chars: v })} /><Tog label="Send previous page summary" on={c.prevPage} set={(v) => set({ prevPage: v })} />
          <div className="grid grid-cols-2 gap-3"><Fld label="Tone"><Sel v={c.tone} set={(v) => set({ tone: v })} opts={["Natural", "Casual", "Formal", "Literal"]} /></Fld><Fld label="Honorifics"><Sel v={c.honorifics} set={(v) => set({ honorifics: v })} opts={["Keep", "Localize", "Drop"]} /></Fld></div>
          <Btn icon="eye" className="w-full justify-center" onClick={() => S.app.setModal({ t: "prompt", pid: proj.id, lines: rows.filter((r) => r.k === "b").map((r) => ({ n: r.n, src: r.src, spk: r.spk })), cfg: c })}>Preview prompt for this page</Btn>
        </Sec>
        <div className="sbar mb-3 flex flex-wrap items-center gap-2">
          <Btn cls="sm ai" icon="spark" onClick={() => rows.forEach((r, i) => !r.tr && ai(r, i * 250))}>AI page</Btn>
          <Btn cls="sm" icon="layers" onClick={() => S.run("translate", `AI draft ${ch.folder}`, 3800, (ps: any) => ps.map((p: any) => ({ ...p, bubbles: p.bubbles.map((b: any) => ({ ...b, tr: b.tr || trTable(proj.target)[b.si], trSt: b.tr ? b.trSt : "ai" })) })))}>Whole chapter</Btn>
          <Btn cls="sm" icon="search" onClick={() => S.toast("Consistency check: 2 lines differ from glossary (mock)", "warn")}>Check</Btn>
        </div>
        {c.chars && sel2 && spk(sel2) && <CharCard c={spk(sel2)} />}
        {rows.length === 0 && <div className="grid place-items-center gap-2 px-5 py-[50px] text-center text-text-secondary">No text on this page.</div>}
        {rows.map((r) => (
          <div key={r.id} id={"trow-" + r.id} className={`mb-2 border p-[9px] ${sel === r.id ? "rounded-r-[10px] border-transparent bg-primary/10 shadow-[inset_3px_0_0_rgb(var(--primary))]" : "rounded-[10px] border-border bg-card-background"}`} onClick={() => setSel(r.id)}>
            <div className="mb-1.5 flex items-center gap-2.5">
              <span className="inline-flex items-center rounded-full bg-primary/10 px-[9px] py-px text-xs text-primary">{r.n}</span>{spk(r) && <span className="inline-flex items-center gap-[5px] rounded-full border border-border bg-card-hover px-[9px] py-px text-xs text-text-secondary"><i className="inline-block h-2 w-2 rounded-full" style={{ background: `hsl(${spk(r).color} 55% 48%)` }} />{spk(r).name}</span>}<span className="min-w-0 flex-1 font-['Noto_Sans_JP','Noto_Sans_KR','Noto_Sans_SC',sans-serif] text-[15px]">{r.src} <span className="text-[11.5px] text-text-secondary">{r.tag}</span></span>
              <Btn cls="sm ai" icon="spark" disabled={(busy as Record<string, any>)[r.id]} onClick={() => ai(r)}>{(busy as Record<string, any>)[r.id] ? "…" : "AI"}</Btn>
              <select className="rounded-lg border border-transparent bg-card-background !outline-none w-[82px] px-1 py-0.5 text-xs" value={r.st} onChange={(e) => upr(r, { trSt: e.target.value })} aria-label="Status">{[["draft", "Draft"], ["ai", "AI"], ["ok", "Good"], ["check", "Check"]].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></div>
            <textarea className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none min-h-[52px] resize-y" rows={2} value={r.tr} placeholder="Translation…" onFocus={() => setSel(r.id)} onChange={(e) => upr(r, { tr: e.target.value, trSt: "draft" })} aria-label={`Translation ${r.n}`} />
          </div>))}
        <Sec icon="book" title="Glossary" right={`${proj.glossary.length} terms`} open={false}>
          {proj.glossary.length === 0 && <span className="text-[12.5px] text-text-secondary">No terms yet. Add them in the project’s Glossary tab.</span>}
          {proj.glossary.map((g: any) => (<button key={g.id} className="mb-1.5 flex w-full items-center gap-2 rounded-lg border border-border bg-card-background px-2 py-[7px] text-left" onClick={() => sel2 && upr(sel2, { tr: (sel2.tr + " " + g.tgt).trim() })}><div className="flex-1"><b>{g.src}</b> → {g.tgt}<br /><span className="text-[11.5px] text-text-secondary">{g.type}{g.note ? " · " + g.note : ""}</span></div></button>))}
          {sel2 && proj.glossary.length > 0 && <p className="mb-0 mt-1.5 text-xs text-text-secondary">Click a term to insert it into the selected line.</p>}
        </Sec>
      </aside>
    </>
  );
}
