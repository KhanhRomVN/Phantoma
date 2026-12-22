import { Tip } from "../../../../../shared/components/overlays/tip";
import { useEffect, useState } from "react";
import { Boxes, Canvas, SFXS, SRC, sortBubbles } from "../../..";
import { Btn } from "../../../../../shared/components/buttons/btn";
import { Icon } from "../../../../../shared/components/icons/icon";
import { Fld } from "../../../../../shared/components/inputs/field";
import { Rng } from "../../../../../shared/components/inputs/range-slider";
import { Seg } from "../../../../../shared/components/inputs/segmented";
import { Sel } from "../../../../../shared/components/inputs/select";
import { Tog } from "../../../../../shared/components/inputs/toggle";
import { DIRS, LANGS } from "../../../../../shared/constants/language.constants";
import { uid } from "../../../../../shared/utils/ids";
import { Foot } from "../../../components/stage-footer";
import { Sec } from "../../../components/stage-section";
import { Tiles } from "../../../components/stage-tiles";
import { StaleNote } from "../../../components/stale-note";
import { ViewBar } from "../../../components/view-bar";
import { OCR_ENGINES } from "../../../constants/stage-options.constants";

const OCR_ROW = "mb-1.5 grid grid-cols-[28px_88px_1fr_44px_62px] items-start gap-2 border p-2";
const CHIP = "inline-flex items-center justify-center rounded-full border bg-card-hover px-[9px] py-px text-xs";
const ICON_BTN = "rounded-lg border-0 bg-transparent p-0.5 hover:bg-primary/10";

