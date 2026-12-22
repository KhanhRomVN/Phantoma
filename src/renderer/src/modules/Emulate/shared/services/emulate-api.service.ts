/**
 * ------------------------------------------------------------------
 * Emulate API Service
 * ------------------------------------------------------------------
 * Tập trung tất cả HTTP API calls cho module Emulate, gọi đến
 * server endpoints trong server/internal/routes/emulate.go.
 * Bao gồm: CRUD targets, filter, fuzzer requests/payloads/history.
 *
 * Ngoài ra còn chứa DataService — lớp trung gian giữa UI và API,
 * chuyển đổi DTO ↔ TargetTab, cung cấp search/filter/save thông minh.
 *
 * Các hàm chính:
 * [EmulateApiService — Targets]
 * - getTargets()         : Lấy toàn bộ danh sách target (DTO)
 * - getTarget()          : Lấy một target theo id
 * - createTarget()       : Tạo target mới
 * - updateTarget()       : Cập nhật target
 * - deleteTarget()       : Xóa target
 * - updateLastUsed()     : Cập nhật timestamp sử dụng cuối
 *
 * [EmulateApiService — Filter]
 * - getFilter()          : Lấy bộ lọc của target
 * - saveFilter()         : Lưu/cập nhật bộ lọc
 * - deleteFilter()       : Xóa bộ lọc
 *
 * [EmulateApiService — Fuzzer Requests]
 * - listRequests()       : Lấy danh sách fuzzer request
 * - getRequest()         : Lấy một fuzzer request
 * - createRequest()      : Tạo fuzzer request mới
 * - updateRequest()      : Cập nhật fuzzer request
 * - deleteRequest()      : Xóa fuzzer request
 *
 * [EmulateApiService — Fuzzer Payloads]
 * - listPayloads()       : Lấy danh sách payload của request
 * - upsertPayload()      : Tạo hoặc cập nhật payload
 * - deletePayload()      : Xóa payload
 *
 * [EmulateApiService — Fuzzer History]
 * - listHistoryByTarget() : Lấy lịch sử theo target
 * - listHistoryByRequest(): Lấy lịch sử theo request
 * - saveHistory()         : Lưu lịch sử + runs
 * - getHistoryRuns()      : Lấy chi tiết runs của một history
 * - deleteHistory()       : Xóa lịch sử
 *
 * [DataService — Business Layer]
 * - getTargets()           : Lấy toàn bộ target (đã map sang TargetTab)
 * - getTargetById()        : Lấy một target theo id (TargetTab)
 * - getTargetsByPlatform() : Lọc target theo platform
 * - searchTargets()        : Tìm kiếm target theo title hoặc url
 * - saveTarget()           : Lưu target (tự động create hoặc update)
 * - saveTargets()          : Lưu danh sách target
 * - createTarget()         : Tạo target mới từ input (không cần id)
 * - deleteTarget()         : Xóa một target
 * - deleteTargets()        : Xóa nhiều target
 * - clearAllTargets()      : Xóa toàn bộ target
 * - countTargets()         : Đếm tổng số target
 * - targetExists()         : Kiểm tra target có tồn tại không
 * - initialize()           : Khởi tạo (no-op)
 * - isInitialized()        : Kiểm tra trạng thái khởi tạo
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Services ──
import ApiService from '@renderer/services/api.service';
import { resolveEmulateBaseUrl } from './emulate-base-url';

// ── Types ─
import type { TargetTab } from '../../features/targets/types/target.types';
import type { ApiResponse } from '@renderer/types/api';
import type {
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
} from '../dto/emulate.dto';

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

// ─── Helpers ────────────────────────────────────────────────────────────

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
const platformToApi = (p?: string | null): string | null =>
  p ? (PLATFORM_TO_API[p] ?? p) : null;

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

// ─── EmulateApiService ──────────────────────────────────────────────────
class EmulateApiService {
  private _client: ApiService;

  constructor() {
    this._client = this.createClient();

    // Listen for URL changes to recreate client if needed (optional optimization)
    window.addEventListener('emulateUrlChanged', () => {
      this._client = this.createClient();
    });
  }

  private createClient(): ApiService {
    const storedUrl = localStorage.getItem('emulate_service_url');
    const baseUrl = storedUrl ? `http://${storedUrl}` : resolveEmulateBaseUrl();
    return new ApiService(baseUrl);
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
      this._client.request<{ deleted: boolean }>(`${this.basePath(targetId)}/requests/${requestId}`, {
        method: 'DELETE',
      }),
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
      this._client.request<{ deleted: boolean }>(`${this.basePath(targetId)}/history/${historyId}`, {
        method: 'DELETE',
      }),
    );
  }

  // ===================================================================
  // Reports
  // ===================================================================

  /** Lấy danh sách report của target. */
  async listReports(targetId: string): Promise<ApiResponse<ReportDTO[]>> {
    return this.wrap(() =>
      this._client.request<ReportDTO[]>(
        `/api/v1/targets/${encodeURIComponent(targetId)}/reports`,
      ),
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
      this._client.request<ReportDTO>(
        `/api/v1/targets/${encodeURIComponent(targetId)}/reports`,
        { method: 'POST', body: JSON.stringify(input) },
      ),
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

// ─── DataService ────────────────────────────────────────────────────────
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

// ─── Singletons ─────────────────────────────────────────────────────────
/** Singleton EmulateApiService — dùng để gọi HTTP API trực tiếp. */
export const emulateApi = new EmulateApiService();

/** Singleton DataService — business layer, map DTO ↔ TargetTab. */
export const dataService = DataService.getInstance();

export default emulateApi;
