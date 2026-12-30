/**
 * ------------------------------------------------------------------
 * Kitsu API
 * ------------------------------------------------------------------
 * Nơi duy nhất gọi API của Kitsu server, mỗi hàm là một endpoint.
 * ------------------------------------------------------------------
 */

import { ipcService } from '@renderer/services/ipc.service';
import { type KitsuHostRequest } from '@renderer/modules/Kitsu/kitsu-dependencies.types';
import { ApiService } from '@renderer/utils/http-client';
import type {
  Character,
  LangCode,
  ReadDir,
  SourceLang,
  StageKey,
} from './shared/types/kitsu.types';

const client = new ApiService(
  async () => `${(await ipcService.runtime.startKitsu()).baseUrl}/api/v1`,
  async () => ({ Authorization: `Bearer ${(await ipcService.runtime.startKitsu()).token}` }),
  15000,
  true,
);

const request = <T>(method: KitsuHostRequest['method'], path: string, body?: unknown): Promise<T> =>
  client.send<T>(method, path, body);

// ─── Types ───
export type ApiProject = {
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
export type ApiVolume = { id: string; number: number; title: string };
export type ApiCover = { volume: number; file: string; dataUrl: string; primary: boolean };
export type ApiChapter = {
  id: string;
  volumeId: string | null;
  number: number;
  title: string;
  folder: string;
  pageIds: string[];
  stages: Record<StageKey, { status: string; progress: number }>;
  note: string;
};
export type ApiGlossary = {
  id: string;
  source: string;
  target: string;
  type: string;
  note: string;
};
export type ApiCharacter = Omit<Character, 'tr' | 'rels'> & {
  translatedName: string;
  relations: { characterId: string; relation: string }[];
};

type ApiRect = { id: string; x: number; y: number; width: number; height: number; sourceText: string; translatedText: string };
export type ApiPage = {
  id: string;
  reviewed: boolean;
  regions: (ApiRect & { order: number; type: string; confidence: number; flag: string; speakerId: string | null })[];
  soundEffects: (ApiRect & { kind: string; cleaned: boolean })[];
};

// ─── Endpoints ───
export const kitsuApi = {
  fs: {
    readDir: (path: string) =>
      request<{ name: string; type: 'file' | 'folder' }[]>(
        'GET',
        `/fs/read-dir?path=${encodeURIComponent(path)}`,
      ),
  },
  projects: {
    list: () => request<ApiProject[]>('GET', '/projects'),
    create: (body: Record<string, unknown>) =>
      request<{ id: string; name: string }>('POST', '/projects', body),
  },
  volumes: {
    list: (projectId: string) => request<ApiVolume[]>('GET', `/projects/${projectId}/volumes`),
    create: (projectId: string, body: { number: number }) =>
      request<ApiVolume>('POST', `/projects/${projectId}/volumes`, body),
    update: (projectId: string, volumeId: string, body: { title: string }) =>
      request<ApiVolume>('PATCH', `/projects/${projectId}/volumes/${volumeId}`, body),
  },
  covers: {
    list: (projectId: string) => request<ApiCover[]>('GET', `/projects/${projectId}/covers`),
    import: (projectId: string, body: { path: string; volume: number }) =>
      request<null>('PATCH', `/projects/${projectId}/covers`, body),
    setPrimary: (projectId: string, volume: number) =>
      request<null>('PATCH', `/projects/${projectId}/covers/${volume}/primary`, {}),
    remove: (projectId: string, volume: number) =>
      request<null>('DELETE', `/projects/${projectId}/covers/${volume}`),
  },

  chapters: {
    list: (projectId: string) => request<ApiChapter[]>('GET', `/projects/${projectId}/chapters`),
    create: (projectId: string, body: { number: number; title: string; volumeId: string }) =>
      request<ApiChapter>('POST', `/projects/${projectId}/chapters`, body),
    remove: (projectId: string, chapterId: string) =>
      request<ApiChapter>('DELETE', `/projects/${projectId}/chapters/${chapterId}`),
    uploadRaw: async (projectId: string, chapterId: string, name: string, data: Blob) => {
      const { baseUrl, token } = await ipcService.runtime.startKitsu();
      const res = await fetch(
        `${baseUrl}/api/v1/projects/${projectId}/chapters/${chapterId}/raws/${encodeURIComponent(name)}`,
        {
          method: 'PUT',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/octet-stream' },
          body: data,
        },
      );
      if (!res.ok) throw new Error(`Upload ${name} failed (${res.status})`);
    },
    importPages: (projectId: string, chapterId: string) =>
      request<unknown>('POST', `/projects/${projectId}/chapters/${chapterId}/pages/import`),
  },
  pages: {
    list: (projectId: string, chapterId: string) =>
      request<ApiPage[]>('GET', `/projects/${projectId}/chapters/${chapterId}/pages`),
    importRaw: (projectId: string, chapterId: string) =>
      request<ApiPage[]>('POST', `/projects/${projectId}/chapters/${chapterId}/pages/import`),
    image: (projectId: string, chapterId: string, pageId: string) =>
      request<{ dataUrl: string }>('GET', `/projects/${projectId}/chapters/${chapterId}/pages/${pageId}/image`),
  },
  glossary: {
    list: (projectId: string) => request<ApiGlossary[]>('GET', `/projects/${projectId}/glossary`),
  },
  characters: {
    list: (projectId: string) =>
      request<ApiCharacter[]>('GET', `/projects/${projectId}/characters`),
  },
};
