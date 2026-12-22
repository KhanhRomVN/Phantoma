import type { KitsuApp, Project } from '../../../shared/types/kitsu.types';
import { useState } from 'react';
import { Btn } from '../../../shared/components/buttons/btn';
import { Icon } from '../../../shared/components/icons/icon';
import { Seg } from '../../../shared/components/inputs/segmented';
import { Tog } from '../../../shared/components/inputs/toggle';
import { uid } from '../../../shared/utils/ids';
import { baseName } from '../../../shared/utils/paths';

export function SourcesTab({ app, proj }: { app: KitsuApp; proj: Project }) {
  const [busy, setBusy] = useState(false),
    [np, setNp] = useState('');
  const src = proj.sources || [],
    inbox = proj.inbox || [],
    pol = proj.rawPolicy || { mode: 'copy', verify: true };
  const save = (fn: any) => {
    app.patchProject(proj.id, fn);
    app.commit(`${proj.folder}/sources.json`);
  };
  const fresh = inbox.filter((i: any) => i.status === 'new');
  const upItem = (id: any, patch: any) =>
    save((p: any) => ({
      ...p,
      inbox: p.inbox.map((i: any) => (i.id === id ? { ...i, ...patch } : i)),
    }));
  const imported = proj.chapters.filter((c: any) => c.rawSource);
  return (
    <div>
      <div className="mb-3.5 flex items-center justify-between gap-3">
        <div>
          <h3 className="!font-sans text-lg font-semibold">Raw sources</h3>
          <span className="text-text-secondary">
            Kitsu watches these folders and tells you when a new raw set shows up.
          </span>
        </div>
        <Btn
          icon="refresh"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            app.scanSources(proj, () => setBusy(false));
          }}
        >
          {busy ? 'Scanning…' : 'Scan now'}
        </Btn>
      </div>
      <div className="grid grid-cols-2 items-start gap-3">
        <div>
          <p className="mb-2 text-xs font-semibold text-text-secondary">Watched locations</p>
          <div className="rounded-lg border border-border bg-card-background p-1.5">
            {src.map((s: any) => (
              <div key={s.id} className="flex items-center gap-2.5 px-2.5 py-2">
                <Icon n="folder" s={18} />
                <div className="min-w-0 flex-1">
                  <b>{s.label}</b>
                  <div className="truncate text-xs text-text-secondary">
                    {s.path} · checked {s.last}
                  </div>
                </div>
                <button
                  className={`relative h-5 w-[34px] flex-none rounded-xl border p-0 ${s.watch ? 'border-primary bg-primary/10' : 'border-border bg-card-hover'}`}
                  role="switch"
                  aria-checked={s.watch}
                  aria-label={`Watch ${s.label}`}
                  onClick={() =>
                    save((p: any) => ({
                      ...p,
                      sources: p.sources.map((x: any) =>
                        x.id === s.id ? { ...x, watch: !x.watch } : x,
                      ),
                    }))
                  }
                >
                  <i
                    className={`absolute top-0.5 h-3.5 w-3.5 rounded-full transition-all ${s.watch ? 'left-4 bg-primary' : 'left-0.5 bg-text-secondary'}`}
                  />
                </button>
                <button
                  type="button"
                  className="cursor-pointer border-0 bg-transparent p-1 text-error"
                  aria-label="Remove location"
                  onClick={() =>
                    save((p: any) => ({
                      ...p,
                      sources: p.sources.filter((x: any) => x.id !== s.id),
                    }))
                  }
                >
                  <Icon n="trash" s={14} />
                </button>
              </div>
            ))}
            {src.length === 0 && (
              <div className="p-5 text-center text-text-secondary">No watched folders yet.</div>
            )}
            <div className="flex items-center gap-2.5 p-2">
              <input
                className="min-w-0 flex-1 rounded-lg border-0 bg-input-background px-2.5 py-1.5 outline-none"
                placeholder="Add a folder path, e.g. D:/Downloads/raws"
                value={np}
                onChange={(e) => setNp(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && np.trim()) {
                    save((p: any) => ({
                      ...p,
                      sources: [
                        ...(p.sources || []),
                        {
                          id: uid('s'),
                          label: baseName(np),
                          path: np.trim(),
                          watch: true,
                          last: 'just now',
                        },
                      ],
                    }));
                    setNp('');
                  }
                }}
                aria-label="New source path"
              />
              <Btn
                cls="sm"
                icon="plus"
                disabled={!np.trim()}
                onClick={() => {
                  save((p: any) => ({
                    ...p,
                    sources: [
                      ...(p.sources || []),
                      {
                        id: uid('s'),
                        label: baseName(np),
                        path: np.trim(),
                        watch: true,
                        last: 'just now',
                      },
                    ],
                  }));
                  setNp('');
                }}
              >
                Add
              </Btn>
            </div>
          </div>
          <p className="mb-2 text-xs font-semibold text-text-secondary mt-5">
            Storage policy for imported raws
          </p>
          <div className="rounded-lg border border-border bg-card-background p-3">
            <Seg
              v={pol.mode}
              set={(v) => save((p: any) => ({ ...p, rawPolicy: { ...pol, mode: v } }))}
              opts={[
                ['copy', 'Copy', 'keep originals'],
                ['move', 'Move', 'save space'],
                ['link', 'Link', 'no duplicate'],
              ]}
            />
            <div className="h-2.5" />
            <Tog
              label="Verify checksums after import"
              on={pol.verify}
              set={(v) => save((p: any) => ({ ...p, rawPolicy: { ...pol, verify: v } }))}
            />
            <span className="text-xs text-text-secondary">
              Imported sets are stored in each chapter’s <code>00_raw/</code> and recorded in{' '}
              <code>sources.json</code>.
            </span>
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold text-text-secondary">
            Inbox · {fresh.length} new
          </p>
          {fresh.length === 0 && (
            <div className="flex gap-2.5 rounded-lg bg-success/10 px-3 py-2.5 text-[13px]">
              <Icon n="check" s={16} />
              You’re up to date. Nothing new in the watched folders.
            </div>
          )}
          {fresh.map((i: any) => {
            const s = src.find((x: any) => x.id === i.sid);
            return (
              <div
                key={i.id}
                className="mb-2 rounded-lg border border-border bg-card-background p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <b>{i.name}</b>
                    <div className="text-xs text-text-secondary">
                      {i.files} files · {i.size} · {i.at}
                      {s ? ` · ${s.label}` : ''}
                    </div>
                  </div>
                  <span className="rounded-[4px] bg-text-secondary/10 px-2 py-0.5 text-xs text-warn">
                    new
                  </span>
                </div>
                <div className="mt-2.5 flex gap-1.5">
                  <Btn
                    cls="pri sm"
                    icon="download"
                    onClick={() =>
                      app.setModal({
                        t: 'addChapter',
                        pid: proj.id,
                        prefill: {
                          raw: `${s?.path || ''}/${i.name}`,
                          itemId: i.id,
                          name: i.name,
                          files: i.files,
                          size: i.size,
                        },
                      })
                    }
                  >
                    Import as chapter…
                  </Btn>
                  <Btn cls="sm ghost" onClick={() => upItem(i.id, { status: 'ignored' })}>
                    Ignore
                  </Btn>
                </div>
              </div>
            );
          })}
          {inbox.some((i: any) => i.status === 'ignored') && (
            <details className="mt-2">
              <summary className="cursor-pointer py-1.5 text-[13px] font-semibold">Ignored ({inbox.filter((i: any) => i.status === 'ignored').length})</summary>
              {inbox
                .filter((i: any) => i.status === 'ignored')
                .map((i: any) => (
                  <div key={i.id} className="flex items-center gap-2.5 py-1">
                    <span className="flex-1">{i.name}</span>
                    <Btn cls="sm ghost" onClick={() => upItem(i.id, { status: 'new' })}>
                      Restore
                    </Btn>
                  </div>
                ))}
            </details>
          )}
        </div>
      </div>
      <p className="mb-2 text-xs font-semibold text-text-secondary mt-5">
        Raw archive · {imported.length} imported sets
      </p>
      <table className="w-full border-separate border-spacing-0 rounded-lg border border-border text-left">
        <thead>
          <tr>
            <th className="px-3 py-2 text-[11.5px] font-semibold text-text-secondary">Chapter</th>
            <th className="px-3 py-2 text-[11.5px] font-semibold text-text-secondary">
              Original location
            </th>
            <th className="px-3 py-2 text-[11.5px] font-semibold text-text-secondary">Files</th>
            <th className="px-3 py-2 text-[11.5px] font-semibold text-text-secondary">Size</th>
            <th className="px-3 py-2 text-[11.5px] font-semibold text-text-secondary">Stored as</th>
            <th className="px-3 py-2 text-[11.5px] font-semibold text-text-secondary">Imported</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {imported.map((c: any) => (
            <tr key={c.id}>
              <td className="border-0 border-t border-solid border-border px-3 py-2">
                <b>Ch. {c.no}</b>
              </td>
              <td className="border-0 border-t border-solid border-border px-3 py-2 text-xs text-text-secondary">
                {c.rawSource.path}
              </td>
              <td className="border-0 border-t border-solid border-border px-3 py-2">
                {c.rawSource.files}
              </td>
              <td className="border-0 border-t border-solid border-border px-3 py-2">
                {c.rawSource.size}
              </td>
              <td className="border-0 border-t border-solid border-border px-3 py-2">
                <span className="rounded-[4px] bg-text-secondary/10 px-2 py-0.5 text-xs">
                  {c.rawSource.mode}
                </span>
              </td>
              <td className="border-0 border-t border-solid border-border px-3 py-2 text-xs text-text-secondary">
                {c.rawSource.at}
              </td>
              <td className="border-0 border-t border-solid border-border px-3 py-2 text-right">
                <Btn
                  cls="sm ghost"
                  icon="folder"
                  aria-label="Open raw folder"
                  onClick={() =>
                    app.openFolder(`${proj.root}/${proj.folder}/chapters/${c.folder}/00_raw`)
                  }
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
