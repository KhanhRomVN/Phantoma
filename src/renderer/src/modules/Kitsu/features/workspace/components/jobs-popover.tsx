import type { KitsuApp } from "../../../shared/types/kitsu.types";
import { stageOf } from "..";
import { Btn } from "../../../shared/components/buttons/btn";
import { Icon } from "../../../shared/components/icons/icon";

export function JobsPop({ app }: { app: KitsuApp }) {
  const J = app.jobs;
  return (
    <div className="absolute right-3 top-12 z-40 max-h-[70vh] w-[380px] overflow-auto rounded-xl border border-border bg-card-background p-3.5 shadow-[0_12px_32px_rgba(0,0,0,.35)]" role="dialog" aria-label="Jobs">
      <div className="mb-2.5 flex items-center justify-between gap-2.5"><b className="font-['Bricolage_Grotesque'] text-base">Jobs</b><Btn cls="sm ghost" onClick={() => app.setPop(false)}>Close</Btn></div>
      {J.length === 0 && <div className="grid place-items-center gap-2 p-6 text-center text-text-secondary">Nothing running. OCR, AI clean and export jobs appear here.</div>}
      {J.map((j: any) => (<div key={j.id} className="mb-1.5 flex flex-col items-stretch gap-2 rounded-lg border border-border bg-card-background px-2 py-[7px]">
        <div className="flex items-center justify-between gap-2.5"><span className="min-w-0 flex-1">{j.label}</span><span className={`inline-flex items-center rounded-full border px-[9px] py-px text-xs ${j.state === "done" ? "border-success/45 bg-card-hover text-success" : j.state === "cancelled" ? "border-warn/45 bg-card-hover text-warn" : "border-transparent bg-primary/10 text-primary"}`}>{j.state === "running" ? Math.round(j.pct) + "%" : j.state}</span>
          {j.state === "running" && <Btn cls="sm ghost bad" onClick={() => app.cancelJob(j)} aria-label="Cancel job"><Icon n="x" s={14} /></Btn>}</div>
        <div className="mt-1.5 flex h-[5px] overflow-hidden rounded-[5px] bg-card-hover"><i className="block h-full" style={{ width: j.pct + "%", background: stageOf(j.stage).c }} /></div></div>))}
    </div>
  );
}
