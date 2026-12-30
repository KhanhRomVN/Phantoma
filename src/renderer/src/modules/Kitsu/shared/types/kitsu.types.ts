import type { Dispatch, SetStateAction } from 'react';
import type { LANGS } from '../constants/language.constants';

export type LangCode = keyof typeof LANGS;
export type SourceLang = 'ja' | 'ko' | 'zh' | 'en';
export type ReadDir = 'rtl' | 'ltr' | 'ttb';
export type StageKey = 'normalize' | 'ocr' | 'clean' | 'translate' | 'typeset' | 'export';
export type StageState = { s: 'todo' | 'wip' | 'done' | 'stale'; p: number };
export type Stages = Record<StageKey, StageState>;

export type Chapter = {
  id: string; no: number; title: string; vol: number; folder: string; pages: number; seed: number;
  stages: Stages; cfg: any; note: string; ocrRun?: boolean;
  rawSource?: { path: string; files: number; size: string; mode: string; at: string };
};
export type Character = {
  id: string; name: string; tr: string; aliases: string[]; role: string; gender: string; age: string; look: string;
  personality: string; speech: string; pronouns: string; bio: string; notes: string;
  rels: { with: string; rel: string }[]; color: number; font: string; img?: string;
  avatar?: { src: string } | null; body?: { src: string } | null; refs?: { src: string }[];
};
export type GlossaryItem = { id: string; src: string; tgt: string; type: string; note: string };
export type Cover = { id: string; vol: number; file: string; hue: number; primary: boolean; src?: string };
export type PromptBlock = { id: string; title: string; on: boolean; text: string };
export type Prompts = { temp: number; maxTokens: number; blocks: PromptBlock[] };
export type Source = { id: string; label: string; path: string; watch: boolean; last: string };
export type InboxItem = { id: string; sid: string; name: string; files: number; size: string; at: string; status: string };
export type Project = {
  id: string; folder: string; root: string; name: string; authors: string[]; links: { l: string; u: string }[];
  desc: string; tags: string[]; lang: SourceLang; target: LangCode; dir: ReadDir; status: string; hue: number;
  locked?: boolean; volumes: { id: string; no: number; title: string }[]; covers: Cover[]; glossary: GlossaryItem[];
  chapters: Chapter[]; characters?: Character[]; prompts?: Prompts; rawPolicy?: { mode: string; verify: boolean };
  sources?: Source[]; inbox?: InboxItem[];
};

export type Bubble = {
  id: string; order: number; type: string; x: number; y: number; w: number; h: number; si: number;
  src: string; tr: string; conf: number; flag: string; panel: number; spk: string;
};
export type Sfx = { id: string; x: number; y: number; w: number; h: number; si: number; kind: string; cleaned: boolean };
export type Layer = {
  id: string; bid?: string; sid?: string; spk?: string; text: string; x: number; y: number; w: number; h: number;
  font: string; size: number; lead: number; track: number; align: string; color: string; stroke: number;
  strokeColor: string; bold: boolean; italic: boolean; rot: number; vis: boolean; kind: string; ai: boolean;
};
export type Page = {
  id: string; no: number; image?: string; src: number[]; issues: string[]; bubbles: Bubble[]; sfx: Sfx[]; strokes: any[];
  layers: Layer[]; reviewed: boolean; clean: string; versions: string[]; seed: number; hue: number; tpl: number; lang: SourceLang;
};

export type Route = {
  view: 'library' | 'project' | 'chapter'; pid?: string; cid?: string; tab?: string; stage?: StageKey; pi?: number;
};
export type Job = {
  id: string; label: string; pid: string; cid: string; stage: StageKey; pct: number;
  state: 'running' | 'done' | 'cancelled'; ms: number; after?: (pages: Page[]) => Page[]; prev: StageState;
};
export type Toast = { id: string; m: string; k: string };
export type ModalState =
  | { t: 'addProject' | 'settings' }
  | { t: 'addVolume'; pid: string }
  | { t: 'addChapter'; pid: string; prefill?: any; vol?: number }
  | { t: 'prompt'; [key: string]: any };
export type Settings = {
  filmW: number; libView: string; root: string; fonts: string; keep: string; stale: boolean; confirm: boolean;
  llm: string; key: string; inpaint: string; py: string;
};

export type KitsuApp = {
  db: Project[]; setDb: Dispatch<SetStateAction<Project[]>>;
  pages: Record<string, Page[]>; setPages: (cid: string, v: Page[] | ((prev: Page[]) => Page[])) => void;
  go: (r: Route) => void; toast: (m: string, k?: string) => void; commit: (...paths: string[]) => void;
  patchProject: (pid: string, fn: (p: Project) => Project) => void;
  patchChapter: (pid: string, cid: string, fn: (c: Chapter) => Chapter) => void;
  patchStage: (pid: string, cid: string, k: StageKey, patch: Partial<StageState>) => void;
  run: (proj: Project, ch: Chapter, stage: StageKey, label: string, ms: number, after?: Job['after']) => void;
  setModal: Dispatch<SetStateAction<ModalState | null>>; jobs: Job[]; setPop: Dispatch<SetStateAction<boolean>>;
  cancelJob: (j: Job) => void; renameFolder: (proj: Project, to: string) => Promise<void>;
  settings: Settings; setSettings: Dispatch<SetStateAction<Settings>>; openFolder: (path: string) => void;
  scanSources: (proj: Project, done?: () => void) => void; scanAll: () => void;
};
