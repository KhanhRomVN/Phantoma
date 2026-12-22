import type { StageStates } from '../pipeline/pipeline.types';

export const SCHEMA_VERSION = 1;

export type ReadingDirection = 'rtl' | 'ltr' | 'ttb';

export interface Project {
  schemaVersion: number;
  id: string;
  folder: string;
  name: string;
  authors: string[];
  links: { label: string; url: string }[];
  description: string;
  tags: string[];
  sourceLang: string;
  targetLang: string;
  direction: ReadingDirection;
  status: string;
}

export interface Volume {
  id: string;
  projectId: string;
  number: number;
  title: string;
}

export interface Chapter {
  schemaVersion: number;
  id: string;
  projectId: string;
  volumeId: string | null;
  number: number;
  title: string;
  folder: string;
  pageIds: string[];
  stages: StageStates;
  note: string;
}