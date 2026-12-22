import { Btn } from "../../../../../shared/components/buttons/btn";
import { Icon } from "../../../../../shared/components/icons/icon";
import { Fld } from "../../../../../shared/components/inputs/field";
import { Rng } from "../../../../../shared/components/inputs/range-slider";
import { Seg } from "../../../../../shared/components/inputs/segmented";
import { Tog } from "../../../../../shared/components/inputs/toggle";
import { pad } from "../../../../../shared/utils/format";
import { Foot } from "../../../components/stage-footer";
import { Sec } from "../../../components/stage-section";
import { Tiles } from "../../../components/stage-tiles";
import { StaleNote } from "../../../components/stale-note";
import { EXPORTS } from "../../../constants/stage-options.constants";

/* ───────────── stage 7 · export ───────────── */
export function ExportStage({ S }: { S: any }) {
  const { cfg, setCfg, proj, ch, pages } = S, c = cfg.export, set = (p: any) => setCfg("export", p);
  const tog = (k: any) => set({ formats: c.formats.includes(k) ? c.formats.filter((x: any) => x !== k) : [...c.formats, k] });
  const name = (i: any, f: any) => c.naming.replace("{series}", proj.name).replace("{ch}", pad(ch.no, 2)).replace("{vol}", pad(ch.vol, 2)).replace("{nnn}", pad(i + 1)) + "." + f;
  const f1 = c.formats.find((f: any) => ["png", "jpg", "webp"].includes(f)) || "png";
  return (
    <>
      <div className="flex min-h-0 min-w-0 flex-col bg-background"><div className="flex-1 overflow-auto p-4"><div className="w-full max-w-[780px]">
        <h2 className="mb-1">Export {ch.folder}</h2><p className="mt-0 text-text-secondary">Choose any mix. Each format is written to <code>{ch.folder}/{c.folder}/{"<format>"}/</code>.</p>
        <StaleNote S={S} k="export" />
        <div className="mb-[22px] grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-[18px]">
          {EXPORTS.map(([k, n, d]) => (<button key={k} className={`rounded-xl border p-3.5 text-left ${c.formats.includes(k) ? "border-dashed border-primary bg-primary/10" : "border-border bg-card-background"}`} onClick={() => tog(k)}>
            <div className="flex items-center justify-between gap-2.5"><b className="text-base">{n}</b>{c.formats.includes(k) && <Icon n="check" s={15} />}</div><span className="text-[12.5px] text-text-secondary">{d}</span></button>))}
        </div>
        <p className="m-0 mb-2 text-[11.5px] font-semibold tracking-wide text-text-secondary">File name preview</p>
        <div className="max-h-[120px] overflow-auto whitespace-pre rounded-[9px] border border-border bg-background p-3 font-mono text-xs text-text-primary">{[0, 1, 2].map((i) => name(i, f1)).join("\n")}{"\n…\n"}{name(pages.length - 1, f1)}</div>
      </div></div></div>
      <aside className="min-w-0 overflow-auto border-l border-border bg-panel-background p-3.5">
        <Tiles items={[[c.formats.length, "formats", "rgb(var(--primary))"], [pages.length, "pages"], [`${Math.round(pages.length * 1.7 * Math.max(1, c.formats.length))} MB`, "estimated"]]} />
        <Sec icon="file" title="File names" right={name(0, f1)}>
          <input className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none" value={c.naming} onChange={(e) => set({ naming: e.target.value })} aria-label="Name template" />
          <div className="mb-1 mt-2 text-xs text-text-secondary">Insert token</div>
          {["{series}", "{vol}", "{ch}", "{nnn}"].map((t) => <button key={t} className="mb-1 mr-1 inline-block rounded-md border border-border bg-card-hover px-[7px] py-px font-mono text-xs hover:border-primary hover:text-primary" onClick={() => set({ naming: c.naming + " " + t })}>{t}</button>)}
        </Sec>
        <Sec icon="image" title="Image options" right={`${c.dpi} dpi`}>
          {c.formats.includes("jpg") && <Rng label="JPG quality" v={c.jpgQ} set={(v) => set({ jpgQ: v })} min={60} max={100} />}
          <div className="grid grid-cols-2 gap-3"><Fld label="Max width (0 = keep)"><input className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none" type="number" value={c.maxW} onChange={(e) => set({ maxW: +e.target.value })} /></Fld><Fld label="DPI tag"><Seg v={String(c.dpi)} set={(v) => set({ dpi: +v })} opts={["72", "150", "300"].map((k) => [k, k])} /></Fld></div>
          <Tog label="Append credits page" on={c.credits} set={(v) => set({ credits: v })} />
        </Sec>
        <Sec icon="folder" title="Destination" right={`${ch.folder}/${c.folder}`}><input className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none" value={c.folder} onChange={(e) => set({ folder: e.target.value })} aria-label="Output folder" /></Sec>
        <Foot><Btn cls="pri" icon="download" disabled={!c.formats.length} className="flex-1 justify-center" onClick={() => S.run("export", `Export ${ch.folder} (${c.formats.join(", ")})`, 3200)}>Export {c.formats.length} format{c.formats.length === 1 ? "" : "s"}</Btn></Foot>
      </aside>
    </>
  );
}
