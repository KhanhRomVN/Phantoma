/**
 * ------------------------------------------------------------------
 * Profile API
 * ------------------------------------------------------------------
 * Nơi duy nhất gọi API của Profile server, mỗi hàm là một endpoint.
 * ------------------------------------------------------------------
 */

import { createApiClient } from '@renderer/utils/http-client';
import { resolveServiceBaseUrl } from '@renderer/utils/resolve-service-base-url';
import {
  type BrowsingEntry,
  type DeviceActivity,
  type NetworkFootprint,
  type ScriptRun,
  type BrowserKind,
  type FolderInfo,
  type ForkUpdateInfo,
  type LaunchInput,
  type RunningBrowser,
  type SavedPassword,
  type ImportJob,
  type Profile,
  type ProfileInput,
  type TransferJob,
  type TransferOutcome,
  type TransferPlanItem,
  type SavedQueryInput,
  type SavedQueryRecord,
  type ServiceLink,
  type ServiceLinkInput,
  type ServiceTemplate,
  type ServiceTemplateInput,
  type BrowserSession,
  type SessionFootprint,
  type ProfileSource,
  type SourceInput,
  type ImportFileResult,
  type ImportFolderPreview,
  type SourcePreview,
} from '@renderer/modules/Profile/shared/types';
import { type IpInfo } from '@renderer/services/ip-lookup.service';

// ─── profile.service.ts ───
const SERVICE_NAME = 'profile';

export const profileHttp = createApiClient(SERVICE_NAME);
const coreHttp = createApiClient('gateway');

// ─── service-base-url.ts ───
export const getProfileServiceUrl = (): Promise<string> => resolveServiceBaseUrl('profile');

// ─── activity.api.ts ───
function childApi<T, I>(parent: string, collection: string) {
  return {
    list: (profileId: string) =>
      profileHttp.send<T[]>('GET', `/profiles/${profileId}/${collection}`),
    create: (profileId: string, input: I) =>
      profileHttp.send<T>('POST', `/profiles/${profileId}/${collection}`, input),
    update: (id: string, input: Partial<I>) =>
      profileHttp.send<T>('PUT', `/${collection}/${id}`, input),
    remove: (id: string) =>
      profileHttp.send<{ deleted: boolean }>('DELETE', `/${collection}/${id}`),
    parent,
  };
}

export const footprintsApi = childApi<NetworkFootprint, Partial<NetworkFootprint> & { ip: string }>(
  'profiles',
  'footprints',
);
export const activityApi = childApi<BrowsingEntry, Partial<BrowsingEntry> & { url: string }>(
  'profiles',
  'activity',
);
export const scriptsApi = childApi<ScriptRun, Partial<ScriptRun> & { scriptName: string }>(
  'profiles',
  'scripts',
);
export const devicesApi = childApi<DeviceActivity, Partial<DeviceActivity> & { device: string }>(
  'profiles',
  'devices',
);

// ─── browser.api.ts ───
const browserQuery = (browser?: BrowserKind): string => (browser ? `?browser=${browser}` : '');

export const browserApi = {
  executables: () =>
    profileHttp.send<{ kind: BrowserKind; path: string | null }[]>('GET', '/browser/executables'),
  forks: () =>
    profileHttp.send<
      {
        id: string;
        name: string;
        desc: string;
        badge: string;
        tone: string;
        url: string;
        version: string | null;
        path: string | null;
        installed: boolean;
      }[]
    >('GET', '/browser/forks'),
  updates: () => coreHttp.send<ForkUpdateInfo[]>('GET', '/browser/updates'),
  checkUpdates: () => coreHttp.send<ForkUpdateInfo[]>('POST', '/browser/updates/check'),
  installFork: (id: string, version?: string) =>
    coreHttp.send<ForkUpdateInfo>(
      'POST',
      `/browser/updates/${id}/install`,
      version ? { version } : {},
    ),
  running: () => profileHttp.send<RunningBrowser[]>('GET', '/browser/running'),
  launch: (profileId: string, input: LaunchInput) =>
    profileHttp.send<RunningBrowser>('POST', `/profiles/${profileId}/launch`, input),
  stop: (profileId: string) =>
    profileHttp.send<RunningBrowser>('POST', `/profiles/${profileId}/stop`),
  folder: (profileId: string) =>
    profileHttp.send<FolderInfo>('GET', `/profiles/${profileId}/folder`),

  avatar: (profileId: string, browser?: BrowserKind) =>
    profileHttp.send<{ avatar: string | null }>(
      'GET',
      `/profiles/${profileId}/avatar${browserQuery(browser)}`,
    ),
  googleLogin: (profileId: string, browser?: BrowserKind) =>
    profileHttp.send<{ loggedIn: boolean; reason: string }>(
      'GET',
      `/profiles/${profileId}/google-login${browserQuery(browser)}`,
    ),
  savedLogins: (profileId: string, browser?: BrowserKind) =>
    profileHttp.send<{ url: string; name: string; username: string }[]>(
      'GET',
      `/profiles/${profileId}/saved-logins${browserQuery(browser)}`,
    ),
  history: (profileId: string, date?: string) =>
    profileHttp.send<{ url: string; title: string; time: number; visits: number }[]>(
      'GET',
      `/profiles/${profileId}/history${date ? `?date=${encodeURIComponent(date)}` : ''}`,
    ),
  passwords: {
    list: (profileId: string) =>
      profileHttp.send<SavedPassword[]>('GET', `/profiles/${profileId}/passwords`),
    add: (profileId: string, input: Omit<SavedPassword, 'id'>) =>
      profileHttp.send<SavedPassword>('POST', `/profiles/${profileId}/passwords`, input),
    update: (profileId: string, id: string, input: Omit<SavedPassword, 'id'>) =>
      profileHttp.send<{ updated: boolean }>(
        'PUT',
        `/profiles/${profileId}/passwords/${id}`,
        input,
      ),
    remove: (profileId: string, id: string) =>
      profileHttp.send<{ deleted: boolean }>('DELETE', `/profiles/${profileId}/passwords/${id}`),
  },
};

