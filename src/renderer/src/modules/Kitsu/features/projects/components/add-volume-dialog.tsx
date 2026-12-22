import type { KitsuApp, Project } from "../../../shared/types/kitsu.types";
import { useState } from 'react';
import { Btn } from '../../../shared/components/buttons/btn';
import { Modal } from '../../../shared/components/dialogs/modal';
import { Fld } from '../../../shared/components/inputs/field';
import { uid } from '../../../shared/utils/ids';

export function AddVolumeDialog({ app, proj, onClose }: { app: KitsuApp; proj: Project; onClose: () => void }) {
  const [t, setT] = useState(''),
    no = Math.max(0, ...proj.volumes.map((v: any) => v.no)) + 1;
  return (
    <Modal
      title={`Add volume ${no}`}
      onClose={onClose}
      foot={
        <>
          <Btn cls="ghost" onClick={onClose}>
            Cancel
          </Btn>
          <Btn
            cls="pri"
            onClick={() => {
              app.patchProject(proj.id, (p: any) => ({
                ...p,
                volumes: [...p.volumes, { id: uid('v'), no, title: t }],
              }));
              app.commit(`${proj.folder}/volumes.json`);
              onClose();
            }}
          >
            Add volume
          </Btn>
        </>
      }
    >
      <Fld label="Volume title (optional)">
        <input className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none" autoFocus value={t} onChange={(e) => setT(e.target.value)} />
      </Fld>
      <p className="m-0 text-text-secondary">
        Volumes group chapters and covers. Chapter folders stay flat, so moving a chapter between
        volumes never moves files.
      </p>
    </Modal>
  );
}
