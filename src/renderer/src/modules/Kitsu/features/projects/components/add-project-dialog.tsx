import { ipcService } from '@renderer/services/ipc.service';
import type { KitsuApp } from '../../../shared/types/kitsu.types';
import { useState } from 'react';
import { Modal } from '@renderer/components/ui/Modal';
import { getFileIconPath, getFolderIconPath } from '../../../../../utils/file-icon';
import { kitsuApi } from '@renderer/modules/Kitsu/shared/kitsu.api';
import { loadProjects } from '../infrastructure/project.loader';
import { Btn } from '../../../shared/components/buttons/btn';
import { Icon } from '../../../shared/components/icons/icon';
import { Fld } from '../../../shared/components/inputs/field';
import { Dd } from '../../../shared/components/inputs/dropdown';
import { LangLogo } from '../../../shared/components/icons/lang-logo';
import { TagInput } from '../../../shared/components/inputs/tag-input';
import { LANGS, TARGETS } from '../../../shared/constants/language.constants';

import { baseName, slug } from '../../../shared/utils/paths';
import { GENRES } from '../constants/project.constants';

const TREE =
  '[&>*]:relative [&>*]:flex-none [&>*]:!py-1 [&>*]:!pl-[22px] [&>*]:!pr-2 [&>*]:before:absolute [&>*]:before:left-0 [&>*]:before:top-0 [&>*]:before:box-border [&>*]:before:h-1/2 [&>*]:before:w-4 [&>*]:before:rounded-bl-lg [&>*]:before:border-b [&>*]:before:border-l [&>*]:before:border-border [&>*:not(:last-child)]:after:absolute [&>*:not(:last-child)]:after:bottom-0 [&>*:not(:last-child)]:after:left-0 [&>*:not(:last-child)]:after:top-0 [&>*:not(:last-child)]:after:border-l [&>*:not(:last-child)]:after:border-border';

