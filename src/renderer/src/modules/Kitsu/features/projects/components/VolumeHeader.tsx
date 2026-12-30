import { useState } from 'react';
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownTrigger,
} from '@renderer/components/ui/Dropdown';
import type { KitsuApp, Project } from '../../../shared/types/kitsu.types';
import { Btn } from '../../../shared/components/buttons/Btn';
import { Icon } from '../../../shared/components/icons/Icon';

type VolumeHeaderProps = {
  app: KitsuApp;
  proj: Project;
  volume: Project['volumes'][number];
  query: string;
  onQuery: (q: string) => void;
};

export function VolumeHeader({ app, proj, volume, query, onQuery }: VolumeHeaderProps) {
  const [title, setTitle] = useState<string | null>(null);

  const save = () => {
    const next = (title || '').trim();
    app.patchProject(proj.id, (p) => ({
      ...p,
      volumes: p.volumes.map((x) => (x.id === volume.id ? { ...x, title: next } : x)),
    }));
    app.commit(`${proj.folder}/volumes.json`);
    setTitle(null);
  };

  return (
    <div className="mb-2.5 mt-6 flex flex-wrap items-center gap-2">
      <h3 className="!font-sans text-base font-semibold">
        Vol. {volume.no}
        {title === null && volume.title ? ` · ${volume.title}` : ''}
      </h3>
      {title !== null && (
        <>
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') save();
              if (e.key === 'Escape') setTitle(null);
            }}
            placeholder="Volume title"
            aria-label="Volume title"
            className="w-52 rounded-[4px] border border-primary bg-input-background px-2 py-1 text-[13px] outline-none"
          />
          <Btn cls="sm" onClick={save}>
            Save
          </Btn>
          <Btn cls="sm ghost" onClick={() => setTitle(null)}>
            Cancel
          </Btn>
        </>
      )}
      <div className="ml-auto flex items-center gap-2">
        <label className="flex h-[30px] w-56 items-center gap-2 rounded-lg bg-input-background px-2.5 text-text-secondary">
          <Icon n="search" s={13} />
          <input
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Search chapters"
            aria-label={`Search chapters in volume ${volume.no}`}
            className="min-w-0 flex-1 border-0 bg-transparent text-[12.5px] text-text-primary !outline-none !ring-0 !shadow-none"
          />
        </label>
        <Btn
          icon="plus"
          cls="soft sm"
          onClick={() => app.setModal({ t: 'addChapter', pid: proj.id, vol: volume.no })}
        >
          Add chapter
        </Btn>
        <Dropdown align="end">
          <DropdownTrigger>
            <button
              type="button"
              aria-label={`Options of volume ${volume.no}`}
              className="inline-flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-lg border-0 bg-text-secondary/10 text-text-secondary transition hover:bg-text-secondary/20"
            >
              <Icon n="more" s={16} />
            </button>
          </DropdownTrigger>
          <DropdownContent>
            <DropdownItem onClick={() => setTitle(volume.title || '')}>Edit title</DropdownItem>
          </DropdownContent>
        </Dropdown>
      </div>
    </div>
  );
}