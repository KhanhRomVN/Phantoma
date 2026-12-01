/**
 * ------------------------------------------------------------------
 * Lưu trữ hội thoại
 * ------------------------------------------------------------------
 * Lưu trữ bền vững cho các hội thoại, dùng CHUNG nguồn với Zen.
 *
 * Cấu trúc lưu trữ (giống Zen PathService):
 *   ~/.khanhromvn-zen/projects/{md5(folderPath)}/{conversationId}/{conversationId}.json
 *
 * Định dạng file JSON giống Zen: { messages, metadata (gồm providerConversationId), ... }
 * Key hash = folderPath (đường dẫn project); nếu không có thì dùng moduleId.
 *
 * Hàm chính:
 * - saveConversation()      : Ghi một hội thoại xuống đĩa
 * - getConversation()       : Đọc một hội thoại theo ID
 * - listConversations()     : Liệt kê các ID hội thoại cho một project
 * - deleteConversation()    : Xóa một hội thoại đơn lẻ
 * - deleteAllConversations(): Xóa tất cả hội thoại cho một project
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Node.js ──
import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';

// ── Internal ──
import { logger } from '../utils/logger';

// ─── Interfaces ─────────────────────────────────────────────────────────
export interface ConversationData {
  conversationId: string;
  title?: string;
  folderPath?: string | null;
  providerConversationId?: string;
  connectionType?: string;
  messages: Array<{
    id: string;
    role: 'user' | 'assistant' | 'system' | 'tool';
    content: string;
    timestamp: number;
    tokenUsage?: number;
    conversationId?: string;
  }>;
  toolOutputs?: Record<
    string,
    {
      output: string;
      isError: boolean;
      terminalId?: string;
    }
  >;
  questionAnswers?: Record<string, string>;
  singleLineReviewActions?: Record<string, any>;
  conversationFileStats?: {
    totalFiles: number;
    totalAdditions: number;
    totalDeletions: number;
    responseNumber?: number;
  };
  /** Per-conversation feature overrides (3-mode Phantoma: code/emulate/recon) */
  conversationOverrides?: {
    diagnosticEnabled?: boolean;
    useSkillEnabled?: boolean;
    memoryEnabled?: boolean;
    toolFormat?: 'xml' | 'json';
    workflowAgentId?: 'orchestrator' | 'planner' | 'executor' | 'reviewer' | null;
  };
  createdAt: number;
  lastModified: number;
}

// ─── Class ──────────────────────────────────────────────────────────────
export class ConversationStorage {
  private readonly contextRoot: string;

  constructor() {
    // ASSUMED: dùng cùng root với Zen (PathService.getContextRoot)
    this.contextRoot = path.join(os.homedir(), '.khanhromvn-zen');
  }

  private getProjectDir(moduleId: string, folderPath?: string | null): string {
    // code:<project_id> → ~/.phantoma/code/<project_id>/conversations
    // emulate:<target_id> → ~/.phantoma/emulate/<target_id>/conversations
    const scoped = /^(code|emulate):([A-Za-z0-9_-]+)$/.exec(moduleId);
    if (scoped) {
      return path.join(os.homedir(), '.phantoma', scoped[1], scoped[2], 'conversations');
    }
    const hash = crypto
      .createHash('md5')
      .update(folderPath || moduleId)
      .digest('hex');
    return path.join(this.contextRoot, 'projects', hash);
  }

  private getConversationDir(
    moduleId: string,
    conversationId: string,
    folderPath?: string | null,
  ): string {
    return path.join(this.getProjectDir(moduleId, folderPath), conversationId);
  }

  private getConversationPath(
    moduleId: string,
    conversationId: string,
    folderPath?: string | null,
  ): string {
    return path.join(
      this.getConversationDir(moduleId, conversationId, folderPath),
      `${conversationId}.json`,
    );
  }

