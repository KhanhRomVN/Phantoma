import { Tip } from "../../../../../shared/components/overlays/tip";
import { useState } from "react";
import { Canvas } from "../../..";
import { Btn } from "../../../../../shared/components/buttons/btn";
import { Icon } from "../../../../../shared/components/icons/icon";
import { Rng } from "../../../../../shared/components/inputs/range-slider";
import { uid } from "../../../../../shared/utils/ids";
import { Gate } from "../../../components/gate";
import { Foot } from "../../../components/stage-footer";
import { Sec } from "../../../components/stage-section";
import { Tiles } from "../../../components/stage-tiles";
import { StaleNote } from "../../../components/stale-note";
import { ViewBar } from "../../../components/view-bar";

/* ───────────── stage 4 · clean ───────────── */
export function CleanStage({ S }: { S: any }) {
  const { page, setPage, cfg, setCfg, pages, ch } = S, c = cfg.clean, set = (p: any) => setCfg("clean", p);
  const [tool, setTool] = useState("brush"), [r, setR] = useState(3), [orig, setOrig] = useState(false), [zoom, setZoom] = useState(100);
  const cleaned = page.clean !== "none" && !orig;
  const stroke = (s: any) => {
    if (s.mode === "erase") { setPage((pg: any) => ({ ...pg, strokes: pg.strokes.filter((k: any) => !k.pts.some((p: any) => s.pts.some((q: any) => Math.hypot(p[0] - q[0], p[1] - q[1]) < s.r + 1.5))) }), "03_clean/masks/" + page.id + ".json"); return; }
    setPage((pg: any) => ({ ...pg, strokes: [...pg.strokes, s], clean: pg.clean !== "none" && s.mode !== "mask" ? "refined" : pg.clean, versions: pg.clean === "cleaned" && s.mode !== "mask" ? [...pg.versions, `v${pg.versions.length + 1} · refine (${s.mode})`] : pg.versions }), "03_clean/masks/" + page.id + ".json");
  };
  const cleanPage = () => { setPage((pg: any) => ({ ...pg, clean: "cleaned", strokes: pg.strokes.map((k: any) => ({ ...k, applied: k.mode === "mask" ? true : k.applied })), sfx: pg.sfx.map((s: any) => ({ ...s, cleaned: true })), versions: [...pg.versions, `v${pg.versions.length + 1} · AI inpaint · ${c.model}`] }), "03_clean/clean.json"); S.toast("Page cleaned — check the result with ‘Hold to see original’"); };
  const nClean = pages.filter((p: any) => p.clean !== "none").length;
  return (
    <Gate>
      <div className="flex min-h-0 min-w-0 flex-col bg-background">
        <ViewBar S={S} zoom={zoom} setZoom={setZoom} label={page.clean === "none" ? `${page.sfx.length} hard masks waiting` : page.clean}>
          <Btn cls={orig ? "sm on" : "sm"} onPointerDown={() => setOrig(true)} onPointerUp={() => setOrig(false)} onPointerLeave={() => setOrig(false)}><Icon n="eye" s={14} /> Hold to see original</Btn>
        </ViewBar>
        <div className="flex min-h-0 flex-1">
          <div className="flex w-[52px] flex-none flex-col items-center gap-1.5 border-r border-border bg-panel-background p-2">{[["brush", "brush", "Mask brush"], ["rect", "square", "Rect mask"], ["erase", "eraser", "Erase mask"], ["clone", "stamp", "Clone stamp"], ["heal", "drop", "Healing brush"]].map(([k, i, t]) => <Tip key={k} text={t} side="right"><button key={k} aria-label={t} className={`grid h-9 w-9 place-items-center rounded-lg border ${tool === k ? "border-primary bg-primary text-white" : "border-border bg-card-background text-text-secondary"}`} onClick={() => setTool(k)}><Icon n={i} /></button></Tip>)}</div>
          <div className="grid min-w-0 flex-1 place-items-start justify-center overflow-auto p-4"><Canvas page={page} zoom={zoom} tool={tool} r={r} showText={!cleaned} showSfx={!cleaned} onStroke={stroke} onRect={(rc) => setPage((pg: any) => ({ ...pg, sfx: [...pg.sfx, { id: uid("s"), ...rc, si: 0, kind: "on-art", cleaned: false }] }), "03_clean/masks/" + page.id + ".json")} uidp="c">
            {() => !cleaned && <g>
              {page.bubbles.map((b: any) => <rect key={b.id} x={b.x + 1} y={b.y + 1} width={b.w - 2} height={b.h - 2} rx="3" fill="#6366f1" fillOpacity=".2" />)}
              {page.sfx.map((s: any) => <rect key={s.id} x={s.x - 1} y={s.y - 1} width={s.w + 2} height={s.h + 2} fill="#ff6b6b" fillOpacity=".2" stroke="#ff8c8c" strokeWidth=".4" strokeDasharray="1.500 1" />)}
            </g>}
          </Canvas></div>
        </div>
      </div>
      <aside className="min-w-0 overflow-auto border-l border-border bg-panel-background p-3.5">
        <StaleNote S={S} k="clean" />
        <Tiles items={[[`${nClean}/${pages.length}`, "pages cleaned", "rgb(var(--success))"], [page.bubbles.length, "easy masks"], [page.sfx.filter((s: any) => !s.cleaned).length, "hard masks", "rgb(var(--error))"]]} />
        <Sec icon="brush" title="Tool" right={`${tool} · ${r}px`}>
          <div className="mb-3 grid grid-cols-5 gap-1.5">{[["brush", "brush", "Mask"], ["rect", "square", "Rect"], ["erase", "eraser", "Erase"], ["clone", "stamp", "Clone"], ["heal", "drop", "Heal"]].map(([k, i, t]) => <button key={k} className={`flex flex-col items-center gap-[3px] rounded-[9px] border px-1 py-2 text-[11.5px] ${tool === k ? "border-primary bg-primary text-white" : "border-border bg-background text-text-secondary hover:border-primary"}`} onClick={() => setTool(k)}><Icon n={i} s={16} />{t}</button>)}</div>
          <Rng label="Brush size" v={r} set={setR} min={1} max={9} step={0.5} />
          <p className="m-0 text-xs text-text-secondary">Paint over text OCR could not mask. Clone and Heal are for touching up after the AI pass.</p>
        </Sec>
        <Sec icon="spark" title="AI inpaint" right={c.model}>
          {[["LaMa (fast)", "Quick, great on flat bubbles"], ["Stable Diffusion inpaint", "Best on textured art, slower"], ["Manga-tuned (local)", "Runs offline on your GPU"]].map(([m, d]) => <button key={m} className={`mb-1.5 flex w-full flex-col gap-px border px-2.5 py-2 text-left ${c.model === m ? "rounded-r-[9px] border-transparent bg-primary/10 shadow-[inset_3px_0_0_rgb(var(--primary))] [&>b]:text-primary" : "rounded-[9px] border-border bg-background hover:border-primary"}`} onClick={() => set({ model: m })}><b>{m}</b><small className="text-[11.5px] text-text-secondary">{d}</small></button>)}
          <Rng label="Strength" v={c.strength} set={(v) => set({ strength: v })} /><Rng label="Feather" v={c.feather} set={(v) => set({ feather: v })} max={8} />
        </Sec>
        <Sec icon="undo" title="Version history" right={`${page.versions.length} saved`} open={page.versions.length > 0}>
          {page.versions.length === 0 ? <span className="text-[12.5px] text-text-secondary">Every AI pass and refinement is kept in 03_clean/versions/.</span> : (
            <div className="relative pl-4 before:absolute before:bottom-1.5 before:left-1 before:top-1.5 before:w-0.5 before:bg-border">{[...page.versions].reverse().map((v, i) => <div key={v} className={`relative py-[5px] before:absolute before:-left-4 before:top-[11px] before:h-2.5 before:w-2.5 before:rounded-full before:border-2 ${i === 0 ? "before:border-primary before:bg-primary" : "before:border-text-secondary before:bg-card-background"}`}><div className="flex items-center justify-between gap-2.5"><span>{v}</span>{i === 0 ? <span className="inline-flex items-center rounded-full border border-success/45 bg-card-hover px-[9px] py-px text-xs text-success">current</span> : <Btn cls="sm ghost" icon="undo" onClick={() => S.toast("Reverted to " + v.split(" ")[0])}>Revert</Btn>}</div></div>)}</div>)}
        </Sec>
        <Foot>
          <Btn cls="ai" icon="spark" className="flex-1 justify-center" onClick={cleanPage}>Clean this page</Btn>
          <Btn icon="layers" onClick={() => S.run("clean", `AI clean ${ch.folder}`, 4200, (ps: any) => ps.map((p: any) => ({ ...p, clean: p.clean === "none" ? "cleaned" : p.clean, sfx: p.sfx.map((s: any) => ({ ...s, cleaned: true })), versions: p.versions.length ? p.versions : ["v1 · AI inpaint"] })))}>All pages</Btn>
        </Foot>
      </aside>
    </Gate>
  );
}
