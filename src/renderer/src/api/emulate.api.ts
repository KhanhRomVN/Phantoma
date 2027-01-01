/**
 * ------------------------------------------------------------------
 * Emulate API
 * ------------------------------------------------------------------
 * Nơi duy nhất gọi API của Emulate server, mỗi hàm là một endpoint.
 * ------------------------------------------------------------------
 */

import { resolveServiceBaseUrl } from '@renderer/utils/resolve-service-base-url';
import { ApiService } from '@renderer/utils/http-client';
import { type TargetTab } from '@renderer/modules/Emulate/features/targets/types/target.types';
import { type ApiResponse } from '@renderer/types/api';
import {
  type TargetDTO,
  type CreateTargetDTO,
  type UpdateTargetDTO,
  type TargetFilterDTO,
  type CreateTargetFilterDTO,
  type FuzzerRequest,
  type CreateFuzzerRequestInput,
  type UpdateFuzzerRequestInput,
  type FuzzerPayload,
  type UpsertFuzzerPayloadInput,
  type FuzzerHistory,
  type CreateFuzzerHistoryInput,
  type FuzzerHistoryRun,
  type CreateFuzzerHistoryRunInput,
  type SaveHistoryInput,
} from '@renderer/modules/Emulate/shared/dto/emulate.dto';
import { type DiscoveredApp } from '@renderer/modules/Emulate/features/targets/types/apps.types';

// ─── service-base-url.ts ───
export const getEmulateServiceUrl = (): Promise<string> => resolveServiceBaseUrl('emulate');

// ─── emulate-api.service.ts ───
// Report types
export interface ReportDTO {
  id: string;
  emulate_target_id: string;
  title: string;
  file_path: string;
  content: string;
  created_at: number;
  updated_at: number;
}

export interface CreateReportDTO {
  emulate_target_id: string;
  title?: string;
  file_path?: string;
  content: string;
}

export interface UpdateReportDTO {
  title?: string;
  file_path?: string;
  content?: string;
}

// Re-export cho các consumer bên ngoài
export type {
  TargetDTO,
  CreateTargetDTO,
  UpdateTargetDTO,
  TargetFilterDTO,
  CreateTargetFilterDTO,
  FuzzerRequest,
  CreateFuzzerRequestInput,
  UpdateFuzzerRequestInput,
  FuzzerPayload,
  UpsertFuzzerPayloadInput,
  FuzzerHistory,
  CreateFuzzerHistoryInput,
  FuzzerHistoryRun,
  CreateFuzzerHistoryRunInput,
  SaveHistoryInput,
};

// Server lưu platform dạng website/application/terminal; UI vẫn dùng web/pc/cli.
const PLATFORM_FROM_API: Record<string, string> = {
  website: 'web',
  application: 'pc',
  terminal: 'cli',
};
const PLATFORM_TO_API: Record<string, string> = {
  web: 'website',
  pc: 'application',
  cli: 'terminal',
};
const platformFromApi = (p?: string | null): string | undefined =>
  p ? (PLATFORM_FROM_API[p] ?? p) : undefined;
const platformToApi = (p?: string | null): string | null => (p ? (PLATFORM_TO_API[p] ?? p) : null);

/** Map TargetDTO (snake_case) → TargetTab (camelCase) dùng trong UI. */
function toTargetTab(dto: TargetDTO): TargetTab {
  return {
    id: dto.id,
    title: dto.title,
    url: dto.url ?? undefined,
    icon: dto.icon ?? undefined,
    favicon: dto.icon ?? undefined,
    platform: platformFromApi(dto.platform) as TargetTab['platform'],
    executablePath: dto.executable_path ?? undefined,
    startupArgs: dto.startup_args ?? undefined,
    environment: dto.environment ?? undefined,
    workspacePath: dto.workspace_path ?? undefined,
  };
}

/** Map TargetTab (camelCase) → CreateTargetDTO (snake_case) để gửi lên API. */
function toCreateDTO(target: TargetTab): CreateTargetDTO {
  return {
    id: target.id,
    title: target.title,
    url: target.url ?? undefined,
    icon: target.icon ?? undefined,
    platform: platformToApi(target.platform) ?? undefined,
    executable_path: target.executablePath ?? undefined,
    startup_args: target.startupArgs ?? undefined,
    environment: target.environment ?? undefined,
    workspace_path: target.workspacePath ?? undefined,
  };
}