  private getLegacyConversationPath(
    moduleId: string,
    conversationId: string,
    folderPath?: string | null,
  ): string {
    return path.join(this.getProjectDir(moduleId, folderPath), `${conversationId}.json`);
  }

  private writeQueues = new Map<string, Promise<unknown>>();

  private withFileLock<T>(filePath: string, task: () => Promise<T>): Promise<T> {
    const prev = this.writeQueues.get(filePath) ?? Promise.resolve();
    const run = prev.catch(() => undefined).then(task);
    const tail = run.catch(() => undefined);
    this.writeQueues.set(filePath, tail);
    void tail.then(() => {
      if (this.writeQueues.get(filePath) === tail) this.writeQueues.delete(filePath);
    });
    return run;
  }

  private ensureDir(dirPath: string): void {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  }

  private fromDisk(conversationId: string, raw: any): ConversationData | null {
    if (Array.isArray(raw)) {
      const last = raw[raw.length - 1];
      const ts = Number(last?.timestamp) || Date.now();
      return { conversationId, messages: raw, createdAt: ts, lastModified: ts };
    }
    if (!raw || !Array.isArray(raw.messages)) return null;
    const meta = raw.metadata || {};
    return {
      conversationId,
      title: meta.title,
      folderPath: meta.folderPath,
      connectionType: meta.connectionType,
      providerConversationId:
        meta.providerConversationId ?? raw.providerConversationId ?? raw.backendConversationId,
      messages: raw.messages.map((m: any) => ({
        ...m,
        tokenUsage: m.tokenUsage ?? m.token_usage,
        ...(m.role === 'user' || m.role === 'assistant'
          ? {
              providerId: m.providerId ?? meta.providerId,
              modelId: m.modelId ?? meta.modelId,
              accountId: m.accountId ?? (meta.account_id || undefined),
              websiteUrl: m.websiteUrl ?? meta.websiteUrl,
              email: m.email ?? meta.email,
              conversationId:
                m.conversationId ??
                meta.providerConversationId ??
                raw.providerConversationId ??
                raw.backendConversationId,
            }
          : {}),
      })),
      toolOutputs: raw.toolOutputs,
      questionAnswers: raw.questionAnswers,
      singleLineReviewActions: raw.singleLineReviewActions,
      conversationFileStats: raw.conversationFileStats,
      conversationOverrides: this.readOverrides(meta),
      createdAt: meta.createdAt || meta.lastModified || Date.now(),
      lastModified: meta.lastModified || meta.createdAt || Date.now(),
    };
  }

  private readOverrides(meta: any): ConversationData['conversationOverrides'] {
    const legacy = meta.conversationOverrides;
    const overrides = {
      diagnosticEnabled: meta.diagnosticEnabled ?? legacy?.diagnosticEnabled,
      useSkillEnabled: meta.useSkillEnabled ?? legacy?.useSkillEnabled,
      memoryEnabled: meta.memoryEnabled ?? legacy?.memoryEnabled,
      toolFormat: meta.toolFormat ?? legacy?.toolFormat,
      workflowAgentId: meta.workflowAgentId ?? legacy?.workflowAgentId,
    };
    return Object.values(overrides).some((v) => v !== undefined) ? overrides : undefined;
  }

  private async readRaw(filePath: string): Promise<any | null> {
    try {
      return JSON.parse(await fs.promises.readFile(filePath, 'utf-8'));
    } catch {
      return null;
    }
  }

  saveConversation(
    moduleId: string,
    conversationId: string,
    data: ConversationData,
    folderPath?: string | null,
  ): Promise<void> {
    const filePath = this.getConversationPath(moduleId, conversationId, folderPath);
    return this.withFileLock(filePath, () =>
      this.saveConversationUnlocked(moduleId, conversationId, data, folderPath),
    );
  }

