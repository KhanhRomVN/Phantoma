import { useState } from "react";
import { PageArt } from "../../..";
import { Btn } from "../../../../../shared/components/buttons/Btn";
import { Fld } from "../../../../../shared/components/inputs/Field";
import { Rng } from "../../../../../shared/components/inputs/RangeSlider";
import { Seg } from "../../../../../shared/components/inputs/Segmented";
import { Sel } from "../../../../../shared/components/inputs/Select";
import { Tog } from "../../../../../shared/components/inputs/Toggle";
import { Foot } from "../../../components/StageFooter";
import { Sec } from "../../../components/StageSection";
import { Tiles } from "../../../components/StageTiles";
import { StaleNote } from "../../../components/StaleNote";
import { ViewBar } from "../../../components/ViewBar";
import { PRESETS } from "../../../constants/stage-options.constants";

/* ───────────── stage 1 · normalize ───────────── */
export function NormalizeStage({ S }: { S: any }) {
  const { page, cfg, setCfg, pages, ch, proj } = S, c = cfg.normalize, [zoom, setZoom] = useState(90);
  const set = (p: any) => setCfg("normalize", p);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const onDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const { movementX, movementY } = e;
    setPan((o) => ({ x: o.x + movementX, y: o.y + movementY }));
  };
  const f = `grayscale(${c.grayscale ? 1 : 0}) contrast(${(1 + c.black / 120 + (255 - c.white) / 140).toFixed(2)}) brightness(${(1.04 - (c.gamma - 1) * 0.15).toFixed(2)})`;
  const before = "contrast(.78) brightness(.96) sepia(.2)";
  const [w0, h0] = page.src;
  const [w1, h1] = c.mode === "height" ? [Math.round((c.height * w0) / h0), c.height] : [c.width, Math.round((c.width * h0) / w0)];
  const spread = page.issues.includes("spread");
  const cnt = (k: any) => pages.filter((p: any) => p.issues.includes(k)).length;
  return (
    <>
      <div className="flex min-h-0 min-w-0 flex-col bg-background">
        <ViewBar S={S} zoom={zoom} setZoom={setZoom} label={`Source: ${ch.folder}/00_raw · ${pages.length} files`} />
        {/* ASSUMED: divider is a fixed 50/50 boundary */}
        <div className="grid min-h-0 flex-1 grid-cols-2 divide-x-2 divide-border">
          {[["Before", before, `${w0} × ${h0}px`], ["After", f, spread && c.split ? `2 pages · ${w1 / 2 | 0} × ${h1}px each` : `${w1} × ${h1}px`]].map(([t, fl, d]) => (
            <div key={t} className="relative flex min-h-0 min-w-0 cursor-grab touch-none select-none items-center justify-center overflow-hidden bg-[repeating-linear-gradient(45deg,currentColor_0_1px,transparent_1px_8px)] text-text-secondary/10 active:cursor-grabbing"
              onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={onDrag}
              onWheel={(e) => { const step = e.deltaY < 0 ? 10 : -10; setZoom((z) => Math.min(220, Math.max(50, z + step))); }}
              onDoubleClick={() => { setPan({ x: 0, y: 0 }); setZoom(90); }}>
              <div className="pointer-events-none aspect-[100/141] flex-none bg-white leading-[0] shadow-[0_8px_30px_rgba(0,0,0,.25)] [&_svg]:h-full" style={{ width: `calc((100vh - 230px) * 0.7092 * ${zoom / 100})`, transform: `translate(${pan.x}px, ${pan.y}px)` }}><PageArt page={page} filter={fl} uidp={t} /></div>
              <div className="absolute bottom-2 left-2 flex items-center gap-2.5 rounded-md bg-panel-background px-2.5 py-1 text-text-primary"><b>{t}</b><span className="text-text-secondary">{d}</span></div></div>
          ))}
        </div>
      </div>
      <aside className="min-w-0 overflow-auto border-l border-border bg-panel-background p-3.5">
        <StaleNote S={S} k="normalize" />
        <Tiles items={[[cnt("spread"), "spreads", "rgb(var(--warn))"], [cnt("low contrast"), "low contrast"], [cnt("border noise"), "noisy borders"]]} />
        <Sec icon="layers" title="Preset" right={PRESETS.find((p) => p.id === c.preset)?.n.split(" · ")[0]}>
          {PRESETS.map((p) => <button key={p.id} className={`mb-1.5 flex w-full flex-col gap-px border px-2.5 py-2 text-left ${c.preset === p.id ? "rounded-r-[9px] border-transparent bg-primary/10 shadow-[inset_3px_0_0_rgb(var(--primary))] [&>b]:text-primary" : "rounded-[9px] border-border bg-background hover:border-primary"}`} onClick={() => set({ preset: p.id, ...p.cfg })}><b>{p.n.split(" · ")[0]}</b><small className="text-[11.5px] text-text-secondary">{p.n.split(" · ")[1]}</small></button>)}
        </Sec>
        <Sec icon="scan" title="Output size" right={`${w1} × ${h1}px`}>
          <Seg v={c.mode} set={(v) => set({ mode: v })} opts={[["height", "By height"], ["width", "By width"]]} />
          <div className="mt-2.5 flex items-center gap-2.5"><input className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none" type="number" value={c.mode === "height" ? c.height : c.width} onChange={(e) => set(c.mode === "height" ? { height: +e.target.value } : { width: +e.target.value })} aria-label="Target pixels" /><span className="text-text-secondary">px</span></div>
          <p className="mb-0 mt-2 text-xs text-text-secondary">This page: {w0} × {h0} → {w1} × {h1}</p>
        </Sec>
        <Sec icon="eye" title="Levels" right={`${c.black} · ${c.gamma} · ${c.white}`}>
          <div className="relative mb-3 mt-1 h-[30px] rounded-[7px] border border-border bg-gradient-to-r from-black to-white">{[c.black, c.white].map((v, i) => <i key={i} className="absolute -bottom-1 -top-1 -ml-px w-[3px] rounded-sm bg-primary" style={{ left: (v / 255) * 100 + "%" }} />)}</div>
          <Rng label="Black pt" v={c.black} set={(v) => set({ black: v })} max={60} /><Rng label="Gamma" v={c.gamma} set={(v) => set({ gamma: v })} min={0.6} max={2} step={0.05} /><Rng label="White pt" v={c.white} set={(v) => set({ white: v })} min={200} max={255} />
          <Tog label="Grayscale" on={c.grayscale} set={(v) => set({ grayscale: v })} />
        </Sec>
        <Sec icon="wand" title="Pages & quality" open={false} right={c.upscale === "none" ? "No upscale" : c.upscale}>
          <Tog label="Trim page borders" on={c.trim} set={(v) => set({ trim: v })} />
          <Tog label={`Split spreads (${proj.dir === "rtl" ? "right page first" : "left page first"})`} on={c.split} set={(v) => set({ split: v })} />
          <Fld label="Upscale / denoise"><Sel v={c.upscale} set={(v) => set({ upscale: v })} opts={["none", "waifu2x-cunet", "realesrgan-anime"]} /></Fld>
          <Fld label="Output format"><Seg v={c.format} set={(v) => set({ format: v })} opts={["png", "jpg", "webp"].map((k) => [k, k.toUpperCase()])} /></Fld>
        </Sec>
        <Foot><Btn cls="pri" icon="play" className="flex-1 justify-center" onClick={() => S.run("normalize", `Normalize ${ch.folder}`, 3000)}>Run on all {pages.length} pages</Btn></Foot>
      </aside>
    </>
  );
}