/** Map Partial<TargetTab> → UpdateTargetDTO, chỉ gửi các field có thay đổi. */
function toUpdateDTO(target: Partial<TargetTab>): UpdateTargetDTO {
  const dto: UpdateTargetDTO = {};
  if (target.title !== undefined) dto.title = target.title;
  if (target.url !== undefined) dto.url = target.url ?? null;
  if (target.icon !== undefined) dto.icon = target.icon ?? null;
  if (target.platform !== undefined) dto.platform = platformToApi(target.platform);
  if (target.executablePath !== undefined) dto.executable_path = target.executablePath ?? null;
  if (target.startupArgs !== undefined) dto.startup_args = target.startupArgs ?? null;
  if (target.environment !== undefined) dto.environment = target.environment ?? null;
  if (target.workspacePath !== undefined) dto.workspace_path = target.workspacePath ?? null;
  return dto;
}

class EmulateApiService {
  private _client: ApiService;

  constructor() {
    this._client = this.createClient();
  }

  private createClient(): ApiService {
    return new ApiService(() => getEmulateServiceUrl());
  }

  public get client(): ApiService {
    return this._client;
  }

  // ── Private Helpers ────────────────────────────────────────────

  /** Build base path cho fuzzer endpoints của một target. */
  private basePath(targetId: string): string {
    return `/api/v1/targets/${encodeURIComponent(targetId)}/fuzzers`;
  }

