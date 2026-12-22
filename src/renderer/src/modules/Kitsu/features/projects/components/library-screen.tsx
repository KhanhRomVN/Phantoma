import type { KitsuApp } from '../../../shared/types/kitsu.types';
import { Tip } from '../../../shared/components/overlays/tip';
import { useState } from 'react';
import { cn } from '@renderer/utils/cn';
import { STAGES } from '../../workspace';
import { Cover, projProg } from '..';
import { rawNew } from '..';
import { Btn } from '../../../shared/components/buttons/btn';
import { Icon } from '../../../shared/components/icons/icon';
import { Dd } from '../../../shared/components/inputs/dropdown';
import { LANGS } from '../../../shared/constants/language.constants';
import { LangLogo } from '../../../shared/components/icons/lang-logo';
import { LAYOUTS } from '../constants/library.constants';

const TH =
  'sticky top-0 z-10 bg-card-background px-3 py-2 text-[11.5px] font-semibold text-text-secondary';
const TD = 'px-3 py-2';
const BADGE =
  'inline-flex items-center gap-1 rounded-[4px] bg-text-secondary/10 px-2 py-0.5 text-xs text-text-secondary';

export function Library({ app }: { app: KitsuApp }) {
  const [q, setQ] = useState(''),
    [st, setSt] = useState('All'),
    [sort, setSort] = useState({ k: 'name', d: 1 });
  const view = app.settings.libView === 'grid' ? 'grid' : 'table';
  const setView = (v: any) => {
    app.setSettings({ ...app.settings, libView: v });
    app.commit('~/.kitsu/settings.json');
  };
  const ago = ['2 hours ago', 'Yesterday', '3 days ago', 'Last week', '2 weeks ago'];
  const list = app.db
    .map((p: any, i: any) => ({
      p,
      pr: projProg(p),
      upd: ago[i % ago.length],
      pv: p.covers.find((c: any) => c.primary) || p.covers[0],
    }))
    .filter(
      ({ p }: { p: any }) =>
        (st === 'All' || p.status === st) &&
        (p.name + p.authors.join(' ') + p.tags.join(' ')).toLowerCase().includes(q.toLowerCase()),
    )
    .sort(
      (a: any, b: any) =>
        sort.d *
        (sort.k === 'name'
          ? a.p.name.localeCompare(b.p.name)
          : sort.k === 'vol'
            ? a.p.volumes.length - b.p.volumes.length
            : a.pr - b.pr),
    );
  const open = (p: any) => app.go({ view: 'project', pid: p.id, tab: 'chapters' });
  const th = (k: string, t: string) => (
    <th className={TH}>
      <button
        type="button"
        className={cn(
          'cursor-pointer border-0 bg-transparent p-0 font-semibold',
          sort.k === k && 'text-primary',
        )}
        onClick={() => setSort({ k, d: sort.k === k ? -sort.d : 1 })}
      >
        {t}
        {sort.k === k ? (sort.d > 0 ? ' ↑' : ' ↓') : ''}
      </button>
    </th>
  );
  const Ring = ({ pr }: { pr: any }) => (
    <div className="flex items-center gap-2">
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        strokeWidth="3"
        className="-rotate-90"
        aria-hidden
      >
        <circle cx="12" cy="12" r="9" className="stroke-text-secondary/20" />
        {pr > 0 && (
          <circle
            cx="12"
            cy="12"
            r="9"
            pathLength={100}
            strokeDasharray={`${pr} 100`}
            stroke="rgb(var(--primary))"
          />
        )}
      </svg>
      <span className="text-[12.5px] tabular-nums">{pr}%</span>
    </div>
  );
  const Lang = ({ code }: { code: any }) => (
    <span className="inline-flex items-center gap-1.5 rounded-md bg-text-secondary/10 px-2 py-0.5 text-xs">
      <LangLogo code={code} />
      {LANGS[code as keyof typeof LANGS].n}
    </span>
  );
  const STATUS = {
    Ongoing: ['play', 'text-sky-500'],
    Completed: ['check', 'text-success'],
    Hiatus: ['pause', 'text-warn'],
    Dropped: ['x', 'text-error'],
  };
  const Status = ({ s }: { s: any }) => {
    const [n, c] = STATUS[s as keyof typeof STATUS] || ['file', 'text-text-secondary'];
    return (
      <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-text-secondary/10 px-2 py-0.5 text-xs">
        <Icon n={n} s={12} className={c} />
        {s}
      </span>
    );
  };
  const Mp = ({ p }: { p: any }) => (
    <Tip text="Share of chapters that finished each step" side="top">
      <div className="flex gap-[3px]">
        {STAGES.map((s) => {
          const f = p.chapters.length
            ? p.chapters.filter((c: any) => c.stages[s.k].s === 'done').length / p.chapters.length
            : 0;
          return (
            <i
              key={s.k}
              className="relative h-1.5 w-4 overflow-hidden rounded-sm bg-text-secondary/15"
            >
              <b
                className="absolute inset-y-0 left-0"
                style={{ width: f * 100 + '%', background: s.c }}
              />
            </i>
          );
        })}
      </div>
    </Tip>
  );
  const key = (p: any) => ({
    tabIndex: 0,
    onClick: () => open(p),
    onKeyDown: (e: any) => e.key === 'Enter' && open(p),
  });
  return (
    <div className="mx-auto flex h-full max-w-7xl flex-col px-8 py-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="!font-sans text-3xl font-semibold">Projects</h1>
          <p className="m-0 mt-1 text-text-secondary">
            {app.db.length} projects · {app.db.reduce((a, p) => a + p.chapters.length, 0)} chapters
            on disk
          </p>
        </div>
        <Btn cls="pri" icon="plus" onClick={() => app.setModal({ t: 'addProject' })}>
          Add project
        </Btn>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <input
          className="h-[34px] w-60 rounded-lg border-0 bg-input-background px-2.5 outline-none"
          placeholder="Search title, author, tag"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search projects"
        />
        <Dd
          label="Status"
          value={st}
          options={['All', 'Ongoing', 'Completed', 'Hiatus', 'Dropped'].map((s) => [s, s])}
          onChange={setSt}
        />
        <Dd
          label="Sort"
          value={`${sort.k}:${sort.d}`}
          options={[
            ['name:1', 'Name A → Z'],
            ['name:-1', 'Name Z → A'],
            ['vol:-1', 'Most volumes'],
            ['vol:1', 'Fewest volumes'],
            ['pr:-1', 'Most progress'],
            ['pr:1', 'Least progress'],
          ]}
          onChange={(v) => {
            const [k, dd] = v.split(':');
            setSort({ k, d: +dd });
          }}
        />
        <div className="flex-1" />
        <div
          className="flex gap-0.5 rounded-lg bg-text-secondary/10 p-0.5"
          role="radiogroup"
          aria-label="Layout"
        >
          {LAYOUTS.map(([k, i, t]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={view === k}
              className={cn(
                'flex cursor-pointer items-center gap-1.5 rounded-md border-0 bg-transparent px-2.5 py-1.5 text-text-secondary',
                view === k && 'bg-card-background font-semibold text-primary',
              )}
              onClick={() => setView(k)}
            >
              <Icon n={i} s={14} />
              {t}
            </button>
          ))}
        </div>
      </div>

      <div
        className={
          'mt-3.5 flex min-h-0 flex-1 flex-col overflow-auto' +
          (view === 'table' ? ' rounded-lg border border-border' : '')
        }
      >
        {view === 'table' && (
          <table className="w-full border-separate border-spacing-0 text-left">
            <thead>
              <tr>
                {th('name', 'Project')}
                <th className={TH}>Source Language</th>
                <th className={TH}>Target Language</th>
                {th('vol', 'Volume')}
                {th('pr', 'Progress')}
                <th className={TH}>Pipeline</th>
                <th className={TH}>Status</th>
                <th className={TH}>Updated</th>
              </tr>
            </thead>
            <tbody>
              {list.map(({ p, pr, upd, pv }) => (
                <tr key={p.id} className="cursor-pointer hover:bg-primary/10" {...key(p)}>
                  <td className={TD}>
                    <div className="flex items-center gap-3">
                      <div className="h-[54px] w-[38px] flex-none overflow-hidden rounded">
                        <Cover p={p} cv={pv} outline />
                      </div>
                      <div className="min-w-0">
                        <b className="text-[15px]">{p.name}</b>
                        {rawNew(p) > 0 && (
                          <Tip text="New raws waiting to be imported" side="top">
                            <span className={cn(BADGE, 'ml-2 text-warn')}>
                              ● {rawNew(p)} new raw
                            </span>
                          </Tip>
                        )}
                        {p.authors.length > 0 && (
                          <div className="text-xs text-text-secondary">{p.authors.join(', ')}</div>
                        )}
                        <div className="mt-1 flex flex-wrap gap-1">
                          {p.tags.slice(0, 3).map((t) => (
                            <span key={t} className={cn(BADGE, 'text-[11px]')}>
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className={TD}>
                    <Lang code={p.lang} />
                  </td>
                  <td className={TD}>
                    <Lang code={p.target} />
                  </td>
                  <td className={TD}>
                    <b>{p.volumes.length}</b>
                  </td>
                  <td className={TD}>
                    <Ring pr={pr} />
                  </td>
                  <td className={TD}>
                    <Mp p={p} />
                  </td>
                  <td className={TD}>
                    <Status s={p.status} />
                  </td>
                  <td className={cn(TD, 'text-xs text-text-secondary')}>{upd}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {view === 'grid' && (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-5">
            {list.map(({ p, pr, pv }) => (
              <button
                key={p.id}
                type="button"
                className="cursor-pointer border-0 bg-transparent p-0 text-left"
                onClick={() => open(p)}
              >
                <div className="relative aspect-[300/430] overflow-hidden rounded-lg">
                  <Cover p={p} cv={pv} outline />
                  {rawNew(p) > 0 && (
                    <span
                      className={cn(BADGE, 'absolute right-2 top-2 bg-card-background text-warn')}
                    >
                      ● {rawNew(p)} new raw
                    </span>
                  )}
                </div>
                <b className="mt-3 block text-[15px]">{p.name}</b>
                <span className="text-xs text-text-secondary">
                  {[p.authors[0], `${p.chapters.length} ch`].filter(Boolean).join(' · ')}
                </span>
                <div className="mt-2 flex items-center justify-between gap-1.5">
                  <Ring pr={pr} />
                  <Status s={p.status} />
                </div>
              </button>
            ))}
          </div>
        )}

        {list.length === 0 && (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-text-secondary">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
              <Icon n="folder" s={22} />
            </span>
            No project matches your filters.
          </div>
        )}
      </div>
    </div>
  );
}
