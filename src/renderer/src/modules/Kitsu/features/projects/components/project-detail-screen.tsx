import type { KitsuApp, Project } from '../../../shared/types/kitsu.types';
import { ChaptersTab } from '..';
import { CharactersTab } from '../../translation-context';
import { GlossaryTab } from '../../translation-context';
import { PromptsTab } from '../../translation-context';
import { SourcesTab, rawNew } from '..';
import { Btn } from '../../../shared/components/buttons/btn';
import { Icon } from '../../../shared/components/icons/icon';
import { DIRS, LANGS } from '../../../shared/constants/language.constants';
import { Cover } from './cover';
import { CoversTab } from './project-covers-tab';
import { Desc } from './project-description';
import { DetailsTab } from './project-details-tab';
import { FilesTab } from './project-files-tab';

export function ProjectView({ app, proj, tab }: { app: KitsuApp; proj: Project; tab: any }) {
  const newN = rawNew(proj),
    tabs = [
      ['chapters', 'Chapters'],
      ['sources', 'Sources'],
      ['covers', 'Covers'],
      ['characters', 'Characters'],
      ['glossary', 'Glossary'],
      ['prompts', 'Prompts'],
      ['details', 'Details'],
      ['files', 'Files'],
    ];
  const pv = proj.covers.find((c: any) => c.primary) || proj.covers[0];
  const badge =
    'inline-flex items-center gap-1 rounded-[4px] bg-text-secondary/10 px-2 py-0.5 text-xs text-text-secondary';
  return (
    <div className="mx-auto max-w-7xl px-8 py-6">
      <div className="grid grid-cols-[150px_1fr] items-start gap-6">
        <div className="aspect-[300/430] overflow-hidden rounded-lg">
          <Cover p={proj} cv={pv} outline />
        </div>
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="!font-sans text-3xl font-semibold">{proj.name}</h1>
              <div className="mt-0.5 text-text-secondary">
                {[proj.authors.join(', '), proj.status].filter(Boolean).join(' · ')}
              </div>
            </div>
            <div className="flex gap-2">
              <Btn icon="folder" onClick={() => app.openFolder(proj.root + '/' + proj.folder)}>
                Open folder
              </Btn>
              <Btn
                icon="plus"
                cls="pri"
                onClick={() => app.setModal({ t: 'addChapter', pid: proj.id })}
              >
                Add chapter
              </Btn>
            </div>
          </div>
          <Desc text={proj.desc} />
          <div className="flex flex-wrap gap-1.5">
            {proj.tags.map((t) => (
              <span key={t} className={badge}>
                {t}
              </span>
            ))}
            <span className={badge}>
              {LANGS[proj.lang].n} → {LANGS[proj.target].n}
            </span>
            <span className={badge}>{DIRS[proj.dir].split(' (')[0]}</span>
            <span className={badge}>
              <Icon n="folder" s={12} /> {[proj.root, proj.folder].filter(Boolean).join('/')}
            </span>
            {proj.links.map((l, i) => (
              <span key={i} className={badge}>
                <Icon n="link" s={12} /> {l.l}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="mb-5 mt-4 flex gap-1 border-b border-border" role="tablist">
        {tabs.map(([k, t]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            className={`-mb-px cursor-pointer border-0 border-b-2 border-solid bg-transparent px-3.5 py-2 ${tab === k ? 'border-primary text-text-primary' : 'border-transparent text-text-secondary'}`}
            onClick={() => app.go({ view: 'project', pid: proj.id, tab: k })}
          >
            {t}
            {k === 'sources' && newN > 0 && (
              <span className={`${badge} ml-1.5 text-warn`}>{newN}</span>
            )}
          </button>
        ))}
      </div>
      {tab === 'chapters' && <ChaptersTab app={app} proj={proj} />}
      {tab === 'sources' && <SourcesTab app={app} proj={proj} />}
      {tab === 'covers' && <CoversTab app={app} proj={proj} />}
      {tab === 'characters' && <CharactersTab app={app} proj={proj} />}
      {tab === 'glossary' && <GlossaryTab app={app} proj={proj} />}
      {tab === 'prompts' && <PromptsTab app={app} proj={proj} />}
      {tab === 'details' && <DetailsTab app={app} proj={proj} key={proj.id + proj.folder} />}
      {tab === 'files' && <FilesTab app={app} proj={proj} />}
    </div>
  );
}