  private async saveConversationUnlocked(
    moduleId: string,
    conversationId: string,
    data: ConversationData,
    folderPath?: string | null,
  ): Promise<void> {
    const filePath = this.getConversationPath(moduleId, conversationId, folderPath);
    this.ensureDir(path.dirname(filePath));

    data.lastModified = data.lastModified || Date.now();
    if (!data.createdAt) {
      data.createdAt = Date.now();
    }

    const existing = await this.readRaw(filePath);
    const existingMeta = existing && !Array.isArray(existing) ? existing.metadata || {} : {};
    const overrides = data.conversationOverrides ?? this.readOverrides(existingMeta);
    const userMessages = data.messages.filter((m) => m.role === 'user');
    const totalTokenUsage = data.messages.reduce((sum, m) => sum + (m.tokenUsage || 0), 0);
    const lastOf = (key: string): any =>
      ([...data.messages].reverse().find((m: any) => m[key]) as any)?.[key];
    const accountId: string = lastOf('accountId') ?? existingMeta.account_id ?? '';
    const email: string | undefined = lastOf('email') ?? existingMeta.email;
    const providerId: string | undefined = lastOf('providerId') ?? existingMeta.providerId;
    const modelId: string | undefined = lastOf('modelId') ?? existingMeta.modelId;
    const websiteUrl: string | undefined = lastOf('websiteUrl') ?? existingMeta.websiteUrl;
    const providerConversationId: string | undefined =
      data.providerConversationId ?? lastOf('conversationId') ?? existingMeta.providerConversationId;

    const out: any = {
      messages: data.messages.map((m) => {
        const {
          providerId: _providerId,
          modelId: _modelId,
          accountId: _accountId,
          websiteUrl: _websiteUrl,
          email: _email,
          conversationId: _conversationId,
          ...rest
        } = m as any;
        return { ...rest, token_usage: m.tokenUsage ?? (m as any).token_usage };
      }),
      metadata: {
        ...existingMeta,
        id: conversationId,
        providerConversationId,
        providerId,
        connectionType: data.connectionType ?? existingMeta.connectionType,
        modelId,
        websiteUrl,
        title: data.title ?? existingMeta.title,
        createdAt: data.createdAt,
        lastModified: data.lastModified,
        messageCount: data.messages.length,
        totalRequests: userMessages.length,
        totalTokenUsage,
        account_id: accountId,
        email,
        folderPath: folderPath ?? existingMeta.folderPath,
        diagnosticEnabled: overrides?.diagnosticEnabled,
        useSkillEnabled: overrides?.useSkillEnabled,
        toolFormat: overrides?.toolFormat,
        memoryEnabled: overrides?.memoryEnabled,
        workflowAgentId: overrides?.workflowAgentId,
      },
    };
    delete out.metadata.conversationOverrides;
    if (data.toolOutputs && Object.keys(data.toolOutputs).length > 0) {
      out.toolOutputs = data.toolOutputs;
    }
    if (data.questionAnswers && Object.keys(data.questionAnswers).length > 0) {
      out.questionAnswers = data.questionAnswers;
    }
    if (data.singleLineReviewActions && Object.keys(data.singleLineReviewActions).length > 0) {
      out.singleLineReviewActions = data.singleLineReviewActions;
    }
    if (data.conversationFileStats) {
      out.conversationFileStats = data.conversationFileStats;
    }

    await fs.promises.writeFile(filePath, JSON.stringify(out, null, 2), 'utf-8');
  }

  async getConversation(
    moduleId: string,
    conversationId: string,
    folderPath?: string | null,
  ): Promise<ConversationData | null> {
    const raw =
      (await this.readRaw(this.getConversationPath(moduleId, conversationId, folderPath))) ||
      (await this.readRaw(this.getLegacyConversationPath(moduleId, conversationId, folderPath)));
    if (!raw) {
      return null;
    }
    return this.fromDisk(conversationId, raw);
  }

