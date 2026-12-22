import { useState } from "react";
import { STAGES, defaultCfg } from "../../workspace";
import { Icon } from "../../../shared/components/icons/icon";
import { fsAdapter } from "../../../shared/infrastructure/filesystem/filesystem.service";
import { pad } from "../../../shared/utils/format";

export function FilesTab({ proj }: { app?: any; proj: any }) {
  const [cid, setCid] = useState(proj.chapters[0]?.id), [selPath, setSelPath] = useState("project.json");
  const ch = proj.chapters.find((c: any) => c.id === cid), cfg = ch ? ch.cfg || defaultCfg(proj) : null;
  const root = [["project.json", { id: proj.id, name: proj.name, authors: proj.authors, links: proj.links, description: proj.desc, tags: proj.tags, language: proj.lang, targetLanguage: proj.target, readingDirection: proj.dir, status: proj.status, primaryCover: proj.covers.find((c: any) => c.primary)?.file || null }], ["volumes.json", proj.volumes], ["glossary.json", proj.glossary], ["characters.json", proj.characters || []], ["sources.json", { sources: proj.sources || [], inbox: proj.inbox || [], policy: proj.rawPolicy }], ["prompts.json", proj.prompts || {}], ["covers/", proj.covers.map((c: any) => ({ file: c.file, volume: c.vol, primary: c.primary }))]];
  const chf = ch ? [[`chapters/${ch.folder}/chapter.json`, { id: ch.id, number: ch.no, title: ch.title, volume: ch.vol, pages: ch.pages, stages: ch.stages }], [`chapters/${ch.folder}/00_raw/`, { files: Array.from({ length: Math.min(4, ch.pages) }, (_, i) => `${pad(i + 1)}.jpg`).concat("…") }], ...STAGES.map((s) => [`chapters/${ch.folder}/${s.dir}/${s.cfg}`, { stage: s.k, status: ch.stages[s.k], settings: cfg[s.k] || {} }])] : [];
  const all = [...root, ...chf], cur = all.find(([p]) => p === selPath) || all[0];
  const Row = ([p]: any[]) => (<button key={p} className={`flex w-full items-center gap-1.5 rounded-[5px] border-0 px-1.5 py-px text-left ${selPath === p ? "bg-primary/10 text-primary" : "bg-transparent text-text-secondary hover:text-text-primary"}`} onClick={() => setSelPath(p)} style={{ paddingLeft: 6 + (p.split("/").length - 1) * 12 }}><Icon n={p.endsWith("/") ? "folder" : "file"} s={13} />{p.split("/").filter(Boolean).pop()}{p.endsWith("/") ? "/" : ""}</button>);
  return (
    <div className="grid grid-cols-[300px_1fr] gap-[18px]">
      <div className="rounded-xl border border-border bg-card-background p-2.5">
        <div className="font-mono text-[12.5px] leading-[1.6]"><div className="px-1.5 pb-1 text-text-primary">{proj.folder}/</div>{root.map(Row)}
          <div className="px-1.5 pb-1 pt-2"><select className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none" value={cid} onChange={(e) => setCid(e.target.value)} aria-label="Chapter">{proj.chapters.map((c: any) => <option key={c.id} value={c.id}>chapters/{c.folder}</option>)}</select></div>{chf.map(Row)}</div>
      </div>
      <div>
        <p className="m-0 mb-2 text-[11.5px] font-semibold tracking-wide text-text-secondary">{cur[0]}</p><div className="max-h-[520px] overflow-auto whitespace-pre rounded-[9px] border border-border bg-background p-3 font-mono text-xs">{JSON.stringify(cur[1], null, 2)}</div>
        <p className="mx-0 mb-2 text-[11.5px] font-semibold tracking-wide text-text-secondary mt-[18px]">Recent writes (this is what the real app would flush to disk)</p>
        <div className="rounded-xl border border-border bg-card-background max-h-[190px] overflow-auto p-2">{fsAdapter.log.length === 0 && <span className="block p-1.5 text-text-secondary">Nothing written yet. Edit something.</span>}
          {fsAdapter.log.slice(0, 12).map((w, i) => <div key={i} className="flex items-center gap-2.5 px-1.5 py-[3px] text-[12.5px]"><span className="text-text-secondary">{w.t}</span><code className="flex-1">{w.path}</code></div>)}</div>
      </div>
    </div>
  );
}
