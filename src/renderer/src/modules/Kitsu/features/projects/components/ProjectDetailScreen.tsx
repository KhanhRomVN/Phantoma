import type { KitsuApp, Project } from '../../../shared/types/kitsu.types';
import { ChaptersTab } from '..';
import { CharactersTab } from '../../translation-context';
import { GlossaryTab } from '../../translation-context';
import { PromptsTab } from '../../translation-context';
import { SourcesTab, rawNew } from '..';
import { ProjectHeader } from './ProjectHeader';
import { TabHeader } from '../../../shared/components/layout/TabHeader';
import { CoversTab } from './ProjectCoversTab';
import { DetailsTab } from './ProjectDetailsTab';
import { FilesTab } from './ProjectFilesTab';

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
  const badge =
    'inline-flex items-center gap-1 rounded-[4px] bg-text-secondary/10 px-2 py-0.5 text-xs text-text-secondary';
  return (
    <div className="mx-auto max-w-7xl px-8 py-6">
      <div className="mb-5">
        <ProjectHeader app={app} proj={proj}>
          <div className="mt-3 flex flex-wrap gap-1 border-b border-border" role="tablist">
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
                {k === 'chapters' && <span className={`${badge} ml-1.5`}>{proj.chapters.length}</span>}
                {k === 'sources' && newN > 0 && (
                  <span className={`${badge} ml-1.5 text-warn`}>{newN}</span>
                )}
              </button>
            ))}
          </div>
        </ProjectHeader>
      </div>
      {tab === 'chapters' && <ChaptersTab app={app} proj={proj} />}
      {tab === 'sources' && <SourcesTab app={app} proj={proj} />}
      {tab === 'covers' && <CoversTab app={app} proj={proj} />}
      {tab === 'characters' && (
        <>
          <TabHeader
            title="Characters"
            desc="The cast of this project."
            hint="Character info is used by OCR, Translate and Typeset."
          />
          <CharactersTab app={app} proj={proj} />
        </>
      )}
      {tab === 'glossary' && <GlossaryTab app={app} proj={proj} />}
      {tab === 'prompts' && <PromptsTab app={app} proj={proj} />}
      {tab === 'details' && (
        <>
          <TabHeader
            title="Details"
            desc="Project name, authors, languages and links."
            hint="Saved to project.json in the project folder."
          />
          <DetailsTab app={app} proj={proj} key={proj.id + proj.folder} />
        </>
      )}
      {tab === 'files' && (
        <>
          <TabHeader
            title="Files"
            desc="Data files of this project."
            hint="Preview of each JSON file and the recent writes."
          />
          <FilesTab app={app} proj={proj} />
        </>
      )}
    </div>
  );
}