  resolveConversationLocation(
    moduleId: string,
    conversationId: string,
    folderPath?: string | null,
  ): { path: string; isFile: boolean } | null {
    const dir = this.getConversationDir(moduleId, conversationId, folderPath);
    if (fs.existsSync(dir)) return { path: dir, isFile: false };
    const legacy = this.getLegacyConversationPath(moduleId, conversationId, folderPath);
    if (fs.existsSync(legacy)) return { path: legacy, isFile: true };
    return null;
  }

  async listConversations(moduleId: string, folderPath?: string | null): Promise<string[]> {
    const dirPath = this.getProjectDir(moduleId, folderPath);
    if (!fs.existsSync(dirPath)) {
      // Project chưa có conversation nào — không phải lỗi, trả rỗng.
      return [];
    }
    try {
      const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
      const ids: string[] = [];
      for (const entry of entries) {
        if (entry.isDirectory()) {
          if (fs.existsSync(path.join(dirPath, entry.name, `${entry.name}.json`))) {
            ids.push(entry.name);
          }
        } else if (entry.isFile() && entry.name.endsWith('.json')) {
          ids.push(entry.name.replace('.json', ''));
        }
      }
      return ids;
    } catch (error) {
      logger.warn(`[ConversationStorage] Failed to list conversations for ${moduleId}:`, error);
      return [];
    }
  }

  async deleteConversation(
    moduleId: string,
    conversationId: string,
    folderPath?: string | null,
  ): Promise<void> {
    try {
      await fs.promises.rm(this.getConversationDir(moduleId, conversationId, folderPath), {
        recursive: true,
        force: true,
      });
      await fs.promises
        .unlink(this.getLegacyConversationPath(moduleId, conversationId, folderPath))
        .catch(() => {});
    } catch (error) {
      logger.warn(`[ConversationStorage] Failed to delete conversation ${conversationId}:`, error);
    }
  }

  async deleteAllConversations(moduleId: string, folderPath?: string | null): Promise<void> {
    const dirPath = this.getProjectDir(moduleId, folderPath);
    try {
      const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory() || (entry.isFile() && entry.name.endsWith('.json'))) {
          await fs.promises.rm(path.join(dirPath, entry.name), { recursive: true, force: true });
        }
      }
    } catch (error) {
      logger.warn(
        `[ConversationStorage] Failed to delete all conversations for ${moduleId}:`,
        error,
      );
    }
  }

  /**
   * Update only the title of a conversation (metadata.title, giống Zen).
   */
  updateConversationTitle(
    moduleId: string,
    conversationId: string,
    title: string,
    folderPath?: string | null,
  ): Promise<boolean> {
    const filePath = this.getConversationPath(moduleId, conversationId, folderPath);
    return this.withFileLock(filePath, () =>
      this.updateConversationTitleUnlocked(moduleId, conversationId, title, folderPath),
    );
  }

  private async updateConversationTitleUnlocked(
    moduleId: string,
    conversationId: string,
    title: string,
    folderPath?: string | null,
  ): Promise<boolean> {
    const filePath = this.getConversationPath(moduleId, conversationId, folderPath);
    const raw = await this.readRaw(filePath);
    if (Array.isArray(raw)) {
      logger.warn(
        `[ConversationStorage] Cannot set title — conversation ${conversationId} in ${moduleId} uses legacy array format`,
      );
      return false;
    }
    try {
      const now = Date.now();
      // ASSUMED: title can arrive before the first saveConversation lands, so create a stub that saveConversation later merges into.
      const target = raw ?? {
        messages: [],
        metadata: {
          id: conversationId,
          createdAt: now,
          account_id: '',
          folderPath: folderPath ?? undefined,
        },
      };
      if (!raw) this.ensureDir(path.dirname(filePath));
      target.metadata = { ...(target.metadata || {}), title, lastModified: now };
      await fs.promises.writeFile(filePath, JSON.stringify(target, null, 2), 'utf-8');
      return true;
    } catch (err: any) {
      logger.error('[ConversationStorage] Failed to update title:', err.message);
      return false;
    }
  }
}
