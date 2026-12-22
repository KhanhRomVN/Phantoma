import type { KitsuApp, Project } from '../../../shared/types/kitsu.types';
import { useState } from 'react';
import { Btn } from '../../../shared/components/buttons/btn';
import { Modal } from '../../../shared/components/dialogs/modal';
import { Icon } from '../../../shared/components/icons/icon';
import { Fld } from '../../../shared/components/inputs/field';
import { Sel } from '../../../shared/components/inputs/select';
import { DIRS, LANGS, TARGETS } from '../../../shared/constants/language.constants';
import { slug } from '../../../shared/utils/paths';

export function DetailsTab({ app, proj }: { app: KitsuApp; proj: Project }) {
  const [f, setF] = useState({
    name: proj.name,
    authors: proj.authors.join(', '),
    desc: proj.desc,
    tags: proj.tags.join(', '),
    links: proj.links.map((l: any) => ({ ...l })),
    lang: proj.lang,
    target: proj.target,
    dir: proj.dir,
    status: proj.status,
  });
  const [ask, setAsk] = useState(false),
    [fail, setFail] = useState<string | null>(null);
  const set = (p: any) => setF((x) => ({ ...x, ...p })),
    target = slug(f.name);
  const apply = (extra: { folder?: string } = {}) => {
    app.patchProject(proj.id, (p: any) => ({
      ...p,
      name: f.name.trim(),
      authors: f.authors
        .split(',')
        .map((s: any) => s.trim())
        .filter(Boolean),
      desc: f.desc,
      tags: f.tags
        .split(',')
        .map((s: any) => s.trim())
        .filter(Boolean),
      links: f.links.filter((l: any) => l.u),
      lang: f.lang,
      target: f.target,
      dir: f.dir,
      status: f.status,
      ...extra,
    }));
    app.commit(`${extra.folder || proj.folder}/project.json`);
    app.toast('Saved project.json');
  };
  const go = async (rename: any) => {
    setAsk(false);
    if (!rename) {
      apply();
      setFail(null);
      return;
    }
    try {
      await app.renameFolder(proj, target);
      apply({ folder: target });
      setFail(null);
      app.toast(`Folder renamed to ${target}`);
    } catch (e) {
      setFail((e as Error).message);
    }
  };
  const save = () => {
    if (!f.name.trim()) return app.toast('Project name can’t be empty', 'bad');
    if (f.name.trim() !== proj.name && target !== proj.folder) setAsk(true);
    else go(false);
  };
  return (
    <div className="max-w-3xl">
      <div className="grid grid-cols-2 gap-3">
        <Fld label="Project name">
          <input
            className="w-full rounded-lg border-0 bg-input-background px-2.5 py-1.5 outline-none"
            value={f.name}
            onChange={(e) => set({ name: e.target.value })}
          />
        </Fld>
        <Fld label="Authors (comma separated)">
          <input
            className="w-full rounded-lg border-0 bg-input-background px-2.5 py-1.5 outline-none"
            value={f.authors}
            onChange={(e) => set({ authors: e.target.value })}
          />
        </Fld>
      </div>
      <Fld label="Description">
        <textarea
          className="w-full rounded-lg border-0 bg-input-background px-2.5 py-1.5 outline-none min-h-[260px] resize-y"
          value={f.desc}
          onChange={(e) => set({ desc: e.target.value })}
        />
      </Fld>
      <Fld label="Tags (comma separated)">
        <input
          className="w-full rounded-lg border-0 bg-input-background px-2.5 py-1.5 outline-none"
          value={f.tags}
          onChange={(e) => set({ tags: e.target.value })}
        />
      </Fld>
      <div className="grid grid-cols-2 gap-3">
        <Fld label="Source language">
          <Sel
            v={f.lang}
            set={(v) => set({ lang: v, dir: LANGS[v as keyof typeof LANGS].dir })}
            opts={['ja', 'ko', 'zh', 'en'].map((k) => [k, LANGS[k as keyof typeof LANGS].n])}
          />
        </Fld>
        <Fld label="Translate into">
          <Sel
            v={f.target}
            set={(v) => set({ target: v })}
            opts={TARGETS.map((k) => [k, LANGS[k as keyof typeof LANGS].n])}
          />
        </Fld>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Fld label="Reading direction">
          <Sel v={f.dir} set={(v) => set({ dir: v })} opts={Object.entries(DIRS)} />
        </Fld>
        <Fld label="Status">
          <Sel
            v={f.status}
            set={(v) => set({ status: v })}
            opts={['Ongoing', 'Completed', 'Hiatus', 'Dropped']}
          />
        </Fld>
      </div>
      <p className="mb-2 text-xs font-semibold text-text-secondary">Author links</p>
      {f.links.map((l: any, i: any) => (
        <div key={i} className="mb-2 flex items-center gap-2.5">
          <input
            className="w-full rounded-lg border-0 bg-input-background px-2.5 py-1.5 outline-none !w-44"
            placeholder="Label"
            value={l.l}
            onChange={(e) =>
              set({
                links: f.links.map((x: any, k: any) => (k === i ? { ...x, l: e.target.value } : x)),
              })
            }
          />
          <input
            className="w-full rounded-lg border-0 bg-input-background px-2.5 py-1.5 outline-none"
            placeholder="https://…"
            value={l.u}
            onChange={(e) =>
              set({
                links: f.links.map((x: any, k: any) => (k === i ? { ...x, u: e.target.value } : x)),
              })
            }
          />
          <button
            type="button"
            className="cursor-pointer border-0 bg-transparent p-1 text-error"
            aria-label="Remove link"
            onClick={() => set({ links: f.links.filter((_: any, k: any) => k !== i) })}
          >
            <Icon n="trash" />
          </button>
        </div>
      ))}
      <Btn cls="sm" icon="plus" onClick={() => set({ links: [...f.links, { l: '', u: '' }] })}>
        Add link
      </Btn>
      <div className="my-5 flex gap-2.5 rounded-lg border border-border bg-card-background px-3 py-2.5 text-[13px]">
        <Icon n="folder" />
        <div>
          Folder:{' '}
          <code>
            {proj.root}/{proj.folder}
          </code>
          <br />
          <span className="text-text-secondary">
            These fields are saved to <code>project.json</code> inside that folder.
          </span>
        </div>
      </div>
      <Btn cls="pri" onClick={save}>
        Save changes
      </Btn>
      {ask && (
        <Modal
          title="Rename the folder too?"
          onClose={() => setAsk(false)}
          foot={
            <>
              <Btn cls="ghost" onClick={() => setAsk(false)}>
                Cancel
              </Btn>
              <Btn onClick={() => go(false)}>Keep folder name</Btn>
              <Btn cls="pri" onClick={() => go(true)}>
                Rename folder
              </Btn>
            </>
          }
        >
          <p className="mt-0">
            You changed the project name to <b>{f.name.trim()}</b>.
          </p>
          <div className="mb-2.5 flex gap-2.5 rounded-lg border border-border bg-card-background px-3 py-2.5 text-[13px]">
            <div className="flex-1">
              Now <code>{proj.folder}</code>
              <br />
              New <code>{target}</code>
            </div>
          </div>
          <p className="m-0 text-text-secondary">
            Chapter paths are stored relative to the project, so nothing inside breaks. Other tools
            that point at the old path will.
          </p>
        </Modal>
      )}
      {fail && (
        <Modal
          title="Couldn’t rename the folder"
          onClose={() => setFail(null)}
          foot={
            <>
              <Btn cls="ghost" onClick={() => setFail(null)}>
                Cancel
              </Btn>
              <Btn onClick={() => go(false)}>Save name, keep folder</Btn>
              <Btn cls="pri" icon="refresh" onClick={() => go(true)}>
                Retry
              </Btn>
            </>
          }
        >
          <div className="flex gap-2.5 rounded-lg bg-error/10 px-3 py-2.5 text-[13px]">
            <Icon n="lock" />
            <div>
              <b>{proj.folder}</b> is in use by another program.
              <br />
              <code>{fail}</code>
            </div>
          </div>
          <p className="text-text-secondary">
            Close any File Explorer windows, image viewers or sync clients that have this folder
            open, then retry. Nothing was changed.
          </p>
        </Modal>
      )}
    </div>
  );
}
