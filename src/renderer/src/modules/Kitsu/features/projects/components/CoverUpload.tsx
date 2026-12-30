import { useEffect, useState } from 'react';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@renderer/components/ui/Modal';
import { ipcService } from '@renderer/services/ipc.service';
import { kitsuApi, type ApiCover } from '@renderer/modules/Kitsu/kitsu.api';
import type { Cover, KitsuApp, Project } from '../../../shared/types/kitsu.types';
import { Btn } from '../../../shared/components/buttons/Btn';
import { Fld } from '../../../shared/components/inputs/Field';
import { baseName } from '../../../shared/utils/paths';

export const toCovers = (list: ApiCover[], hue: number): Cover[] =>
  list.map((c) => ({
    id: `cv_${c.volume}`,
    vol: c.volume,
    file: c.file,
    hue,
    src: c.dataUrl,
    primary: c.primary,
  }));

export async function reloadCovers(app: KitsuApp, proj: Project) {
  const covers = toCovers(await kitsuApi.covers.list(proj.id), proj.hue);
  app.patchProject(proj.id, (p) => ({ ...p, covers }));
}

const field =
  'h-[34px] w-full rounded-lg border border-transparent bg-card-background px-2.5 !outline-none focus:border-primary';

function CoverDialog({
  app,
  proj,
  path,
  onClose,
}: {
  app: KitsuApp;
  proj: Project;
  path: string;
  onClose: () => void;
}) {
  const [number, setNumber] = useState('');
  const [title, setTitle] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const valid = /^\d+(\.\d+)?$/.test(number.trim());
  const volume = Number(number);
  const existing = valid ? proj.volumes.find((v) => v.no === volume) : undefined;
  const volTitle = title ?? existing?.title ?? '';
  const [preview, setPreview] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    ipcService.fs
      .readImage(path)
      .then(setPreview)
      .catch((error) => {
        console.warn('[CoverUpload] preview unavailable', path, error);
        setPreview(null);
      });
  }, [path]);

  const save = async () => {
    setBusy(true);
    try {
      await kitsuApi.covers.import(proj.id, { path, volume });
      let id = existing?.id;
      if (!id) id = (await kitsuApi.volumes.create(proj.id, { number: volume })).id;
      if (volTitle !== (existing?.title ?? '')) {
        await kitsuApi.volumes.update(proj.id, id, { title: volTitle });
      }
      const volumeId = id;
      app.patchProject(proj.id, (p) => ({
        ...p,
        volumes: [
          ...p.volumes.filter((v) => v.no !== volume),
          { id: volumeId, no: volume, title: volTitle },
        ].sort((a, b) => a.no - b.no),
      }));
      await reloadCovers(app, proj);
      app.toast(`Cover saved for volume ${volume}`);
      onClose();
    } catch (error) {
      console.error('[CoverUpload] save cover failed', proj.id, error);
      app.toast(`Cannot save cover: ${(error as Error).message}`, 'bad');
      setBusy(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose}>
      <ModalHeader title="Add cover" description={baseName(path)} onClose={onClose} />
      <ModalBody>
        <div className="mx-auto mb-3 flex aspect-[300/430] w-44 items-center justify-center overflow-hidden rounded-lg bg-card-background text-center text-xs text-text-secondary">
          {preview ? (
            <img src={preview} alt="Cover preview" className="h-full w-full object-cover" />
          ) : preview === null ? (
            'No preview (png, jpg or webp up to 5MB)'
          ) : (
            'Loading preview…'
          )}
        </div>
        <Fld label="Volume number">
          <input
            autoFocus
            className={field}
            inputMode="decimal"
            placeholder="e.g. 1 or 1.5"
            value={number}
            onChange={(e) => setNumber(e.target.value.replace(',', '.'))}
          />
        </Fld>
        <Fld label="Volume title (optional)">
          <input className={field} value={volTitle} onChange={(e) => setTitle(e.target.value)} />
        </Fld>
      </ModalBody>
      <ModalFooter>
        <Btn cls="soft" onClick={onClose}>
          Cancel
        </Btn>
        <Btn cls="on" onClick={save} disabled={!valid || busy}>
          {busy ? 'Saving…' : 'Save cover'}
        </Btn>
      </ModalFooter>
    </Modal>
  );
}

export function useCoverUpload(app: KitsuApp, proj: Project) {
  const [path, setPath] = useState<string | null>(null);
  const pick = async () => {
    const result = await ipcService.dialog.selectPaths({
      kind: 'file',
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
    });
    if (result?.paths?.[0]) setPath(result.paths[0]);
  };
  const dialog = path && (
    <CoverDialog app={app} proj={proj} path={path} onClose={() => setPath(null)} />
  );
  return { pick, dialog };
}