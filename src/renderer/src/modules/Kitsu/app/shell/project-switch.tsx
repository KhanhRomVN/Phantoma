import type { KitsuApp } from '../../shared/types/kitsu.types';
import { useState } from 'react';
import { Cover, projProg } from '../../features/projects';
import { Icon } from '../../shared/components/icons/icon';
import { LANGS } from '../../shared/constants/language.constants';

export function ProjectSwitch({
  app,
  cur,
  close,
}: {
  app: KitsuApp;
  cur: string;
  close: () => void;
}) {
  const [q, setQ] = useState('');
  return (
    <>
      <input
        className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none mb-1.5"
        placeholder="Search projects"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label="Search projects"
      />
      {app.db
        .filter((p) => p.name.toLowerCase().includes(q.toLowerCase()))
        .map((p) => (
          <button
            key={p.id}
            className={`flex w-full items-center gap-2.5 rounded-lg border-0 px-[9px] py-[7px] text-left hover:bg-primary/10 ${p.id === cur ? 'bg-primary/10 text-primary' : 'bg-transparent text-text-primary'}`}
            onClick={() => {
              close();
              app.go({ view: 'project', pid: p.id, tab: 'chapters' });
            }}
          >
            <div className="h-[34px] w-6 flex-none overflow-hidden rounded-l-[3px] rounded-r-md shadow-md">
              <Cover p={p} cv={p.covers.find((c) => c.primary) || p.covers[0]} />
            </div>
            <div className="min-w-0 flex-1">
              <b className="block truncate font-semibold">{p.name}</b>
              <small className="text-[11.5px] text-text-secondary">
                {p.chapters.length} chapters · {LANGS[p.lang].n}
              </small>
            </div>
            <span className="text-xs text-text-secondary">{projProg(p)}%</span>
          </button>
        ))}
      <div className="mt-1.5 border-t border-border pt-1.5">
        <button
          className="flex w-full items-center gap-2.5 rounded-lg border-0 bg-transparent px-[9px] py-[7px] text-left text-text-primary hover:bg-primary/10"
          onClick={() => {
            close();
            app.go({ view: 'library' });
          }}
        >
          <Icon n="grid" s={15} />
          All projects
        </button>
      </div>
    </>
  );
}