// ─── profiles.api.ts ───
export const profilesApi = {
  list: (opts: { sourceId?: string; full?: boolean } = {}) => {
    const q = new URLSearchParams();
    if (opts.sourceId) q.set('sourceId', opts.sourceId);
    if (opts.full) q.set('full', 'true');
    const qs = q.toString();
    return profileHttp.send<Profile[]>('GET', `/profiles${qs ? `?${qs}` : ''}`);
  },
  get: (id: string) => profileHttp.send<Profile>('GET', `/profiles/${id}?full=true`),
  create: (input: ProfileInput & { sourceId: string; email: string }) =>
    profileHttp.send<Profile>('POST', '/profiles', input),
  createMany: (profiles: (ProfileInput & { sourceId: string; email: string })[]) =>
    profileHttp.send<Profile[]>('POST', '/profiles/bulk', { profiles }),
  update: (id: string, input: ProfileInput) =>
    profileHttp.send<Profile>('PUT', `/profiles/${id}`, input),
  remove: (id: string) => profileHttp.send<{ deleted: boolean }>('DELETE', `/profiles/${id}`),
  removeMany: (ids: string[]) =>
    profileHttp.send<{ deleted: number }>('POST', '/profiles/bulk-delete', { ids }),
  updateMany: (target: { ids: string[] } | { where: { group: string } }, patch: ProfileInput) =>
    profileHttp.send<{ updated: number }>('POST', '/profiles/bulk-update', { ...target, patch }),
  transfer: (input: {
    ids: string[];
    targetId: string;
    mode: 'move' | 'duplicate';
    policy: string;
    policies?: Record<string, string>;
  }) => profileHttp.send<TransferOutcome>('POST', '/profiles/transfer', input),
  transferPreview: (ids: string[], targetId: string) =>
    profileHttp.send<TransferPlanItem[]>('POST', '/profiles/transfer/preview', { ids, targetId }),
  transferJob: {
    start: (input: {
      ids: string[];
      targetId: string;
      mode: 'move' | 'duplicate';
      policy: string;
      policies?: Record<string, string>;
    }) => profileHttp.send<TransferJob>('POST', '/profiles/transfer/jobs', input),
    get: (id: string) => profileHttp.send<TransferJob>('GET', `/profiles/transfer/jobs/${id}`),
    cancel: (id: string) =>
      profileHttp.send<TransferJob>('POST', `/profiles/transfer/jobs/${id}/cancel`),
  },
  importJob: {
    start: (input: { path: string; targetId: string; folders: string[] }) =>
      profileHttp.send<ImportJob>('POST', '/profiles/import/jobs', input),
    get: (id: string) => profileHttp.send<ImportJob>('GET', `/profiles/import/jobs/${id}`),
    cancel: (id: string) =>
      profileHttp.send<ImportJob>('POST', `/profiles/import/jobs/${id}/cancel`),
  },
  openFolder: (id: string) =>
    profileHttp.send<{ path: string }>('POST', `/profiles/${id}/open-folder`),
};

// ─── queries.api.ts ───
export const queriesApi = {
  list: () => profileHttp.send<SavedQueryRecord[]>('GET', '/queries'),
  create: (input: SavedQueryInput) => profileHttp.send<SavedQueryRecord>('POST', '/queries', input),
  update: (id: string, input: Partial<SavedQueryInput>) =>
    profileHttp.send<SavedQueryRecord>('PUT', `/queries/${id}`, input),
  remove: (id: string) => profileHttp.send<{ deleted: boolean }>('DELETE', `/queries/${id}`),
};

// ─── security.api.ts ───
export const securityApi = {
  passwordReuse: (password: string) =>
    profileHttp.send<{ count: number }>('POST', '/passwords/reuse', { password }),
};

