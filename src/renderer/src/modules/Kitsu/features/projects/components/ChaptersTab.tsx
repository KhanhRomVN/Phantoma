import type { Chapter, KitsuApp, Project } from '../../../shared/types/kitsu.types';
import { STAGES } from '../../workspace';
import { Dropdown, DropdownContent, DropdownItem } from '@renderer/components/ui/Dropdown';
import { Btn } from '../../../shared/components/buttons/Btn';
import { firstOpen } from '../utils/chapter-progress.util';
import { PipPips } from './StagePips';

import { Icon } from '../../../shared/components/icons/Icon';
import { useState } from 'react';
import { VolumeHeader } from './VolumeHeader';

export function ChaptersTab({ app, proj }: { app: KitsuApp; proj: Project }) {

  const th = 'px-3 py-2 text-left text-[11.5px] font-semibold text-text-secondary';
  const td = 'border-0 border-t border-solid border-border px-3 py-2';
  const sorted = [...proj.chapters].sort((a, b) => a.no - b.no);
  const [queries, setQueries] = useState<Record<string, string>>({});
  const [menu, setMenu] = useState<{ cid: string; pos: { top: number; left: number } } | null>(null);
  const menuChapter = proj.chapters.find((c) => c.id === menu?.cid);
  const openChapter = (c: Chapter) =>
    app.go({ view: 'chapter', pid: proj.id, cid: c.id, stage: STAGES[firstOpen(c)].k, pi: 0 });
  return (
    <div>

      {proj.volumes.map((v) => {
        const cs = sorted.filter((c) => c.vol === v.no);
        const q = (queries[v.id] || '').trim().toLowerCase();
        const visible = cs.filter((c) => `${c.no} ${c.title} ${c.folder}`.toLowerCase().includes(q));
        return (
          <section key={v.id}>
            <VolumeHeader
              app={app}
              proj={proj}
              volume={v}
              query={queries[v.id] || ''}
              onQuery={(q) => setQueries((all) => ({ ...all, [v.id]: q }))}
            />
            {cs.length > 0 && visible.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-3 text-text-secondary">
                No chapters match the search.
              </div>
            ) : cs.length === 0 ? (
              <div className="flex min-h-[300px] flex-col items-center justify-center gap-5 rounded-xl border border-dashed border-border bg-gradient-to-b from-primary/10 to-transparent px-4 py-10 text-center">
                <div aria-hidden className="relative h-20 w-16">
                  <div className="absolute inset-0 -translate-x-4 -rotate-12 rounded-md border border-border bg-card-background" />
                  <div className="absolute inset-0 translate-x-4 rotate-12 rounded-md border border-border bg-card-background" />
                  <div className="absolute inset-0 flex items-center justify-center rounded-md border border-primary/40 bg-card-background text-primary">
                    <Icon n="book" s={28} />
                  </div>
                </div>
                <div>
                  <p className="m-0 text-base font-semibold text-text-primary">
                    Vol. {v.no} is waiting for its first chapter
                  </p>
                  <p className="m-0 mt-1 text-[13px] text-text-secondary">
                    No chapters in this volume yet.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Btn
                    icon="plus"
                    onClick={() => app.setModal({ t: 'addChapter', pid: proj.id, vol: v.no })}
                  >
                    Add Chapter
                  </Btn>
                  <span className="text-xs font-semibold text-text-secondary">OR</span>
                  <Btn
                    icon="layers"
                    cls="soft"
                    onClick={() => app.setModal({ t: 'addVolume', pid: proj.id })}
                  >
                    New Volume
                  </Btn>
                </div>
              </div>
            ) : (
              <table className="w-full border-separate border-spacing-0 rounded-lg border border-border">
                <thead className="bg-card-background">
                  <tr>
                    {['Chapter', 'Pipeline'].map((h) => (
                      <th key={h} className={th}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visible.map((c) => (
                    <tr
                      key={c.id}
                      tabIndex={0}
                      className="cursor-pointer hover:bg-primary/10"
                      onClick={() => openChapter(c)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && e.target === e.currentTarget) openChapter(c);
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setMenu({ cid: c.id, pos: { top: e.clientY, left: e.clientX } });
                      }}
                    >
                      <td className={td}>
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-card-background px-1.5 font-mono text-xs font-semibold">
                            {c.no}
                          </span>
                          {c.title && <span>{c.title}</span>}
                        </div>
                      </td>
                      <td className={td}>
                        <PipPips
                          ch={c}
                          onOpen={(k) =>
                            app.go({ view: 'chapter', pid: proj.id, cid: c.id, stage: k, pi: 0 })
                          }
                          onLocked={(n) => app.toast(`Finish ${n} before moving on`, 'warn')}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        );
      })}
      {proj.volumes.every((v) => proj.chapters.some((c) => c.vol === v.no)) && (
        <div className="mt-6 flex justify-center">
          <Btn
            icon="layers"
            cls="soft"
            onClick={() => app.setModal({ t: 'addVolume', pid: proj.id })}
          >
            New Volume
          </Btn>
        </div>
      )}
      {/* ASSUMED: menu keeps the actions of the removed Volume and Actions columns */}
      <Dropdown
        open={!!menuChapter}
        onOpenChange={(open) => !open && setMenu(null)}
        position={menu?.pos}
        align="start"
      >
        <DropdownContent>
          {menuChapter && (
            <>
              <DropdownItem onClick={() => openChapter(menuChapter)}>Open</DropdownItem>
              <DropdownItem
                onClick={() =>
                  app.openFolder(`${proj.root}/${proj.folder}/chapters/${menuChapter.folder}`)
                }
              >
                Open chapter folder
              </DropdownItem>
              {proj.volumes
                .filter((v) => v.no !== menuChapter.vol)
                .map((v) => (
                  <DropdownItem
                    key={v.id}
                    onClick={() => {
                      app.patchChapter(proj.id, menuChapter.id, (x) => ({ ...x, vol: v.no }));
                      app.commit(`${proj.folder}/chapters/${menuChapter.folder}/chapter.json`);
                    }}
                  >
                    Move to Vol. {v.no}
                  </DropdownItem>
                ))}
            </>
          )}
        </DropdownContent>
      </Dropdown>
    </div>
  );
}
