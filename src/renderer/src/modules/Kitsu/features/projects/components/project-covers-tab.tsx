import type { KitsuApp, Project } from '../../../shared/types/kitsu.types';
import { useEffect } from 'react';
import { Icon } from '../../../shared/components/icons/icon';
import { ImageDrop } from '../../../shared/components/media/image-drop';
import { pad } from '../../../shared/utils/format';
import { uid } from '../../../shared/utils/ids';
import { Cover } from './cover';

export function CoversTab({ app, proj }: { app: KitsuApp; proj: Project }) {
  const save = (fn: any) => {
    app.patchProject(proj.id, (p: any) => ({ ...p, covers: fn(p.covers) }));
    app.commit(`${proj.folder}/project.json`, `${proj.folder}/covers/`);
  };
  const add = (img: any) => {
    const taken = new Set(proj.covers.map((c: any) => c.vol)),
      vol =
        proj.volumes.map((v: any) => v.no).find((n: any) => !taken.has(n)) ??
        Math.max(1, ...proj.covers.map((c: any) => c.vol));
    const ext = (img.name.split('.').pop() || 'png').slice(0, 4),
      file = `vol${pad(vol, 2)}_${proj.covers.filter((c: any) => c.vol === vol).length + 1}.${ext}`;
    save((cs: any) => [
      ...cs,
      {
        id: uid('cv'),
        vol,
        file,
        hue: Math.floor(Math.random() * 360),
        src: img.src,
        primary: cs.length === 0,
      },
    ]);
    app.toast(`${img.remote ? 'Downloaded and saved' : 'Saved'} to covers/${file}`);
  };
  useEffect(() => {
    const h = (e: any) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName ?? '')) return;
      const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/'));
      const t = e.clipboardData?.getData('text') || '';
      if (f) {
        e.preventDefault();
        add({ src: URL.createObjectURL(f), name: f.name || 'pasted.png' });
      } else if (/^https?:\/\/\S+$/i.test(t.trim())) {
        e.preventDefault();
        add({
          src: t.trim(),
          name: t.trim().split('/').pop().split('?')[0] || 'cover.png',
          remote: true,
        });
      }
    };
    window.addEventListener('paste', h);
    return () => window.removeEventListener('paste', h);
  });
  const iconButton =
    'cursor-pointer rounded-md border-0 bg-transparent p-1.5 hover:bg-text-secondary/10';
  return (
    <div>
      <p className="m-0 mb-3.5 text-text-secondary">
        Stored in <code>{proj.folder}/covers/</code>. The starred cover is the one shown in the
        library. Volumes are assigned automatically in order.
      </p>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-4">
        {proj.covers.map((cv) => (
          <div key={cv.id}>
            <div className="overflow-hidden rounded-lg">
              <Cover p={proj} cv={cv} />
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <b>Vol. {cv.vol}</b>
                <div className="truncate text-xs text-text-secondary">{cv.file}</div>
              </div>
              <div className="flex gap-0.5">
                <button
                  type="button"
                  className={`${iconButton} ${cv.primary ? 'text-warn' : 'text-text-secondary'}`}
                  aria-label="Set as primary"
                  onClick={() =>
                    save((cs: any) => cs.map((x: any) => ({ ...x, primary: x.id === cv.id })))
                  }
                >
                  <Icon n="star" s={15} />
                </button>
                <button
                  type="button"
                  className={`${iconButton} text-error`}
                  aria-label="Remove cover"
                  onClick={() => save((cs: any) => cs.filter((x: any) => x.id !== cv.id))}
                >
                  <Icon n="trash" s={15} />
                </button>
              </div>
            </div>
          </div>
        ))}
        <ImageDrop label="Add a cover" onAdd={add} />
      </div>
    </div>
  );
}
