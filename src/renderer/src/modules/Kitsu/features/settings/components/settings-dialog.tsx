import type { KitsuApp } from "../../../shared/types/kitsu.types";
import { useState } from 'react';
import { Btn } from '../../../shared/components/buttons/btn';
import { Modal } from '../../../shared/components/dialogs/modal';
import { Icon } from '../../../shared/components/icons/icon';
import { Fld } from '../../../shared/components/inputs/field';
import { Sel } from '../../../shared/components/inputs/select';
import { Tog } from '../../../shared/components/inputs/toggle';

export function SettingsDialog({ app, onClose }: { app: KitsuApp; onClose: () => void }) {
  const [s, setS] = useState(app.settings),
    set = (p: any) => setS((x: any) => ({ ...x, ...p }));
  return (
    <Modal
      lg
      title="Settings"
      onClose={onClose}
      foot={
        <>
          <Btn cls="ghost" onClick={onClose}>
            Cancel
          </Btn>
          <Btn
            cls="pri"
            onClick={() => {
              app.setSettings(s);
              app.commit('~/.kitsu/settings.json');
              app.toast('Saved settings.json');
              onClose();
            }}
          >
            Save
          </Btn>
        </>
      }
    >
      <div className="grid grid-cols-2 items-start gap-3">
        <div>
          <p className="m-0 mb-2 text-[11.5px] font-semibold tracking-wide text-text-secondary">Library</p>
          <Fld label="Library root">
            <input className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none" value={s.root} onChange={(e) => set({ root: e.target.value })} />
          </Fld>
          <Fld label="Font folder">
            <input
              className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none"
              value={s.fonts}
              onChange={(e) => set({ fonts: e.target.value })}
            />
          </Fld>
          <Fld label="Keep intermediate images">
            <Sel
              v={s.keep}
              set={(v) => set({ keep: v })}
              opts={[
                ['all', 'Keep every stage'],
                ['two', 'Keep last 2 versions'],
                ['final', 'Final outputs only'],
              ]}
            />
          </Fld>
          <Tog
            label="Mark later stages stale when an earlier one re-runs"
            on={s.stale}
            set={(v) => set({ stale: v })}
          />
          <Tog
            label="Confirm before overwriting AI-cleaned pages"
            on={s.confirm}
            set={(v) => set({ confirm: v })}
          />
        </div>
        <div>
          <p className="m-0 mb-2 text-[11.5px] font-semibold tracking-wide text-text-secondary">AI & OCR</p>
          <Fld label="Translation model">
            <Sel
              v={s.llm}
              set={(v) => set({ llm: v })}
              opts={['Claude (API)', 'OpenAI (API)', 'Local LLM (Ollama)']}
            />
          </Fld>
          <Fld label="API key">
            <input
              className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none"
              type="password"
              value={s.key}
              onChange={(e) => set({ key: e.target.value })}
            />
          </Fld>
          <Fld label="Inpaint backend">
            <Sel
              v={s.inpaint}
              set={(v) => set({ inpaint: v })}
              opts={['Local GPU (LaMa)', 'Remote server', 'CPU (slow)']}
            />
          </Fld>
          <Fld label="Python / OCR runtime path">
            <input className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none" value={s.py} onChange={(e) => set({ py: e.target.value })} />
          </Fld>
          <div className="flex gap-2.5 rounded-[9px] border border-border bg-card-hover px-3 py-2.5 text-[13px]">
            <Icon n="file" />
            Settings are written to a JSON file in your user folder — never to browser storage.
          </div>
        </div>
      </div>
    </Modal>
  );
}