export function AddProjectDialog({ app, onClose }: { app: KitsuApp; onClose: () => void }) {
  const [step, setStep] = useState(0),
    [mode, setMode] = useState('existing'),
    [pick, setPick] = useState(''),
    [parent, setParent] = useState(''),
    [over, setOver] = useState(false),
    [trees, setTrees] = useState<Record<string, { name: string; type: 'file' | 'folder' }[]>>({});
  const [f, setF] = useState({
      name: '',
      authors: [],
      tags: [],
      lang: 'ja',
      target: 'vi',
      dir: 'rtl',
      status: 'Ongoing',
      hue: 250,
    }),
    set = (p: any) => setF((x) => ({ ...x, ...p }));
  const folderPath = mode === 'existing' ? pick : parent + '/' + (slug(f.name) || 'your-project');
  const usePick = (path: any) => {
    setPick(path);
    set({ name: baseName(path) });
    loadTree(path);
    loadTree(path.replace(/[\\/][^\\/]+$/, ''));
  };
  const browse = async (apply: any) => {
    const res = await ipcService.invoke('dialog:select-paths', { kind: 'folder' });
    if (res.success && res.paths[0]) apply(res.paths[0]);
  };
  const loadTree = async (path: any) => {
    try {
      const list = await kitsuApi.get<{ name: string; type: 'file' | 'folder' }[]>(
        `/fs/read-dir?path=${encodeURIComponent(path)}`,
      );
      const visible = list
        .filter((x: any) => !x.name.startsWith('.'))
        .sort((a: any, b: any) =>
          a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'folder' ? -1 : 1,
        );
      setTrees((t) => ({ ...t, [path]: visible }));
    } catch (error) {
      console.warn('[AddProject] cannot preview folder', path, error);
      app.toast('Cannot preview this folder', 'warn');
    }
  };
  const pickParent = (path: any) => {
    setParent(path);
    loadTree(path);
  };
  const drop = (e: any) => {
    e.preventDefault();
    setOver(false);
    const entry = e.dataTransfer.items[0]?.webkitGetAsEntry(),
      path = e.dataTransfer.files[0]?.path;
    if (!entry?.isDirectory || !path) return app.toast('Drop a folder, not a file', 'warn');
    usePick(path);
  };
  const canNext =
    step === 0 ? (mode === 'existing' ? !!pick : !!parent) : step === 1 ? !!f.name.trim() : true;
  const [busy, setBusy] = useState(false);
  const create = async () => {
    setBusy(true);
    try {
      const p = await kitsuApi.post<{ id: string; name: string }>('/projects', {
        name: f.name.trim(),
        path: folderPath,
        authors: f.authors,
        tags: f.tags,
        sourceLang: f.lang,
        targetLang: f.target,
        direction: f.dir,
        status: f.status,
      });
      const volumes = await kitsuApi.get<unknown[]>(`/projects/${p.id}/volumes`);
      if (!volumes.length) await kitsuApi.post(`/projects/${p.id}/volumes`, { number: 1 });
      app.setDb(await loadProjects());
      app.toast(`“${p.name}” added to your library`);
      onClose();
      app.go({ view: 'project', pid: p.id, tab: 'chapters' });
    } catch (error) {
      console.error('[AddProject] create failed', folderPath, error);
      app.toast(`Cannot create project: ${(error as Error).message}`, 'bad');
      setBusy(false);
    }
  };
  const chosen = mode === 'existing' ? pick : parent;
  const entries = trees[chosen] || [];
  const siblings = trees[mode === 'existing' ? pick.replace(/[\\/][^\\/]+$/, '') : parent] || [];
  const names = [f.name.trim(), slug(f.name)].filter(Boolean).map((n) => n.toLowerCase());
  const clash = siblings.find(
    (x) =>
      x.type === 'folder' &&
      x.name !== (mode === 'existing' ? baseName(pick) : '') &&
      names.includes(x.name.toLowerCase()),
  );
  const choose = () => browse(mode === 'existing' ? usePick : pickParent);
  return (
    <Modal isOpen onClose={onClose} className="max-w-[760px] overflow-hidden">
      <div className="contents">
        <div
          className="wz grid h-[min(680px,90vh)] w-full grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] overflow-hidden"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => e.preventDefault()}
        >
          <section className="flex min-h-0 min-w-0 flex-col bg-panel-background">
            <div className="flex-1 overflow-auto px-6 py-7">
              {step === 0 && (
                <div className="flex h-full flex-col">
                  <h2 className="m-0 text-2xl">How do you want to start?</h2>
                  <p className="mb-5 mt-1 text-text-secondary">
                    Point Kitsu at a folder you already have, or let it build a fresh one.
                  </p>
                  <div className="mb-[18px] grid grid-cols-2 gap-3">
                    {[
                      [
                        'existing',
                        'folder',
                        'Use an existing folder',
                        'Scan a folder of chapters. Raws and numbering are detected automatically.',
                      ],
                      [
                        'new',
                        'spark',
                        'Start from scratch',
                        'Create a new project folder with the standard structure, ready for chapters.',
                      ],
                    ].map(([k, i, t, d]) => (
                      <button
                        key={k}
                        className={`flex flex-col gap-1.5 rounded-[14px] border-[1.5px] p-4 text-left text-text-secondary transition hover:border-primary ${mode === k ? 'border-dashed border-primary bg-primary/10' : 'border-border bg-card-background'}`}
                        onClick={() => {
                          setMode(k);
                        }}
                      >
                        <span
                          className={`mb-1 grid h-[42px] w-[42px] place-items-center rounded-xl ${mode === k ? 'bg-primary text-white' : 'bg-card-hover text-primary'}`}
                        >
                          <Icon n={i} s={22} />
                        </span>
                        <b className="text-[15px] text-text-primary">{t}</b>
                        <span>{d}</span>
                      </button>
                    ))}
                  </div>
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (mode === 'existing') setOver(true);
                    }}
                    onDragLeave={(e) =>
                      !e.currentTarget.contains(e.relatedTarget as Node) && setOver(false)
                    }
                    onDrop={mode === 'existing' ? drop : undefined}
                    className={
                      'flex min-h-[220px] flex-1 flex-col rounded-xl border-2 border-dashed p-4 ' +
                      (over ? 'border-primary bg-primary/10' : 'border-border')
                    }
                  >
                    {!chosen ? (
                      <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
                        <span className="grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
                          <Icon n="folder" s={22} />
                        </span>
                        <b>{mode === 'existing' ? 'Drop a folder here' : 'Choose where to save'}</b>
                        <span className="text-xs text-text-secondary">
                          {mode === 'existing'
                            ? 'Or browse to the folder that holds your chapters.'
                            : 'Your new project folder will be created inside the folder you pick.'}
                        </span>
                        <Btn cls="pri sm" icon="folder" className="mt-2" onClick={choose}>
                          Choose folder
                        </Btn>
                      </div>
                    ) : (
                      <>
                        <div className="mb-3 flex items-center gap-3">
                          <img
                            className="h-5 w-5 flex-none"
                            src={getFolderIconPath(baseName(chosen), true)}
                            alt=""
                          />
                          <b className="min-w-0 flex-1 break-all">{chosen}</b>
                          <button
                            type="button"
                            onClick={choose}
                            className="flex flex-none items-center gap-1.5 rounded-lg border-0 bg-text-secondary/10 px-3 py-1.5 text-xs text-text-secondary hover:bg-text-secondary/20"
                          >
                            <Icon n="refresh" s={13} />
                            Choose another folder
                          </button>
                        </div>
                        <div
                          className={`${TREE} ml-2.5 flex min-h-0 flex-col overflow-auto font-mono text-[12.5px]`}
                        >
                          {mode === 'new' && (
                            <div className="flex items-center gap-2 px-2 py-0.5 text-primary">
                              <img
                                className="h-4 w-4 flex-none"
                                src={getFolderIconPath(slug(f.name) || 'your-project')}
                                alt=""
                              />
                              <span className="truncate text-text-primary">
                                {slug(f.name) || 'your-project'}/
                              </span>
                              <span className="h-fit flex-none rounded bg-primary/15 px-1.5 py-px text-[10px] font-semibold leading-[14px] text-primary outline-dashed outline-1 outline-primary">
                                WILL BE CREATED
                              </span>
                            </div>
                          )}
                          {entries.slice(0, 12).map((x) => (
                            <div
                              key={x.name}
                              className="flex items-center gap-2 px-2 py-0.5 text-text-secondary"
                            >
                              <img
                                className="h-4 w-4 flex-none"
                                src={
                                  x.type === 'folder'
                                    ? getFolderIconPath(x.name)
                                    : getFileIconPath(x.name)
                                }
                                alt=""
                              />
                              <span className="truncate">
                                {x.name}
                                {x.type === 'folder' ? '/' : ''}
                              </span>
                            </div>
                          ))}
                          {entries.length > 12 && (
                            <div className="px-2 text-text-secondary">
                              + {entries.length - 12} more items
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
              {step === 1 && (
                <div className="flex flex-col">
                  <h2 className="m-0 text-2xl">Tell us about it</h2>
                  <p className="mb-5 mt-1 text-text-secondary">
                    You can change all of this later in the project’s Details tab.
                  </p>
                  <Fld
                    label={
                      mode === 'existing'
                        ? 'Project name · taken from the folder name'
                        : 'Project name'
                    }
                  >
                    <input
                      className={`w-full rounded-lg border border-transparent bg-input-background px-2.5 py-1.5 !outline-none ${clash ? '!outline-dashed !outline-1 !outline-warn' : ''}`}
                      aria-invalid={!!clash}
                      autoFocus
                      value={f.name}
                      onChange={(e) => set({ name: e.target.value })}
                      placeholder="e.g. Lanterns of the Lower Sky"
                    />
                  </Fld>

                  {clash && (
                    <p role="alert" className="-mt-1.5 mb-3 text-xs text-warn">
                      A folder named {clash.name} already exists here.
                    </p>
                  )}
                  {mode === 'existing' && pick && f.name.trim() !== baseName(pick) && (
                    <div className="mb-3 flex gap-2.5 rounded-r-[9px] border-l-[3px] border-warn bg-warn/10 px-3 py-2.5 text-[13px]">
                      <Icon n="alert" s={15} />
                      The folder stays <code>{baseName(pick)}</code>. You’ll be asked before it’s
                      ever renamed.
                    </div>
                  )}
                  <div className="grid grid-cols-2 items-start gap-x-4">
                    <Fld label="Authors">
                      <TagInput
                        v={f.authors}
                        set={(v) => set({ authors: v })}
                        ph="Type a name and press Enter"
                      />
                    </Fld>
                    <Fld label="Tags">
                      <TagInput
                        v={f.tags}
                        set={(v) => set({ tags: v })}
                        ph="Genres, themes…"
                        sugg={GENRES}
                        below
                      />
                    </Fld>
                    <Fld label="Source language">
                      <Dd
                        label=""
                        value={f.lang}
                        onChange={(v) => set({ lang: v, dir: LANGS[v as keyof typeof LANGS].dir })}
                        options={['ja', 'ko', 'zh', 'en'].map((k) => [
                          k,
                          <span key={k} className="flex items-center gap-2">
                            <LangLogo code={k} />
                            {LANGS[k as keyof typeof LANGS].n}
                          </span>,
                        ])}
                      />
                    </Fld>
                    <Fld label="Translate into">
                      <Dd
                        label=""
                        value={f.target}
                        onChange={(v) => set({ target: v })}
                        options={TARGETS.map((k) => [
                          k,
                          <span key={k} className="flex items-center gap-2">
                            <LangLogo code={k} />
                            {LANGS[k as keyof typeof LANGS].n}
                          </span>,
                        ])}
                      />
                    </Fld>
                  </div>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2.5 border-t border-dashed border-border px-6 py-3.5">
              <Btn cls="ghost" onClick={onClose}>
                Cancel
              </Btn>
              <div className="flex-1" />
              {step > 0 && (
                <Btn cls="soft" onClick={() => setStep(step - 1)}>
                  Back
                </Btn>
              )}
              {step === 0 ? (
                <Btn cls="pri" disabled={!canNext} onClick={() => setStep(step + 1)}>
                  Continue
                </Btn>
              ) : (
                <Btn
                  cls="on"
                  className="font-semibold hover:bg-primary/20"
                  disabled={busy || !f.name.trim() || !!clash}
                  onClick={create}
                >
                  Create project
                </Btn>
              )}
            </div>
          </section>
        </div>
      </div>
    </Modal>
  );
}
