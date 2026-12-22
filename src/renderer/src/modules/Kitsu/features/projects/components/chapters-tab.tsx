import type { KitsuApp, Project } from '../../../shared/types/kitsu.types';
import { Tip } from '../../../shared/components/overlays/tip';
import { STAGES } from '../../workspace';
import { Dd } from '../../../shared/components/inputs/dropdown';
import { Btn } from '../../../shared/components/buttons/btn';
import { chProg, firstOpen } from '../utils/chapter-progress.util';
import { PipPips } from './stage-pips';

export function ChaptersTab({ app, proj }: { app: KitsuApp; proj: Project }) {
  const th = 'px-3 py-2 text-left text-[11.5px] font-semibold text-text-secondary';
  const td = 'border-0 border-t border-solid border-border px-3 py-2';
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3.5 text-xs text-text-secondary">
          {STAGES.map((s) => (
            <span key={s.k} className="flex items-center gap-1.5">
              <i className="h-2.5 w-2.5 rounded-sm" style={{ background: s.c }} />
              {s.n}
            </span>
          ))}
          <span className="text-warn">dashed = stale</span>
        </div>
        <Btn icon="plus" cls="sm" onClick={() => app.setModal({ t: 'addVolume', pid: proj.id })}>
          Add volume
        </Btn>
      </div>
      {proj.volumes.map((v) => {
        const cs = proj.chapters.filter((c) => c.vol === v.no);
        const avg = cs.length ? Math.round(cs.reduce((a, c) => a + chProg(c), 0) / cs.length) : 0;
        return (
          <section key={v.id}>
            <div className="mb-2.5 mt-6 flex items-center gap-3">
              <h3 className="!font-sans text-base font-semibold">
                Vol. {v.no}
                {v.title ? ` · ${v.title}` : ''}
              </h3>
              <span className="text-xs text-text-secondary">
                {cs.length} ch · {avg}%
              </span>
              <div className="h-1.5 w-28 overflow-hidden rounded-full bg-text-secondary/15">
                <div className="h-full bg-primary" style={{ width: avg + '%' }} />
              </div>
            </div>
            {cs.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-3 text-text-secondary">
                No chapters in this volume yet.
              </div>
            ) : (
              <table className="w-full border-separate border-spacing-0 rounded-lg border border-border">
                <thead className="bg-card-background">
                  <tr>
                    {['Ch.', 'Title', 'Pages', 'Pipeline', 'Done', 'Volume', ''].map((h) => (
                      <th key={h} className={th}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cs.map((c) => (
                    <tr key={c.id} className="hover:bg-primary/10">
                      <td className={td}>
                        <b>{c.no}</b>{' '}
                        <span className="text-xs text-text-secondary">{c.folder}</span>
                      </td>
                      <td className={td}>
                        {c.title || <span className="text-text-secondary">Untitled</span>}
                      </td>
                      <td className={td}>{c.pages}</td>
                      <td className={td}>
                        <PipPips
                          ch={c}
                          onOpen={(k) =>
                            app.go({ view: 'chapter', pid: proj.id, cid: c.id, stage: k, pi: 0 })
                          }
                          onLocked={(n) => app.toast(`Finish ${n} before moving on`, 'warn')}
                        />
                      </td>
                      <td className={td}>{chProg(c)}%</td>
                      <td className={td}>
                        <Dd
                          label=""
                          value={String(c.vol)}
                          options={proj.volumes.map((x) => [String(x.no), `Vol. ${x.no}`] as const)}
                          onChange={(value) => {
                            app.patchChapter(proj.id, c.id, (x) => ({ ...x, vol: +value }));
                            app.commit(`${proj.folder}/chapters/${c.folder}/chapter.json`);
                          }}
                        />
                      </td>
                      <td className={`${td} whitespace-nowrap text-right`}>
                        <Tip text="Open chapter folder" side="top">
                          <Btn
                            cls="sm ghost"
                            icon="folder"
                            aria-label={`Open folder of chapter ${c.no}`}
                            onClick={() =>
                              app.openFolder(`${proj.root}/${proj.folder}/chapters/${c.folder}`)
                            }
                          />
                        </Tip>{' '}
                        <Btn
                          cls="sm"
                          onClick={() =>
                            app.go({
                              view: 'chapter',
                              pid: proj.id,
                              cid: c.id,
                              stage: STAGES[firstOpen(c)].k,
                              pi: 0,
                            })
                          }
                        >
                          Open
                        </Btn>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        );
      })}
    </div>
  );
}
