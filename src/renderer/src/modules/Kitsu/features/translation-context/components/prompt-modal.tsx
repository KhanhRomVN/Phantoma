import type { KitsuApp } from "../../../shared/types/kitsu.types";
import { Btn } from "../../../shared/components/buttons/btn";
import { Modal } from "../../../shared/components/dialogs/modal";
import { renderPrompt } from "../utils/render-prompt.util";

export function PromptModal({ app, m, onClose }: { app: KitsuApp; m: any; onClose: () => void }) {
  const proj = app.db.find((p: any) => p.id === m.pid)!, out = renderPrompt(proj, m.cfg || {}, m.lines || [], ""), full = out.map((b) => b.text).join("\n\n");
  return (<Modal lg title="Prompt preview" onClose={onClose} foot={<><span className="mr-auto text-text-secondary">≈ {Math.ceil(full.length / 4)} tokens · temperature {proj.prompts?.temp ?? 0.4}</span><Btn onClick={onClose}>Close</Btn></>}>
    {out.map((b) => <div key={b.id} className="mb-3 whitespace-pre-wrap border-l-[3px] border-primary py-0.5 pl-3 font-mono text-[12.5px] leading-[1.55]"><h5 className="m-0 mb-[3px] font-sans text-[11px] font-semibold uppercase tracking-wider text-primary">{b.title}</h5>{b.text}</div>)}</Modal>);
}
