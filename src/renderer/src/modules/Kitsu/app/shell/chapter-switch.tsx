import { Tip } from "../../shared/components/overlays/tip";
import type { KitsuApp, Project, StageKey } from '../../shared/types/kitsu.types';
import { useState } from "react";
import { chProg, firstOpen } from "../../features/projects";
import { STAGES } from "../../features/workspace";
import { Icon } from "../../shared/components/icons/icon";

export function ChapterSwitch({ app, proj, cur, stage, close }: { app: KitsuApp; proj: Project; cur: string; stage?: StageKey; close: () => void }) {
  const [q, setQ] = useState("");
  const base = `${proj.root}/${proj.folder}/chapters`;
  return (<>
    <input className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none mb-1.5" placeholder="Search chapters" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search chapters" />
    {proj.chapters.filter((c) => (`ch ${c.no} ${c.title}`).toLowerCase().includes(q.toLowerCase())).map((c) => { const ok = STAGES.findIndex((s) => s.k === stage) <= firstOpen(c); return (
      <div key={c.id} className="flex items-center gap-0.5">
        <button className={`flex w-full min-w-0 items-center gap-2.5 rounded-lg border-0 px-[9px] py-[7px] text-left hover:bg-primary/10 ${c.id === cur ? "bg-primary/10 text-primary" : "bg-transparent text-text-primary"}`} onClick={() => { close(); app.go({ view: "chapter", pid: proj.id, cid: c.id, stage: ok ? stage : STAGES[firstOpen(c)].k, pi: 0 }); }}><span className="rounded-md bg-card-hover px-1.5 text-[11px] font-semibold text-text-secondary">Vol. {c.vol}</span>
          <div className="min-w-0 flex-1"><b className="block truncate font-semibold">Chapter {c.no}{c.title ? ` · ${c.title}` : ""}</b><small className="text-[11.5px] text-text-secondary">{c.pages} pages · {STAGES[firstOpen(c)].n}</small></div><span className="text-xs text-text-secondary">{chProg(c)}%</span></button>
        <Tip text="Open chapter folder" side="bottom"><button className="rounded-lg border-0 bg-transparent p-1 text-text-secondary hover:bg-primary/10 hover:text-primary" aria-label={`Open folder of chapter ${c.no}`} onClick={() => app.openFolder(`${base}/${c.folder}`)}><Icon n="folder" s={15} /></button></Tip>
      </div>); })}
    <div className="mt-1.5 border-t border-border pt-1.5"><button className="flex w-full items-center gap-2.5 rounded-lg border-0 bg-transparent px-[9px] py-[7px] text-left text-text-primary hover:bg-primary/10" onClick={() => app.openFolder(base)}><Icon n="folder" s={15} />Open chapters folder</button></div>
  </>);
}
