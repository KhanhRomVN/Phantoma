import { useState, type ReactNode } from 'react';
import type { KitsuApp, Project } from '../../../shared/types/kitsu.types';
import { StatusBadge } from '../../../shared/components/badges/StatusBadge';
import { Btn } from '../../../shared/components/buttons/Btn';
import { Icon } from '../../../shared/components/icons/Icon';
import { LangLogo } from '../../../shared/components/icons/LangLogo';
import { LANGS } from '../../../shared/constants/language.constants';
import { Cover } from './Cover';
import { EmptyCover } from './EmptyCover';
import { Desc } from './ProjectDescription';

const badge =
  'inline-flex items-center gap-1.5 rounded-[4px] bg-text-secondary/10 px-2 py-0.5 text-xs text-text-secondary';

function AuthorBadge({ app, proj }: { app: KitsuApp; proj: Project }) {
  const [value, setValue] = useState<string | null>(null);

  const save = () => {
    const authors = (value || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setValue(null);
    if (!authors.length) return;
    app.patchProject(proj.id, (p) => ({ ...p, authors }));
    app.commit(`${proj.folder}/project.json`);
  };

  if (proj.authors.length) return <span className={badge}>{proj.authors.join(', ')}</span>;
  if (value === null)
    return (
      <button
        type="button"
        onClick={() => setValue('')}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border border-dashed border-text-secondary/50 bg-transparent px-2 py-0.5 text-xs text-text-secondary transition hover:border-primary hover:bg-primary/10 hover:text-primary"
      >
        <Icon n="plus" s={12} /> Add author
      </button>
    );
  return (
    <input
      autoFocus
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === 'Enter') save();
        if (e.key === 'Escape') setValue(null);
      }}
      placeholder="Author name"
      aria-label="Author name"
      className="w-44 rounded-[4px] border border-primary bg-input-background px-2 py-0.5 text-xs outline-none"
    />
  );
}

export function ProjectHeader({ app, proj, children }: { app: KitsuApp; proj: Project; children?: ReactNode }) {
  const cover = proj.covers.find((c) => c.primary) || proj.covers[0];
  return (
    <div className="grid grid-cols-[150px_1fr] gap-6">
      <div className="aspect-[300/430] self-start overflow-hidden rounded-lg">
        {cover?.src ? <Cover p={proj} cv={cover} /> : <EmptyCover app={app} proj={proj} />}
      </div>
      <div className="flex min-w-0 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="!font-sans text-3xl font-semibold">{proj.name}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <AuthorBadge key={proj.id} app={app} proj={proj} />
              <StatusBadge status={proj.status} />
              <span className={`${badge} !gap-1 !text-[11px] [&>svg]:!h-2.5 [&>svg]:!w-[15px]`}>
                <LangLogo code={proj.lang} />
                {LANGS[proj.lang].n} → <LangLogo code={proj.target} />
                {LANGS[proj.target].n}
              </span>
            </div>
          </div>
          <Btn
            cls="soft"
            icon="folder"
            onClick={() => app.openFolder(proj.root + '/' + proj.folder)}
          >
            Open folder
          </Btn>
        </div>
        <Desc
          text={proj.desc}
          onAdd={() => app.go({ view: 'project', pid: proj.id, tab: 'details' })}
        />
        <div className="mt-auto flex flex-wrap gap-1.5">

          {proj.tags.map((t) => (
            <span key={t} className={badge}>
              {t}
            </span>
          ))}
          {proj.links.map((l, i) => (
            <span key={i} className={badge}>
              <Icon n="link" s={12} /> {l.l}
            </span>
          ))}
        </div>
        {children}
      </div>
    </div>
  );
}