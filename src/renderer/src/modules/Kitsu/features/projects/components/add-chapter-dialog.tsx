import type { KitsuApp, Project } from "../../../shared/types/kitsu.types";
import { useState } from "react";
import { stagesFor } from "../../workspace";
import { Btn } from "../../../shared/components/buttons/btn";
import { Modal } from "../../../shared/components/dialogs/modal";
import { Icon } from "../../../shared/components/icons/icon";
import { Fld } from "../../../shared/components/inputs/field";
import { Seg } from "../../../shared/components/inputs/segmented";
import { Sel } from "../../../shared/components/inputs/select";
import { MOCK_RAW_FOLDERS } from "../../../shared/infrastructure/filesystem/mock/mock-filesystem.data";
import { pad } from "../../../shared/utils/format";
import { uid } from "../../../shared/utils/ids";

const pick = (on: boolean) =>
  `flex items-center gap-[9px] border px-2.5 py-2 text-left ${on ? "rounded-r-lg border-transparent bg-primary/10 shadow-[inset_3px_0_0_rgb(var(--primary))]" : "rounded-lg border-border bg-card-background"}`;

export function AddChapterDialog({ app, proj, onClose, prefill }: { app: KitsuApp; proj: Project; onClose: () => void; prefill: any }) {
  const guess = prefill ? parseInt((prefill.name.match(/\d+/) || [0])[0], 10) : 0;
  const [no, setNo] = useState(guess && !proj.chapters.some((c: any) => c.no === guess) ? guess : Math.max(0, ...proj.chapters.map((c: any) => c.no)) + 1), [title, setTitle] = useState(""), [vol, setVol] = useState(proj.volumes[proj.volumes.length - 1]?.no || 1), [raw, setRaw] = useState(prefill?.raw || ""), [how, setHow] = useState((proj.rawPolicy || {}).mode || "copy");
  const create = () => {
    const files = prefill && raw === prefill.raw ? prefill.files : raw ? 14 : 0;
    const c = { id: uid("c"), no, title, vol, folder: `ch_${pad(no)}`, pages: files, seed: Math.floor(Math.random() * 900), stages: stagesFor(0, no, null), cfg: null, rawSource: raw ? { path: raw, files, size: prefill?.size || `${Math.round(files * 2)} MB`, mode: how, at: "Just now" } : undefined };
    app.patchProject(proj.id, (p: any) => ({ ...p, chapters: [...p.chapters, c].sort((a, b) => a.no - b.no), inbox: (p.inbox || []).map((i: any) => (prefill && i.id === prefill.itemId ? { ...i, status: "imported" } : i)) }));
    app.commit(`${proj.folder}/chapters/${c.folder}/chapter.json`, `${proj.folder}/chapters/${c.folder}/00_raw/`, `${proj.folder}/sources.json`); app.toast(`Chapter ${no} created${raw ? " and raw stored" : ""}`); onClose();
  };
  const list = [...(prefill ? [prefill.raw] : []), ...MOCK_RAW_FOLDERS.filter((r) => r !== prefill?.raw)];
  return (
    <Modal title="Add chapter" onClose={onClose} foot={<><Btn cls="ghost" onClick={onClose}>Cancel</Btn><Btn cls="pri" onClick={create} disabled={proj.chapters.some((c: any) => c.no === no)}>Create chapter</Btn></>}>
      <div className="grid grid-cols-2 gap-3"><Fld label="Chapter number"><input className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none" type="number" value={no} onChange={(e) => setNo(+e.target.value)} /></Fld><Fld label="Volume"><Sel v={String(vol)} set={(v) => setVol(+v)} opts={proj.volumes.map((v: any) => [String(v.no), `Vol. ${v.no}`])} /></Fld></div>
      {proj.chapters.some((c: any) => c.no === no) && <div className="mb-2.5 flex gap-2.5 rounded-r-[9px] border-l-[3px] border-error bg-error/10 px-3 py-2.5 text-[13px]"><Icon n="alert" s={15} />Chapter {no} already exists.</div>}
      <Fld label="Title (optional)"><input className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none" value={title} onChange={(e) => setTitle(e.target.value)} /></Fld>
      <p className="m-0 mb-2 text-[11.5px] font-semibold tracking-wide text-text-secondary">Raw images</p>
      <div className="mb-2.5 flex max-h-[210px] flex-col gap-1 overflow-auto"><button className={pick(raw === "")} onClick={() => setRaw("")}>Empty — add raws later</button>{list.map((r) => <button key={r} className={pick(raw === r)} onClick={() => setRaw(r)}><Icon n="folder" />{r}</button>)}</div>
      {raw && <Fld label="Bring files into 00_raw by"><Seg v={how} set={setHow} opts={[["copy", "Copy", "keep originals"], ["move", "Move"], ["link", "Link"]]} /></Fld>}
    </Modal>
  );
}