  /** Wrap async API call thành ApiResponse, bắt lỗi và trả về error message. */
  private async wrap<T>(fn: () => Promise<T>): Promise<ApiResponse<T>> {
    try {
      const data = await fn();
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  // ===================================================================
  // Targets
  // ===================================================================

  /** Lấy toàn bộ danh sách emulate target. */
  async getTargets(): Promise<TargetDTO[]> {
    return this._client.request<TargetDTO[]>('/api/v1/targets');
  }

  /** Lấy một target theo id. */
  async getTarget(id: string): Promise<TargetDTO> {
    return this._client.request<TargetDTO>(`/api/v1/targets/${encodeURIComponent(id)}`);
  }

  /** Tạo target mới. */
  async createTarget(input: CreateTargetDTO): Promise<TargetDTO> {
    return this._client.request<TargetDTO>('/api/v1/targets', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  /** Cập nhật target theo id. */
  async updateTarget(id: string, input: UpdateTargetDTO): Promise<TargetDTO> {
    return this._client.request<TargetDTO>(`/api/v1/targets/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  }

  /** Lấy danh sách capture methods hỗ trợ cho một platform. */
  async getCaptureMethods(
    platform: 'web' | 'pc' | 'android' | 'cli',
  ): Promise<{ platform: string; methods: any[] }> {
    try {
      const res = await this._client.request<{ platform: string; methods: any[] }>(
        `/api/v1/capture-methods/${platform}`,
      );
      return res;
    } catch (err) {
      console.error(`[EmulateApiService] Failed to call capture-methods API:`, err);
      throw err;
    }
  }

  /** Xóa target theo id, trả về true nếu thành công. */
  async deleteTarget(id: string): Promise<boolean> {
    const result = await this._client.request<{ deleted: boolean }>(
      `/api/v1/targets/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
    return result?.deleted ?? false;
  }

  /** Cập nhật timestamp last_used của target (gọi khi user mở target). */
  async updateLastUsed(id: string): Promise<boolean> {
    const result = await this._client.request<{ success: boolean }>(
      `/api/v1/targets/${encodeURIComponent(id)}/use`,
      { method: 'POST' },
    );
    return result?.success ?? false;
  }

  // ===================================================================
  // Filter
  // ===================================================================

  /** Lấy bộ lọc hiện tại của target, trả về null nếu chưa có. */
  async getFilter(targetId: string): Promise<TargetFilterDTO | null> {
    try {
      return await this._client.request<TargetFilterDTO>(
        `/api/v1/targets/${encodeURIComponent(targetId)}/filter`,
      );
    } catch {
      return null;
    }
  }

  /** Lưu hoặc cập nhật bộ lọc cho target. */
  async saveFilter(targetId: string, input: CreateTargetFilterDTO): Promise<TargetFilterDTO> {
    return this._client.request<TargetFilterDTO>(
      `/api/v1/targets/${encodeURIComponent(targetId)}/filter`,
      { method: 'PUT', body: JSON.stringify(input) },
    );
  }

  /** Xóa bộ lọc của target. */
  async deleteFilter(targetId: string): Promise<boolean> {
    const result = await this._client.request<{ deleted: boolean }>(
      `/api/v1/targets/${encodeURIComponent(targetId)}/filter`,
      { method: 'DELETE' },
    );
    return result?.deleted ?? false;
  }

  // ===================================================================
  // Fuzzer - Requests
  // ===================================================================

  /** Lấy danh sách fuzzer request của target. */
  async listRequests(targetId: string): Promise<ApiResponse<FuzzerRequest[]>> {
    return this.wrap(() =>
      this._client.request<FuzzerRequest[]>(`${this.basePath(targetId)}/requests`),
    );
  }

  /** Lấy một fuzzer request theo id. */
  async getRequest(targetId: string, requestId: string): Promise<ApiResponse<FuzzerRequest>> {
    return this.wrap(() =>
      this._client.request<FuzzerRequest>(`${this.basePath(targetId)}/requests/${requestId}`),
    );
  }

  /** Tạo fuzzer request mới cho target. */
  async createRequest(
    targetId: string,
    input: CreateFuzzerRequestInput,
  ): Promise<ApiResponse<FuzzerRequest>> {
    return this.wrap(() =>
      this._client.request<FuzzerRequest>(`${this.basePath(targetId)}/requests`, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    );
  }

  /** Cập nhật fuzzer request. */
  async updateRequest(
    targetId: string,
    requestId: string,
    input: UpdateFuzzerRequestInput,
  ): Promise<ApiResponse<FuzzerRequest>> {
    return this.wrap(() =>
      this._client.request<FuzzerRequest>(`${this.basePath(targetId)}/requests/${requestId}`, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    );
  }

  /** Xóa fuzzer request. */
  async deleteRequest(
    targetId: string,
    requestId: string,
  ): Promise<ApiResponse<{ deleted: boolean }>> {
    return this.wrap(() =>
      this._client.request<{ deleted: boolean }>(
        `${this.basePath(targetId)}/requests/${requestId}`,
        {
          method: 'DELETE',
        },
      ),
    );
  }

  // ===================================================================
  // Fuzzer - Payloads
  // ===================================================================

  /** Lấy danh sách payload của một fuzzer request. */
  async listPayloads(targetId: string, requestId: string): Promise<ApiResponse<FuzzerPayload[]>> {
    return this.wrap(() =>
      this._client.request<FuzzerPayload[]>(
        `${this.basePath(targetId)}/requests/${requestId}/payloads`,
      ),
    );
  }

  /** Tạo mới hoặc cập nhật payload (upsert theo name). */
  async upsertPayload(
    targetId: string,
    requestId: string,
    input: UpsertFuzzerPayloadInput,
  ): Promise<ApiResponse<FuzzerPayload>> {
    return this.wrap(() =>
      this._client.request<FuzzerPayload>(
        `${this.basePath(targetId)}/requests/${requestId}/payloads`,
        { method: 'PUT', body: JSON.stringify(input) },
      ),
    );
  }

  /** Xóa payload theo id. */
  async deletePayload(
    targetId: string,
    requestId: string,
    payloadId: string,
  ): Promise<ApiResponse<{ deleted: boolean }>> {
    return this.wrap(() =>
      this._client.request<{ deleted: boolean }>(
        `${this.basePath(targetId)}/requests/${requestId}/payloads/${payloadId}`,
        { method: 'DELETE' },
      ),
    );
  }

  // ===================================================================
  // Fuzzer - History
  // ===================================================================

  /** Lấy toàn bộ lịch sử fuzzer của target. */
  async listHistoryByTarget(targetId: string): Promise<ApiResponse<FuzzerHistory[]>> {
    return this.wrap(() =>
      this._client.request<FuzzerHistory[]>(`${this.basePath(targetId)}/history`),
    );
  }

  /** Lấy lịch sử fuzzer của một request cụ thể. */
  async listHistoryByRequest(
    targetId: string,
    requestId: string,
  ): Promise<ApiResponse<FuzzerHistory[]>> {
    return this.wrap(() =>
      this._client.request<FuzzerHistory[]>(
        `${this.basePath(targetId)}/requests/${requestId}/history`,
      ),
    );
  }

  /** Lưu lịch sử chạy fuzzer (gồm history record + danh sách runs). */
  async saveHistory(
    targetId: string,
    requestId: string,
    input: SaveHistoryInput,
  ): Promise<ApiResponse<FuzzerHistory>> {
    return this.wrap(() =>
      this._client.request<FuzzerHistory>(
        `${this.basePath(targetId)}/requests/${requestId}/history`,
        { method: 'POST', body: JSON.stringify(input) },
      ),
    );
  }

  /** Lấy chi tiết từng run của một history record. */
  async getHistoryRuns(
    targetId: string,
    historyId: string,
  ): Promise<ApiResponse<FuzzerHistoryRun[]>> {
    return this.wrap(() =>
      this._client.request<FuzzerHistoryRun[]>(
        `${this.basePath(targetId)}/history/${historyId}/runs`,
      ),
    );
  }

  /** Xóa một history record. */
  async deleteHistory(
    targetId: string,
    historyId: string,
  ): Promise<ApiResponse<{ deleted: boolean }>> {
    return this.wrap(() =>
      this._client.request<{ deleted: boolean }>(
        `${this.basePath(targetId)}/history/${historyId}`,
        {
          method: 'DELETE',
        },
      ),
    );
  }

  // ===================================================================
  // Reports
  // ===================================================================

  /** Lấy danh sách report của target. */
  async listReports(targetId: string): Promise<ApiResponse<ReportDTO[]>> {
    return this.wrap(() =>
      this._client.request<ReportDTO[]>(`/api/v1/targets/${encodeURIComponent(targetId)}/reports`),
    );
  }

  /** Lấy một report theo id. */
  async getReport(targetId: string, reportId: string): Promise<ApiResponse<ReportDTO>> {
    return this.wrap(() =>
      this._client.request<ReportDTO>(
        `/api/v1/targets/${encodeURIComponent(targetId)}/reports/${reportId}`,
      ),
    );
  }

  /** Tạo report mới cho target. */
  async createReport(targetId: string, input: CreateReportDTO): Promise<ApiResponse<ReportDTO>> {
    return this.wrap(() =>
      this._client.request<ReportDTO>(`/api/v1/targets/${encodeURIComponent(targetId)}/reports`, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    );
  }

  /** Cập nhật report. */
  async updateReport(
    targetId: string,
    reportId: string,
    input: UpdateReportDTO,
  ): Promise<ApiResponse<ReportDTO>> {
    return this.wrap(() =>
      this._client.request<ReportDTO>(
        `/api/v1/targets/${encodeURIComponent(targetId)}/reports/${reportId}`,
        { method: 'PUT', body: JSON.stringify(input) },
      ),
    );
  }

  /** Xóa report. */
  async deleteReport(
    targetId: string,
    reportId: string,
  ): Promise<ApiResponse<{ deleted: boolean }>> {
    return this.wrap(() =>
      this._client.request<{ deleted: boolean }>(
        `/api/v1/targets/${encodeURIComponent(targetId)}/reports/${reportId}`,
        { method: 'DELETE' },
      ),
    );
  }
}

class DataService {
  private static instance: DataService;

  private constructor() {}

  /** Lấy singleton instance của DataService. */
  static getInstance(): DataService {
    if (!DataService.instance) {
      DataService.instance = new DataService();
    }
    return DataService.instance;
  }

  // === Target CRUD ===

  /** Lấy toàn bộ target, map DTO → TargetTab. */
  async getTargets(): Promise<TargetTab[]> {
    const dtos = await emulateApi.getTargets();
    return dtos.map(toTargetTab);
  }

  /** Lấy một target theo id (dạng TargetTab), trả về null nếu không tìm thấy. */
  async getTargetById(id: string): Promise<TargetTab | null> {
    try {
      const dto = await emulateApi.getTarget(id);
      return toTargetTab(dto);
    } catch {
      return null;
    }
  }

  /** Lọc target theo platform (web/mobile/...). */
  async getTargetsByPlatform(platform: string): Promise<TargetTab[]> {
    const all = await this.getTargets();
    return all.filter((t) => t.platform === platform);
  }

  /** Tìm kiếm target theo title hoặc url (không phân biệt hoa thường). */
  async searchTargets(query: string): Promise<TargetTab[]> {
    const all = await this.getTargets();
    const q = query.toLowerCase();
    return all.filter((t) => t.title.toLowerCase().includes(q) || t.url?.toLowerCase().includes(q));
  }

  /** Lưu target: tự động gọi create nếu chưa tồn tại, update nếu đã có. */
  async saveTarget(target: TargetTab): Promise<TargetTab> {
    try {
      const existing = await emulateApi.getTarget(target.id);
      if (existing) {
        const dto = await emulateApi.updateTarget(target.id, toUpdateDTO(target));
        return toTargetTab(dto);
      }
    } catch (error: any) {
      const message = error?.message || '';
      const status = error?.status || 0;
      const isNotFound =
        message.includes('missing target id') ||
        message.includes('not found') ||
        status === 400 ||
        status === 404;
      if (!isNotFound) {
        throw error;
      }
    }

    const dto = await emulateApi.createTarget(toCreateDTO(target));
    return toTargetTab(dto);
  }

  /** Lưu danh sách target, trả về danh sách đã lưu thành công. */
  async saveTargets(targets: TargetTab[]): Promise<TargetTab[]> {
    const results: TargetTab[] = [];
    for (const target of targets) {
      results.push(await this.saveTarget(target));
    }
    return results;
  }

  /** Tạo target mới từ input (id tự sinh nếu không cung cấp). */
  async createTarget(input: Omit<TargetTab, 'id'> & { id?: string }): Promise<TargetTab> {
    const dto: CreateTargetDTO = {
      id: input.id,
      title: input.title,
      url: input.url ?? undefined,
      icon: input.icon ?? input.favicon ?? undefined,
      platform: platformToApi(input.platform ?? 'web') ?? undefined,
      executable_path: input.executablePath ?? undefined,
      startup_args: input.startupArgs ?? undefined,
      environment: input.environment ?? undefined,
    };
    const result = await emulateApi.createTarget(dto);
    return toTargetTab(result);
  }

  /** Xóa một target theo id, trả về true nếu thành công. */
  async deleteTarget(id: string): Promise<boolean> {
    return emulateApi.deleteTarget(id);
  }

  /** Xóa nhiều target, trả về số lượng đã xóa thành công. */
  async deleteTargets(ids: string[]): Promise<number> {
    let count = 0;
    for (const id of ids) {
      const deleted = await emulateApi.deleteTarget(id);
      if (deleted) count++;
    }
    return count;
  }

  /** Xóa toàn bộ target, trả về số lượng đã xóa. */
  async clearAllTargets(): Promise<number> {
    const all = await this.getTargets();
    let count = 0;
    for (const t of all) {
      const deleted = await emulateApi.deleteTarget(t.id);
      if (deleted) count++;
    }
    return count;
  }

  /** Đếm tổng số target hiện có. */
  async countTargets(): Promise<number> {
    const all = await this.getTargets();
    return all.length;
  }

  /** Kiểm tra target có tồn tại không. */
  async targetExists(id: string): Promise<boolean> {
    const target = await this.getTargetById(id);
    return target !== null;
  }

  // === Utility ===

  /** Khởi tạo service (no-op — database do Go backend quản lý). */
  async initialize(): Promise<void> {
    // Không cần làm gì
  }

  /** Kiểm tra service đã được khởi tạo chưa (luôn true). */
  isInitialized(): boolean {
    return true;
  }
}

/** Singleton EmulateApiService — dùng để gọi HTTP API trực tiếp. */
export const emulateApi = new EmulateApiService();

/** Singleton DataService — business layer, map DTO ↔ TargetTab. */
export const dataService = DataService.getInstance();

// ─── runtime-api.service.ts ───
// Client cho Emulate Service
let _emulateClientInstance: ApiService | null = null;

function getEmulateClient(): ApiService {
  if (!_emulateClientInstance) {
    _emulateClientInstance = new ApiService(() => getEmulateServiceUrl());
  }
  return _emulateClientInstance;
}

const BASE = '/api/v1/runtime';

export interface ApiResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

class RuntimeApiService {
  private async invoke<T>(fn: () => Promise<T>): Promise<ApiResult<T>> {
    try {
      const data = await fn();
      return { success: true, data };
    } catch (error) {
      console.warn('[RuntimeApi] request failed', {
        err: error instanceof Error ? error.message : String(error),
      });
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  // ── App launch / terminate ──────────────────────────────────────
  async launchApp(
    appName: string,
    proxyUrl: string,
    customUrl?: string,
    mode?: string,
    useEnvInject?: boolean,
    targetId?: string,
    useSandbox?: boolean,
    userDataDir?: string,
  ) {
    return this.invoke<{ success: boolean }>(() =>
      getEmulateClient().post(`${BASE}/launch`, {
        appName,
        proxyUrl,
        customUrl,
        mode,
        useEnvInject,
        targetId,
        useSandbox,
        userDataDir,
      }),
    );
  }

  async terminateApp(targetId?: string) {
    return this.invoke<{ success: boolean }>(() =>
      getEmulateClient().post(`${BASE}/terminate`, { targetId }),
    );
  }

  async healthCheck() {
    return this.invoke<{
      healthy: boolean;
      timestamp: number;
      targets: Array<{ targetId: string; pid: number; port: number; alive: boolean }>;
    }>(() => getEmulateClient().get(`${BASE}/health`));
  }

  // ── Target metadata ─────────────────────────────────────────────
  async registerTarget(data: {
    targetId: string;
    title: string;
    favicon?: string;
    platform?: string;
    url?: string;
  }) {
    return this.invoke<{ success: boolean }>(() =>
      getEmulateClient().post(`${BASE}/targets/register`, data),
    );
  }

  async unregisterTarget(_targetId: string) {
    return this.invoke<{ success: boolean }>(async () => ({ success: true }));
  }

  async listRunningTargets() {
    return this.invoke<{ targets: unknown[] }>(async () => {
      const res = await getEmulateClient().get<{ targets: unknown[] }>(`${BASE}/health`);
      return { targets: res?.targets ?? [] };
    });
  }

  // ── CLI capture ─────────────────────────────────────────────────
  async startCliEbpf(
    targetId: string,
    executablePath?: string,
    useSandbox?: boolean,
    sudoPassword?: string,
  ) {
    return this.invoke<{ success: boolean }>(() =>
      getEmulateClient().post(`${BASE}/ebpf`, {
        targetId,
        executablePath,
        useSandbox,
        sudoPassword,
      }),
    );
  }

  async startCliPcap(
    targetId: string,
    executablePath?: string,
    useSandbox?: boolean,
    sudoPassword?: string,
  ) {
    return this.invoke<{ success: boolean }>(() =>
      getEmulateClient().post(`${BASE}/cli/pcap`, {
        targetId,
        executablePath,
        useSandbox,
        sudoPassword,
      }),
    );
  }

  async startCliDebug(targetId: string, executablePath?: string, useSandbox?: boolean) {
    return this.invoke<{ success: boolean }>(() =>
      getEmulateClient().post(`${BASE}/cli/debug`, { targetId, executablePath, useSandbox }),
    );
  }

  async startCliCdp(targetId: string, executablePath?: string, useSandbox?: boolean) {
    return this.invoke<{ success: boolean }>(() =>
      getEmulateClient().post(`${BASE}/cli/cdp`, { targetId, executablePath, useSandbox }),
    );
  }

  async stopCliCapture(targetId: string) {
    return this.invoke<{ success: boolean }>(() =>
      getEmulateClient().post(`${BASE}/cli/${encodeURIComponent(targetId)}/stop`, {}),
    );
  }

  // ── Proxy ──────────────────────────────────────────────────────
  async createProxySession(sessionId: string) {
    return this.invoke<{ port: number }>(() =>
      getEmulateClient().post('/sessions', { id: sessionId }),
    );
  }

  async destroyProxySession(sessionId: string) {
    return this.invoke<{ success: boolean }>(() =>
      getEmulateClient().del(`/sessions/${encodeURIComponent(sessionId)}`),
    );
  }

  async stopAllProxy() {
    return this.invoke<{ success: boolean }>(() =>
      getEmulateClient().post('/sessions/stop-all', {}),
    );
  }

  async setIntercept(enabled: boolean, appId = 'default') {
    return this.invoke<{ success: boolean }>(() =>
      getEmulateClient().post(`/sessions/${encodeURIComponent(appId)}/intercept`, { enabled }),
    );
  }

  async setBreakpointRules(rules: unknown[]) {
    return this.invoke<{ success: boolean }>(() =>
      getEmulateClient().post('/breakpoints/rules', { rules }),
    );
  }

  async resolveBreakpoint(requestId: string, edited: unknown) {
    return this.invoke<{ success: boolean }>(() =>
      getEmulateClient().post('/breakpoints/resolve', { requestId, edited }),
    );
  }

  async forwardRequest(id: string) {
    return this.invoke<{ success: boolean }>(() =>
      getEmulateClient().post(`/requests/${encodeURIComponent(id)}/forward`, {}),
    );
  }

  async dropRequest(id: string) {
    return this.invoke<{ success: boolean }>(() =>
      getEmulateClient().post(`/requests/${encodeURIComponent(id)}/drop`, {}),
    );
  }
  // ── CDP ─────────────────────────────────────────────────────────
  async connectCdp(port: number, expectedUrl?: string, targetId?: string) {
    return this.invoke<{ success: boolean; port: number }>(() =>
      getEmulateClient().post(`${BASE}/cdp/connect`, { port, expectedUrl, targetId }),
    );
  }

  async disconnectCdp(targetId?: string) {
    return this.invoke<{ success: boolean }>(() =>
      getEmulateClient().post(`${BASE}/cdp/disconnect`, { targetId }),
    );
  }

  async getCdpState(targetId?: string) {
    const qs = targetId ? `?targetId=${encodeURIComponent(targetId)}` : '';
    return this.invoke<{ connected: boolean; targets: string[] }>(() =>
      getEmulateClient().get(`${BASE}/cdp/state${qs}`),
    );
  }

  async reloadCdp(targetId?: string) {
    return this.invoke<{ success: boolean }>(() =>
      getEmulateClient().post(`${BASE}/cdp/reload`, { targetId }),
    );
  }

  async injectCdpBorder(targetId?: string, color?: string) {
    return this.invoke<{ success: boolean }>(() =>
      getEmulateClient().post(`${BASE}/cdp/inject-border`, { targetId, color }),
    );
  }

  async navigateCdp(url: string, targetId?: string) {
    return this.invoke<{ success: boolean }>(() =>
      getEmulateClient().post(`${BASE}/cdp/navigate`, { url, targetId }),
    );
  }

  async listInstalledApps() {
    return this.invoke<DiscoveredApp[]>(() =>
      getEmulateClient().get<DiscoveredApp[]>(`${BASE}/apps`),
    );
  }

  // ── Mobile ──────────────────────────────────────────────────────
  async mobileDetectEmulators() {
    return this.invoke(() => getEmulateClient().get(`${BASE}/mobile/devices`));
  }

  async mobileListGenymotionVms() {
    return this.invoke<string[]>(async () => []);
  }

  async mobileInjectSslBypass(serial: string, packageName: string) {
    return this.invoke<boolean>(() =>
      getEmulateClient().post(`${BASE}/mobile/ssl-bypass/start`, { serial, packageName }),
    );
  }

  async mobileListPackages(serial: string) {
    return this.invoke(() => getEmulateClient().post(`${BASE}/mobile/apps/list`, { serial }));
  }

  async mobileStartLogcat(serial: string) {
    return this.invoke<boolean>(() =>
      getEmulateClient().post(`${BASE}/mobile/logcat/start`, { serial }),
    );
  }

  async mobileStopLogcat() {
    return this.invoke<boolean>(() => getEmulateClient().post(`${BASE}/mobile/logcat/stop`, {}));
  }
}

export const runtimeApi = new RuntimeApiService();