// ─── service-emails.api.ts ───
export const serviceEmailsApi = {
  list: (profileId: string) =>
    profileHttp.send<ServiceLink[]>('GET', `/profiles/${profileId}/service-emails`),
  create: (profileId: string, input: ServiceLinkInput) =>
    profileHttp.send<ServiceLink>('POST', `/profiles/${profileId}/service-emails`, input),
  update: (profileId: string, id: string, input: Partial<ServiceLinkInput>) =>
    profileHttp.send<ServiceLink>('PUT', `/profiles/${profileId}/service-emails/${id}`, input),
  remove: (profileId: string, id: string) =>
    profileHttp.send<{ deleted: boolean }>('DELETE', `/profiles/${profileId}/service-emails/${id}`),
};

// ─── services.api.ts ───
export const servicesApi = {
  list: () => profileHttp.send<ServiceTemplate[]>('GET', '/services'),
  create: (input: ServiceTemplateInput) =>
    profileHttp.send<ServiceTemplate>('POST', '/services', input),
  update: (id: string, input: Partial<ServiceTemplateInput>) =>
    profileHttp.send<ServiceTemplate>('PUT', `/services/${id}`, input),
  remove: (id: string) => profileHttp.send<{ deleted: boolean }>('DELETE', `/services/${id}`),
};

// ─── sessions.api.ts ───
export const sessionsApi = {
  list: (profileId: string) =>
    profileHttp.send<BrowserSession[]>('GET', `/profiles/${profileId}/sessions`),
  start: (
    profileId: string,
    input: { browser: BrowserKind; ip?: IpInfo | null; footprint?: SessionFootprint | null },
  ) => profileHttp.send<BrowserSession>('POST', `/profiles/${profileId}/sessions`, input),
  update: (
    profileId: string,
    id: string,
    input: { ip?: IpInfo | null; footprint?: SessionFootprint | null },
  ) => profileHttp.send<BrowserSession>('PUT', `/profiles/${profileId}/sessions/${id}`, input),
  end: (profileId: string, id: string) =>
    profileHttp.send<BrowserSession>('POST', `/profiles/${profileId}/sessions/${id}/end`),
  remove: (profileId: string, id: string) =>
    profileHttp.send<{ deleted: boolean }>('DELETE', `/profiles/${profileId}/sessions/${id}`),
};

// ─── sources.api.ts ───
export const sourcesApi = {
  list: () => profileHttp.send<ProfileSource[]>('GET', '/sources'),
  create: (input: SourceInput & { name: string }) =>
    profileHttp.send<ProfileSource>('POST', '/sources', input),
  update: (id: string, input: SourceInput) =>
    profileHttp.send<ProfileSource>('PUT', `/sources/${id}`, input),
  remove: (id: string) => profileHttp.send<{ deleted: boolean }>('DELETE', `/sources/${id}`),
  import: (input: { name?: string; location: string }) =>
    profileHttp.send<ProfileSource>('POST', '/sources/import', input),
  sync: (id: string) =>
    profileHttp.send<{ found: number; created: number; skipped: number }>(
      'POST',
      `/sources/${id}/sync`,
    ),
};

// ─── system.api.ts ───
export const checkHealth = async (): Promise<boolean> => {
  try {
    const res = await fetch(`${await getProfileServiceUrl()}/health`);
    return res.ok;
  } catch {
    return false;
  }
};

export const systemApi = {
  validateFolder: (path: string) =>
    profileHttp.send<{ valid: boolean; reason?: string }>('POST', '/system/validate-folder', {
      path,
    }),
  previewSource: (path: string) =>
    profileHttp.send<SourcePreview>('POST', '/system/preview-source', { path }),
  previewImportFolder: (path: string) =>
    profileHttp.send<ImportFolderPreview>('POST', '/system/preview-import-folder', { path }),
  readImportFile: (path: string) =>
    profileHttp.send<ImportFileResult>('POST', '/system/read-import-file', { path }),
  deviceFingerprint: () =>
    profileHttp.send<{
      family: 'windows' | 'macos' | 'linux';
      os: string;
      browser: string;
      gpu: string;
      cores: number;
      memory: number;
      lang: string;
      tz: string;
      cc: string;
    }>('GET', '/system/device-fingerprint'),
  syncSources: (sourceId?: string) =>
    profileHttp.send<{ sourceId: string; found: number; created: number; skipped: number }[]>(
      'POST',
      `/sources/sync${sourceId ? `?sourceId=${encodeURIComponent(sourceId)}` : ''}`,
    ),
};

// ─── profile.api.ts ───
export const profileApi = {
  health: checkHealth,
  sources: sourcesApi,
  profiles: profilesApi,
  system: { ...systemApi, ...securityApi },
  services: servicesApi,
  serviceEmails: serviceEmailsApi,
  sessions: sessionsApi,
  queries: queriesApi,
  footprints: footprintsApi,
  activity: activityApi,
  scripts: scriptsApi,
  devices: devicesApi,
  browser: browserApi,
};