/* ───────────── stage 2 · OCR & Review (one view: read → fix immediately) ───────────── */
export function OcrStage({ S }: { S: any }) {
  const { page, setPage, pages, pi, setPi, cfg, setCfg, proj, ch } = S, c = cfg.ocr, set = (p: any) => setCfg("ocr", p), ran = !!ch.ocrRun;
  const [tool, setTool] = useState("select"), [sel, setSel] = useState<string | null>(null), [zoom, setZoom] = useState(100), [flt, setFlt] = useState("all");
  const P = "02_ocr/review.json", ordered = [...page.bubbles].sort((a, b) => a.order - b.order);
  useEffect(() => { sel && document.getElementById("orow-" + sel)?.scrollIntoView({ block: "nearest" }); }, [sel]);
  const upB = (id: any, p: any) => setPage((pg: any) => ({ ...pg, bubbles: pg.bubbles.map((b: any) => (b.id === id ? { ...b, ...p } : b)) }), P);
  const upS = (id: any, p: any) => setPage((pg: any) => ({ ...pg, sfx: pg.sfx.map((s: any) => (s.id === id ? { ...s, ...p } : s)) }), P);
  const swap = (i: any, d: any) => { const a = ordered[i], b = ordered[i + d]; if (!b) return; setPage((pg: any) => ({ ...pg, bubbles: pg.bubbles.map((x: any) => (x.id === a.id ? { ...x, order: b.order } : x.id === b.id ? { ...x, order: a.order } : x)) }), P); };
  const autoSort = () => { setPage((pg: any) => ({ ...pg, bubbles: sortBubbles(pg.bubbles.map((b: any) => ({ ...b, flag: b.flag === "order" ? "" : b.flag })), proj.dir) }), P); S.toast(`Reading order set: ${DIRS[proj.dir as keyof typeof DIRS].split(" (")[0]}`); };
  const renum = () => { setPage((pg: any) => ({ ...pg, bubbles: [...pg.bubbles].sort((a, b) => a.order - b.order).map((b, i) => ({ ...b, order: i + 1 })) }), P); S.toast("Renumbered 1…" + ordered.length); };
  const addRegion = (r: any) => { const id = uid("b"); setPage((pg: any) => ({ ...pg, bubbles: [...pg.bubbles, { id, order: pg.bubbles.length + 1, type: "speech", ...r, si: 0, src: "…scanning", tr: "", conf: 0, flag: "manual", panel: 0 }] }), P); setSel(id); setTool("select");
    setTimeout(() => { const si = Math.floor(Math.random() * 7); S.setPageById(page.id, (pg: any) => ({ ...pg, bubbles: pg.bubbles.map((b: any) => (b.id === id ? { ...b, si, src: SRC[proj.lang as keyof typeof SRC][si], conf: 0.91, flag: "" } : b)) })); }, 900); };
  const rescan = () => { const st = page.strokes[page.strokes.length - 1]; if (!st) return; setPage((pg: any) => ({ ...pg, strokes: [], sfx: [...pg.sfx, { id: uid("s"), x: Math.min(...st.pts.map((p: any) => p[0])), y: Math.min(...st.pts.map((p: any) => p[1])), w: 22, h: 11, si: 0, kind: "on-art", cleaned: false }] }), P); S.toast("Masked area scanned and added as a hard mask"); };
  const approve = () => {
    setPage((pg: any) => ({ ...pg, reviewed: true, bubbles: pg.bubbles.map((b: any) => ({ ...b, flag: "" })) }), P);
    const n = pages.filter((p: any, i: any) => p.reviewed || i === pi).length; S.patchStage("ocr", { s: n === pages.length ? "done" : "wip", p: Math.round((n / pages.length) * 100) });
    if (pi < pages.length - 1) setPi(pi + 1);
  };
  const nextFlag = () => { const i = pages.findIndex((p: any, k: any) => k > pi && p.bubbles.some((b: any) => b.flag)); i >= 0 ? setPi(i) : S.toast("No more flagged pages after this one", "warn"); };
  const fl = pages.filter((p: any) => p.bubbles.some((b: any) => b.flag)).length;
  const rows = flt === "flag" ? ordered.filter((b) => b.flag) : flt === "low" ? ordered.filter((b) => b.conf < c.minConf + 0.12) : ordered, nRev = pages.filter((p: any) => p.reviewed).length;
  const T = [["select", "hand", "Select"], ["rect", "square", "Add text region"], ["brush", "brush", "Mask text OCR missed"]];
  return (
    <>
      <div className="flex min-h-0 min-w-0 flex-col bg-background">
        <ViewBar S={S} zoom={zoom} setZoom={setZoom} label={!ran ? "OCR not run" : page.reviewed ? "Reviewed" : `${page.bubbles.filter((b: any) => b.flag).length} to check`}>
          {ran && <>{T.map(([k, i, t]) => <Tip key={k} text={t} side="top"><Btn key={k} aria-label={t} cls={tool === k ? "sm on" : "sm"} onClick={() => setTool(k)}><Icon n={i} s={14} /></Btn></Tip>)}
            <Btn cls="sm" icon="alert" onClick={nextFlag}>Next flagged ({fl})</Btn></>}
        </ViewBar>
        <div className="grid min-w-0 flex-1 place-items-start justify-center overflow-auto p-4 flex-1">
          {ran ? <Canvas page={page} zoom={zoom} tool={tool} r={2.4} onRect={addRegion} onStroke={(s) => setPage((pg: any) => ({ ...pg, strokes: [...pg.strokes, s] }))} uidp="o">{() => <Boxes page={page} sel={sel} onSel={setSel} />}</Canvas>
            : <div className="grid place-items-center gap-2 px-5 py-[50px] text-center text-text-secondary"><Icon n="scan" s={34} /><h3 className="m-0">Run OCR once for the whole chapter</h3><span>Then fix every mistake in the table on the right — the page and the table stay in sync.</span></div>}
        </div>
      </div>
      <aside className="min-w-0 overflow-auto border-l border-border bg-panel-background p-3.5">
        <StaleNote S={S} k="ocr" />
        {ran && <Tiles items={[[`${nRev}/${pages.length}`, "pages approved", "rgb(var(--success))"], [fl, "flagged pages", fl ? "rgb(var(--warn))" : undefined], [ordered.length + page.sfx.length, "regions here"]]} />}
        <Sec icon="gear" title="OCR engine" right={c.engine} open={!ran}>
          <Fld label={`Engine · ${LANGS[proj.lang as keyof typeof LANGS].n}`}><Sel v={c.engine} set={(v) => set({ engine: v })} opts={OCR_ENGINES[proj.lang as keyof typeof OCR_ENGINES]} /></Fld>
          <Fld label="Text detector"><Sel v={c.detector} set={(v) => set({ detector: v })} opts={["comic-text-detector", "CRAFT", "Heuristic (bubbles only)"]} /></Fld>
          <Tog label="Detect SFX" on={c.sfx} set={(v) => set({ sfx: v })} /><Tog label="Detect text on artwork" on={c.onArt} set={(v) => set({ onArt: v })} /><Tog label="Auto-mask hard text for Clean" on={c.autoMask} set={(v) => set({ autoMask: v })} />
          <Rng label="Min conf." v={c.minConf} set={(v) => set({ minConf: v })} min={0.3} max={0.95} step={0.05} />
          <Btn cls="pri" icon="play" className="w-full justify-center" onClick={() => S.run("ocr", `OCR ${ch.folder} (${c.engine})`, 3600, (ps: any) => ps.map((p: any) => ({ ...p, reviewed: false })))}>{ran ? "Re-run OCR (resets approvals)" : "Run OCR"}</Btn>
        </Sec>
        {ran && (<>
          <div className="sbar mb-2.5 flex items-center gap-2"><Seg v={flt} set={setFlt} opts={[["all", "All"], ["flag", "Flagged"], ["low", "Low conf."]]} /><div className="flex-1" />
            <Btn cls="sm" icon="wand" onClick={autoSort}>Sort</Btn><Btn cls="sm" icon="list" onClick={renum}>Renumber</Btn>{page.strokes.length > 0 && <Btn cls="sm pri" icon="scan" onClick={rescan}>Scan mask</Btn>}</div>
          <div className="grid grid-cols-[28px_88px_1fr_44px_62px] gap-2 px-2 py-0.5 text-[11.5px] font-semibold text-text-secondary"><span>#</span><span>Type</span><span>Raw text — edit directly</span><span>Conf</span><span /></div>
          {rows.length === 0 && page.sfx.length === 0 && <div className="grid place-items-center gap-2 p-5 text-center text-text-secondary">{flt !== "all" ? "Nothing matches this filter." : "No text found. Use the region tool on the page if you see some."}</div>}
          {rows.map((b) => { const i = ordered.indexOf(b); return (
            <div key={b.id} id={"orow-" + b.id} className={`${OCR_ROW} ${sel === b.id ? "rounded-r-[9px] border-transparent bg-primary/10 shadow-[inset_3px_0_0_rgb(var(--primary))]" : "rounded-[9px] border-border bg-card-background"}`} onClick={() => setSel(b.id)}>
              <span className={`grid h-6 w-6 place-items-center rounded-full font-bold ${b.flag ? "bg-warn text-white" : "bg-card-hover"}`}>{b.order}</span>
              <select className="w-full rounded-lg border border-transparent bg-card-background !outline-none px-1 py-[3px] text-[12.5px]" value={b.type} onChange={(e) => upB(b.id, { type: e.target.value })} aria-label="Type">{["speech", "thought", "narration"].map((t) => <option key={t}>{t}</option>)}</select>
              <div><textarea className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none min-h-[40px] resize-y font-['Noto_Sans_JP','Noto_Sans_KR','Noto_Sans_SC',sans-serif] text-[15px]" rows={2} value={b.src} onFocus={() => setSel(b.id)} onChange={(e) => upB(b.id, { src: e.target.value, flag: b.flag === "low-conf" ? "" : b.flag })} aria-label={`Raw text ${b.order}`} /><div className="mt-1 flex flex-wrap items-center gap-1.5">
                {(proj.characters || []).length > 0 && <select className="rounded-lg border border-transparent bg-card-background !outline-none w-auto max-w-[170px] px-1 py-0.5 text-xs" value={b.spk || ""} onChange={(e) => upB(b.id, { spk: e.target.value })} aria-label="Speaker"><option value="">Speaker: unknown</option>{proj.characters.map((x: any) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
                {b.flag && <span className={`${CHIP} border-warn/45 text-warn`}>{b.flag}</span>}</div></div>
              <span className={`${CHIP} ${b.conf < 0.72 ? "border-warn/45 text-warn" : "border-border text-text-secondary"}`}>{b.conf ? Math.round(b.conf * 100) : "–"}</span>
              <div className="flex items-center"><button className={`${ICON_BTN} text-text-secondary`} onClick={(e) => { e.stopPropagation(); swap(i, -1); }} aria-label="Move up"><Icon n="up" s={13} /></button><button className={`${ICON_BTN} text-text-secondary`} onClick={(e) => { e.stopPropagation(); swap(i, 1); }} aria-label="Move down"><Icon n="down" s={13} /></button>
                <button className={`${ICON_BTN} text-error`} onClick={(e) => { e.stopPropagation(); setPage((pg: any) => ({ ...pg, bubbles: pg.bubbles.filter((x: any) => x.id !== b.id) }), P); }} aria-label="Delete"><Icon n="trash" s={13} /></button></div>
            </div>); })}
          {page.sfx.map((s: any) => (
            <div key={s.id} className={`${OCR_ROW} rounded-[9px] border-border bg-card-background`}><span className={`${CHIP} border-error/45 text-error`}>FX</span><span className={`${CHIP} border-border text-text-secondary`}>{s.kind}</span>
              <input className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none" value={s.txt ?? SFXS[page.lang as keyof typeof SFXS][s.si % 2]} onChange={(e) => upS(s.id, { txt: e.target.value })} aria-label="SFX text" /><span /><button className={`${ICON_BTN} text-error`} onClick={() => setPage((pg: any) => ({ ...pg, sfx: pg.sfx.filter((x: any) => x.id !== s.id) }), P)} aria-label="Delete SFX"><Icon n="trash" s={13} /></button></div>))}
          <Foot><Btn cls="pri" icon="check" className="flex-1 justify-center" onClick={approve}>Approve page{pi < pages.length - 1 ? " & next" : ""}</Btn></Foot>
        </>)}
      </aside>
    </>
  );
}
