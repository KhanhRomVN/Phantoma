import { useEffect, useRef, useState } from 'react';
import { Modal, ModalBody } from '@renderer/components/ui/Modal';
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownTrigger,
} from '@renderer/components/ui/Dropdown';
import type { Chapter, KitsuApp, Project } from '../../../shared/types/kitsu.types';
import { stagesFor } from '../../workspace';
import { Btn } from '../../../shared/components/buttons/Btn';
import { Icon } from '../../../shared/components/icons/Icon';
import { Fld } from '../../../shared/components/inputs/Field';
import { RawImageGrid, fileName, type RawImage } from './RawImageGrid';
import { ChapterDialogDock, ChapterDialogHead } from './ChapterDialogChrome';
import { ImageProcessPanel } from './ImageProcessPanel';
import { pad } from '../../../shared/utils/format';
import { uid } from '../../../shared/utils/ids';
import { kitsuApi } from '../../../kitsu.api';

type Props = {
  app: KitsuApp;
  proj: Project;
  onClose: () => void;
  prefill: any;
  vol?: number;
};

const field =
  'h-[34px] w-full rounded-lg border border-transparent bg-card-background px-2.5 !outline-none focus:border-primary';
const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export function AddChapterModal({ app, proj, onClose, prefill, vol: initialVol }: Props) {
  const guess = prefill ? parseInt((prefill.name.match(/\d+/) || [0])[0], 10) : 0;
  const [no, setNo] = useState(
    guess && !proj.chapters.some((c) => c.no === guess)
      ? guess
      : Math.max(0, ...proj.chapters.map((c) => c.no)) + 1,
  );
  const [title, setTitle] = useState('');
  const [vol, setVol] = useState(initialVol ?? (proj.volumes[proj.volumes.length - 1]?.no || 1));
  const [images, setImages] = useState<RawImage[]>([]);
  const [preview, setPreview] = useState(false);
  const [over, setOver] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [broken, setBroken] = useState<string[]>([]);
  const unreadable = images.some((i) => broken.includes(i.id));
  const input = useRef<HTMLInputElement>(null);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const exists = proj.chapters.some((c) => c.no === no);
  const totalSize = images.reduce((a, i) => a + i.size, 0);

  const addFiles = (list: FileList | null) => {
    const added = [...(list || [])]
      .map((f) => {
        const url = URL.createObjectURL(f);
        urls.current.push(url);
        const dot = f.name.lastIndexOf('.');
        return {
          id: uid('raw'),
          name: dot > 0 ? f.name.slice(0, dot) : f.name,
          ext: dot > 0 ? f.name.slice(dot + 1).toLowerCase() : 'png',
          size: f.size,
          url,
        };
      });
    if (!added.length) return app.toast('No files selected', 'warn');
    setImages((old) =>
      [...old, ...added].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })),
    );
    setPreview(true);
  };

  const names = images.map((i) => fileName(i).toLowerCase());
  const badNames = images.some((i) => !i.name.trim()) || new Set(names).size !== names.length;

  const create = async () => {
    setSaving(true);
    let createdId = '';
    try {
      const created = await kitsuApi.chapters.create(proj.id, {
        number: no,
        title,
        volumeId: proj.volumes.find((v) => v.no === vol)?.id ?? '',
      });
      createdId = created.id;
      for (const image of images) {
        const blob = await (await fetch(image.url)).blob();
        await kitsuApi.chapters.uploadRaw(proj.id, created.id, fileName(image), blob);
      }
      if (images.length) await kitsuApi.chapters.importPages(proj.id, created.id);
      const chapter: Chapter = {
        id: created.id,
        no,
        title,
        vol,
        folder: created.folder,
        pages: images.length,
        seed: no,
        stages: stagesFor(0, no, null),
        cfg: null,
        note: '',
        rawSource: images.length
          ? {
              path: `chapters/${created.folder}/00_raw`,
              files: images.length,
              size: megabytes(totalSize),
              mode: 'copy',
              at: 'Just now',
            }
          : undefined,
      };
      app.patchProject(proj.id, (p) => ({
        ...p,
        chapters: [...p.chapters, chapter].sort((a, b) => a.no - b.no),
        inbox: (p.inbox || []).map((i) =>
          prefill && i.id === prefill.itemId ? { ...i, status: 'imported' } : i,
        ),
      }));
      app.toast(`Chapter ${no} created`);
      onClose();
    } catch (error) {
      console.error('[AddChapter] create failed', proj.id, no, error);
      if (createdId) {
        await kitsuApi.chapters
          .remove(proj.id, createdId)
          .catch((e) => console.warn('[AddChapter] rollback failed', createdId, e));
      }
      app.toast(`Cannot create chapter: ${(error as Error).message}`, 'bad');
      setSaving(false);
    }
  };

  const invalidNo = !Number.isInteger(no) || no < 1;
  const blocker = invalidNo
    ? 'Chapter number must be 1 or higher'
    : exists
      ? `Chapter ${no} already exists`
      : badNames
        ? 'Fix file names'
        : unreadable
          ? 'Remove unreadable files'
          : busy
            ? 'Processing images'
            : saving
              ? 'Saving chapter'
              : '';
  const actions = (
    <>
      <Btn cls="soft" onClick={onClose}>
        Cancel
      </Btn>
      <Btn cls="on" onClick={create} disabled={!!blocker}>
        {saving ? 'Creating…' : 'Create chapter'}
      </Btn>
    </>
  );

  return (
    <Modal isOpen onClose={onClose} className={preview && images.length ? 'w-[94vw] max-w-[1440px] h-[88vh]' : 'max-w-lg'}>
      <ChapterDialogHead
        no={no}
        vol={vol}
        count={images.length}
        size={megabytes(totalSize)}
        review={preview && images.length > 0}
        onClose={onClose}
      />
      <ModalBody className={preview && images.length ? '!p-0 flex min-h-0 !overflow-hidden' : ''}>
        <div
          className={preview && images.length ? 'flex min-h-0 flex-1' : ''}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            addFiles(e.dataTransfer.files);
          }}
        >
          {preview && images.length ? (
            <>
              <div className="flex min-h-0 flex-1">
                <div className="min-w-0 flex-1 overflow-y-auto px-5 py-3">
                  <RawImageGrid
                    images={images}
                    setImages={setImages}
                    selected={selected}
                    setSelected={setSelected}
                    busy={busy}
                    onBack={() => setPreview(false)}
                    onAdd={() => input.current?.click()}
                  />
                  {badNames && (
                    <p className="mb-0 mt-3 text-[13px] text-error">File names must be filled in and unique.</p>
                  )}
                </div>
                <ImageProcessPanel
                  no={no}
                  vol={vol}
                  setSelected={setSelected}
                  broken={broken}
                  setBroken={setBroken}
                  images={images}
                  selected={selected}
                  setImages={setImages}
                  urls={urls}
                  busy={busy}
                  setBusy={setBusy}
                  onError={(message) => app.toast(message, 'warn')}
                  footer={
                    <footer className="w-full flex-none border-0 border-t border-dashed border-border px-4 py-3">
                      {blocker && <p className="m-0 mb-2 text-right text-error">{blocker}</p>}
                      <div className="flex justify-end gap-2">{actions}</div>
                    </footer>
                  }
                />
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Fld label="Chapter number">
                  <input
                    className={field}
                    inputMode="numeric"
                    value={no}
                    onChange={(e) => setNo(+e.target.value.replace(/\D/g, ''))}
                  />
                </Fld>
                <Fld label="Volume">
                  <Dropdown className="!block w-full">
                    <DropdownTrigger>
                      <button
                        type="button"
                        className={`${field} flex cursor-pointer items-center justify-between`}
                      >
                        Vol. {vol}
                        <Icon n="caret" s={12} />
                      </button>
                    </DropdownTrigger>
                    <DropdownContent className="max-h-[220px] overflow-y-auto">
                      {proj.volumes.map((v) => (
                        <DropdownItem
                          key={v.id}
                          onClick={() => setVol(v.no)}
                          className={v.no === vol ? 'font-semibold text-primary' : ''}
                        >
                          Vol. {v.no}
                        </DropdownItem>
                      ))}
                    </DropdownContent>
                  </Dropdown>
                </Fld>
              </div>
              <Fld label="Title (optional)">
                <input className={field} value={title} onChange={(e) => setTitle(e.target.value)} />
              </Fld>
              <div className="mb-2 flex items-center justify-between text-[11.5px] font-semibold tracking-wide text-text-secondary">
                Raw images
                {images.length > 0 && (
                  <button
                    type="button"
                    className="cursor-pointer border-0 bg-transparent p-0 text-[11.5px] font-semibold text-primary hover:underline"
                    onClick={() => setPreview(true)}
                  >
                    Preview {images.length} images
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => input.current?.click()}
                className={`flex min-h-[150px] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-4 text-center transition hover:border-primary hover:bg-primary/10 hover:text-primary ${over ? 'border-primary bg-primary/10 text-primary' : 'border-text-secondary/40 bg-transparent text-text-secondary'}`}
              >
                <Icon n="image" s={28} />
                <b className="text-[13px]">Click to choose images or drop them here</b>
                <span className="text-xs">
                  {prefill ? `From inbox: ${prefill.raw}` : 'You can also add raws later'}
                </span>
              </button>
            </>
          )}
          {!preview && (invalidNo || exists) && (
            <div className="mt-3 flex gap-2.5 rounded-lg bg-error/10 px-3 py-2.5 text-[13px]">
              <Icon n="alert" s={15} />
              {blocker}.
            </div>
          )}
        </div>
        <input
          ref={input}
          type="file"

          multiple
          hidden
          onChange={(e) => {
            if (e.target.files?.length) addFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </ModalBody>
      {!(preview && images.length) && <ChapterDialogDock>{actions}</ChapterDialogDock>}
    </Modal>
  );
}