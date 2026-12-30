import type { KitsuApp, Project, Chapter } from "../../../shared/types/kitsu.types";
import type { StageState, StageKey } from "../../../shared/types/kitsu.types";
import { Tip } from "../../../shared/components/overlays/Tip";
import { useEffect, useRef, useState } from "react";
import { chProg, firstOpen } from "../../projects";
import { PageArt } from "..";
import { loadPages } from "../infrastructure/page.loader";
import { CleanStage, ExportStage, NormalizeStage, OcrStage, STAGES, StageActions, TranslateStage, TypesetStage, defaultCfg, stageOf, stagePct } from "..";
import { clamp } from "../../../shared/utils/math";
import { WIDE } from "../constants/workspace.constants";

export function Workspace({ app, proj, ch, stage, pi }: { app: KitsuApp; proj: Project; ch: Chapter; stage: any; pi: any }) {
  const pages = app.pages[ch.id], [fw, setFw] = useState(app.settings.filmW || 258), wsRef = useRef<HTMLDivElement>(null), dragging = useRef(false);
  const loading = useRef(new Set<string>()), [failed, setFailed] = useState<Record<string, string>>({});
  const listRef = useRef<HTMLDivElement>(null), [away, setAway] = useState<"up" | "down" | null>(null);
  const activeThumb = () => listRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
  const checkAway = () => {
    const box = listRef.current?.getBoundingClientRect(), el = activeThumb()?.getBoundingClientRect();
    setAway(!box || !el ? null : el.bottom <= box.top ? "up" : el.top >= box.bottom ? "down" : null);
  };
  useEffect(checkAway, [pi, pages, fw, ch.id]); // eslint-disable-line
  useEffect(() => {
    if (pages || loading.current.has(ch.id)) return;
    loading.current.add(ch.id);
    loadPages(ch, proj)
      .then((list) => app.setPages(ch.id, list))
      .catch((err) => {
        console.error("[Kitsu] load pages failed", ch.id, err);
        setFailed((f) => ({ ...f, [ch.id]: err instanceof Error ? err.message : String(err) }));
      })
      .finally(() => loading.current.delete(ch.id));
  }, [ch.id]); // eslint-disable-line
  useEffect(() => { // stages complete themselves when every page is done
    if (!pages?.length) return;
    ["ocr", "clean", "translate", "typeset"].forEach((k) => {
      const st = ch.stages[k as keyof typeof ch.stages]; if (st.s === "stale" || (k === "ocr" && !ch.ocrRun)) return;
      const p = stagePct(k as StageKey, ch, pages), t = p >= 100 ? { s: "done", p: 100 } : p > 0 || st.s !== "todo" ? { s: "wip", p } : null;
      if (t && (t.s !== st.s || t.p !== st.p)) app.patchStage(proj.id, ch.id, k as StageKey, t as Partial<StageState>);
    });
  }, [pages, ch]); // eslint-disable-line
  useEffect(() => {
    const h = (e: any) => { if (!e.altKey || !["ArrowLeft", "ArrowRight"].includes(e.key)) return; const i = STAGES.findIndex((s) => s.k === stage), t = i + (e.key === "ArrowRight" ? 1 : -1); if (t < 0 || t > firstOpen(ch) || t >= STAGES.length) return; e.preventDefault(); app.go({ view: "chapter", pid: proj.id, cid: ch.id, stage: STAGES[t].k, pi }); };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  });
  if (!pages?.length) return <div className="grid place-items-center gap-2 px-5 py-[50px] text-center text-text-secondary">{failed[ch.id] ? `Cannot load pages: ${failed[ch.id]}` : pages ? "No pages in this chapter." : "Loading pages…"}</div>;
  const cfg = ch.cfg || defaultCfg(proj), nav = (p: any) => app.go({ view: "chapter", pid: proj.id, cid: ch.id, stage, pi, ...p });
  const S = {
    app, proj, ch, pages, pi: Math.min(pi, pages.length - 1), page: pages[Math.min(pi, pages.length - 1)], cfg,
    setPi: (i: any) => nav({ pi: i }), goStage: (k: any) => nav({ stage: k, pi }),
    setPage: (fn: any, path: any) => { app.setPages(ch.id, (ps: any) => ps.map((p: any, i: any) => (i === S.pi ? fn(p) : p))); path && app.commit(`${proj.folder}/chapters/${ch.folder}/${path}`); },
    setPageById: (id: any, fn: any, path: any) => { app.setPages(ch.id, (ps: any) => ps.map((p: any) => (p.id === id ? fn(p) : p))); path && app.commit(`${proj.folder}/chapters/${ch.folder}/${path}`); },
    setCfg: (k: any, patch: any) => { app.patchChapter(proj.id, ch.id, (c: any) => ({ ...c, cfg: { ...(c.cfg || defaultCfg(proj)), [k]: { ...(c.cfg || defaultCfg(proj))[k], ...patch } } })); const st = stageOf(k); app.commit(`${proj.folder}/chapters/${ch.folder}/${st.dir}/${st.cfg}`); if (ch.stages[k as keyof typeof ch.stages].s === "done") app.patchStage(proj.id, ch.id, k, { s: "stale", p: 100 }); },
    patchStage: (k: any, p: any) => app.patchStage(proj.id, ch.id, k, p), run: (k: any, label: any, ms: any, after: any) => app.run(proj, ch, k, label, ms, after), toast: app.toast,
  };
  const lim = firstOpen(ch);
  const badge = (p: any) => (({ normalize: p.issues.length > 0, ocr: !p.reviewed, clean: p.clean === "none", translate: p.bubbles.some((b: any) => !b.tr), typeset: p.layers.length === 0 } as Record<string, any>)[stage]);
  const Cmp = ({ normalize: NormalizeStage, ocr: OcrStage, clean: CleanStage, translate: TranslateStage, typeset: TypesetStage, export: ExportStage } as Record<string, any>)[stage];
  const rzDown = (e: any) => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); };
  const rzMove = (e: any) => { if (dragging.current) setFw(clamp(e.clientX - wsRef.current!.getBoundingClientRect().left, 110, 560)); };
  const rzUp = () => { if (!dragging.current) return; dragging.current = false; app.setSettings((s: any) => ({ ...s, filmW: fw })); app.commit("~/.kitsu/settings.json"); };
  return (
    <div className="relative grid h-full min-h-0 grid-rows-[auto_1fr]" ref={wsRef} style={{ gridTemplateColumns: `${fw}px 1fr` }}>
      <div className="col-span-2 flex min-w-0 items-center gap-3 border-b border-border bg-panel-background px-3 py-1.5">
        <div className="flex gap-0.5 rounded-[9px] bg-card-hover p-[3px]" role="tablist" aria-label="Pipeline steps (Alt+←/→)">{STAGES.map((s, i) => { const lock = i > lim, sst = ch.stages[s.k].s, pct = stagePct(s.k, ch, pages); return (
          <Tip key={s.k} text={lock ? `Finish ${STAGES[lim].n} first` : `${s.n} — ${s.d}`} side="bottom"><button key={s.k} role="tab" aria-selected={s.k === stage} className={`relative flex items-center gap-1.5 whitespace-nowrap rounded-md border-0 px-[11px] pb-[5px] pt-[3px] text-[12.5px] ${s.k === stage ? "bg-[color-mix(in_srgb,var(--c)_16%,transparent)] font-bold text-text-primary shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--c)_40%,transparent)]" : "bg-transparent text-text-secondary hover:text-text-primary"} ${lock ? "cursor-not-allowed opacity-40" : ""}`} style={{ "--c": s.c } as React.CSSProperties}
            onClick={() => (lock ? app.toast(`Finish ${STAGES[lim].n} before moving on`, "warn") : nav({ stage: s.k, pi }))}><i className={`h-[9px] w-[9px] flex-none rounded-full border-2 border-[color:var(--c)] ${s.k === stage || sst === "done" ? "bg-[var(--c)]" : ""}`} /><span className={s.k === stage ? "" : "max-[1100px]:hidden"}>{i + 1}. {s.n}</span><small className={`text-[11px] ${s.k === stage ? "font-semibold text-[color:var(--c)]" : "font-medium text-text-secondary"}`}>{sst === "stale" ? "stale" : pct + "%"}</small><em className="absolute bottom-px left-[11px] right-[11px] h-0.5 rounded-sm bg-border"><b className="block h-full rounded-sm bg-[var(--c)]" style={{ width: pct + "%" }} /></em></button></Tip>); })}</div>
        <div className="flex-1" />
        <div className="sbar flex items-center gap-2"><StageActions S={S} stage={stage} /></div>
        <Tip text="Overall chapter progress" side="bottom"><div className="ml-1.5 flex items-center gap-2"><span className="text-[12.5px] text-text-secondary">Chapter</span><div className="flex h-[5px] w-[110px] overflow-hidden rounded-[5px] bg-card-hover"><i className="block h-full bg-primary" style={{ width: chProg(ch) + "%" }} /></div><b className="text-[12.5px]">{chProg(ch)}%</b></div></Tip>
      </div>
      <div className="relative col-start-1 row-start-2 min-h-0 border-r border-border bg-panel-background">
      <div ref={listRef} onScroll={checkAway} className="flex h-full flex-col gap-3 overflow-y-auto p-3" aria-label="Pages">
        {pages.map((p: any, i: any) => (<button key={p.id} className={`relative aspect-[100/141] w-full flex-none overflow-hidden rounded-md border-2 bg-transparent p-0 shadow [&_svg]:h-full ${i === S.pi ? "border-primary" : "border-transparent"}`} onClick={() => nav({ pi: i })} aria-label={`Page ${p.no}`} aria-current={i === S.pi ? "page" : undefined}><PageArt page={p} showText={false} uidp="f" />{badge(p) && <u className="absolute right-[5px] top-[5px] h-2.5 w-2.5 rounded-full bg-warn" />}<em className="absolute bottom-1 left-[5px] rounded bg-black/65 px-1 text-xs font-semibold not-italic text-white">{p.no}</em></button>))}
      </div>
      {away && (
        <button type="button" className={`absolute left-1/2 z-[4] -translate-x-1/2 whitespace-nowrap rounded-full border-0 bg-primary px-3 py-1 text-xs font-semibold text-white shadow-lg ${away === "up" ? "top-2" : "bottom-2"}`} onClick={() => activeThumb()?.scrollIntoView({ block: "nearest", behavior: "smooth" })}>
          {away === "up" ? "↑" : "↓"} Page {S.pi + 1}
        </button>
      )}
      </div>
      <div className={`absolute bottom-0 z-[5] w-[7px] cursor-col-resize touch-none hover:bg-primary hover:opacity-35 ${dragging.current ? "bg-primary opacity-35" : ""}`} style={{ left: fw - 3, top: 44 }} role="separator" aria-orientation="vertical" aria-label="Resize page list" onPointerDown={rzDown} onPointerMove={rzMove} onPointerUp={rzUp} />
      <div className="col-start-2 row-start-2 grid min-h-0 min-w-0 grid-cols-[1fr_var(--rw,340px)] max-[1100px]:grid-cols-[1fr_minmax(300px,var(--rw,300px))]" style={{ "--rw": WIDE.includes(stage) ? "minmax(440px,45%)" : "340px" } as React.CSSProperties}><Cmp S={S} key={stage} /></div>
    </div>
  );
}
