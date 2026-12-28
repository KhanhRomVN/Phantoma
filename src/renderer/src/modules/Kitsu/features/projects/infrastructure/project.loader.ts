import type {
  Chapter,
  Character,
  GlossaryItem,
  LangCode,
  Project,
  ReadDir,
  SourceLang,
  StageKey,
  Stages,
} from '../../../shared/types/kitsu.types';
import { kitsuApi } from '@renderer/modules/Kitsu/shared/kitsu.api';
import { defaultPrompts } from '../../translation-context';

type ApiProject = {
  id: string;
  folder: string;
  name: string;
  authors: string[];
  links: { label: string; url: string }[];
  description: string;
  tags: string[];
  sourceLang: SourceLang;
  targetLang: LangCode;
  direction: ReadDir;
  status: string;
};
type ApiVolume = { id: string; number: number; title: string };
type ApiChapter = {
  id: string;
  volumeId: string | null;
  number: number;
  title: string;
  folder: string;
  pageIds: string[];
  stages: Record<StageKey, { status: string; progress: number }>;
  note: string;
};
type ApiGlossary = { id: string; source: string; target: string; type: string; note: string };
type ApiCharacter = Omit<Character, 'tr' | 'rels'> & {
  translatedName: string;
  relations: { characterId: string; relation: string }[];
};

const STATE: Record<string, Stages[StageKey]['s']> = {
  running: 'wip',
  done: 'done',
  skipped: 'done',
  stale: 'stale',
};

const hueOf = (id: string) => [...id].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 360, 0);

function toChapter(c: ApiChapter, volumes: ApiVolume[]): Chapter {
  const stages = Object.fromEntries(
    Object.entries(c.stages).map(([key, v]) => [
      key,
      { s: STATE[v.status] ?? 'todo', p: v.progress },
    ]),
  ) as Stages;
  return {
    id: c.id,
    no: c.number,
    title: c.title,
    folder: c.folder,
    pages: c.pageIds.length,
    seed: c.number,
    stages,
    vol: volumes.find((v) => v.id === c.volumeId)?.number ?? 1,
    cfg: null,
    note: c.note,
  };
}

async function loadProject(p: ApiProject): Promise<Project> {
  const base = `/projects/${p.id}`;
  const [volumes, chapters, glossary, characters] = await Promise.all([
    kitsuApi.get<ApiVolume[]>(`${base}/volumes`),
    kitsuApi.get<ApiChapter[]>(`${base}/chapters`),
    kitsuApi.get<ApiGlossary[]>(`${base}/glossary`),
    kitsuApi.get<ApiCharacter[]>(`${base}/characters`),
  ]);
  return {
    id: p.id,
    folder: p.folder,
    root: '',
    name: p.name,
    authors: p.authors,
    tags: p.tags,
    status: p.status,
    links: p.links.map((l) => ({ l: l.label, u: l.url })),
    desc: p.description,
    lang: p.sourceLang,
    target: p.targetLang,
    dir: p.direction,
    hue: hueOf(p.id),
    volumes: volumes.map((v) => ({ id: v.id, no: v.number, title: v.title })),
    chapters: chapters.map((c) => toChapter(c, volumes)),
    glossary: glossary.map((g): GlossaryItem => ({
      id: g.id,
      src: g.source,
      tgt: g.target,
      type: g.type,
      note: g.note,
    })),
    characters: characters.map(({ translatedName, relations, ...c }) => ({
      ...c,
      tr: translatedName,
      rels: relations.map((r) => ({ with: r.characterId, rel: r.relation })),
    })),
    covers: [],
    sources: [],
    inbox: [],
    prompts: defaultPrompts(),
    rawPolicy: { mode: 'copy', verify: true },
  };
}

export async function loadProjects(): Promise<Project[]> {
  const list = await kitsuApi.get<ApiProject[]>('/projects');
  return Promise.all(list.map(loadProject));
}
