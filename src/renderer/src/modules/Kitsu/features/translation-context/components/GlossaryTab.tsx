import type { KitsuApp, Project } from "../../../shared/types/kitsu.types";
import { Btn } from "../../../shared/components/buttons/Btn";
import { Icon } from "../../../shared/components/icons/Icon";
import { uid } from "../../../shared/utils/ids";
import { TabHeader } from "../../../shared/components/layout/TabHeader";

export function GlossaryTab({ app, proj }: { app: KitsuApp; proj: Project }) {
  const save = (fn: any) => { app.patchProject(proj.id, (p: any) => ({ ...p, glossary: fn(p.glossary) })); app.commit(`${proj.folder}/glossary.json`); };
  const up = (id: any, patch: any) => save((g: any) => g.map((x: any) => (x.id === id ? { ...x, ...patch } : x)));
  return (
    <div>
      <TabHeader title="Glossary" desc="Terms, names and honorifics are sent to the AI translator." hint="Translations are checked for consistency across chapters."><Btn cls="soft" icon="plus" onClick={() => save((g: any) => [...g, { id: uid("g"), src: "", tgt: "", type: "term", note: "" }])}>Add term</Btn></TabHeader>
      {proj.glossary.length === 0 ? <div className="grid place-items-center gap-2 rounded-xl border border-border bg-card-background px-5 py-[50px] text-center text-text-secondary">No glossary yet. Add character names first — they cause the most inconsistencies.</div> : (
        <div className="rounded-xl border border-border bg-card-background p-1.5">{proj.glossary.map((g: any) => (
          <div key={g.id} className="flex items-center gap-2.5 p-1.5"><input className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none" placeholder="Source" value={g.src} onChange={(e) => up(g.id, { src: e.target.value })} /><input className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none" placeholder="Translation" value={g.tgt} onChange={(e) => up(g.id, { tgt: e.target.value })} />
            <select className="rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none w-[130px]" value={g.type} onChange={(e) => up(g.id, { type: e.target.value })}>{["term", "character", "place", "honorific", "skill"].map((t) => <option key={t}>{t}</option>)}</select>
            <input className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none" placeholder="Note" value={g.note} onChange={(e) => up(g.id, { note: e.target.value })} /><Btn cls="sm ghost bad" aria-label="Delete term" onClick={() => save((x: any) => x.filter((y: any) => y.id !== g.id))}><Icon n="trash" /></Btn></div>))}</div>)}
    </div>
  );
}
