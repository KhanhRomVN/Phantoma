/**
 * ------------------------------------------------------------------
 * Agent Registry (adapter đa-module)
 * ------------------------------------------------------------------
 * Đối ứng electron của agents/agent.registry.ts + agents/agent-metas.ts
 * bên Zen VSCode. Khác biệt kiến trúc:
 *
 * - VSCode: mọi agent sống trong feature (agents/prompts/<workflow>/...), registry
 *   suy ra qua require.context.
 * - Electron: mỗi module (Code/Emulate/Recon...) tự khai báo system
 *   prompts cho các agent của nó qua ZenModule.prompts.systemPrompts và
 *   đăng ký qua module.registry. Registry này chỉ tổng hợp thông tin đã
 *   khai báo ở constants (màu, danh sách id) và tra prompt qua module.
 *
 * Main exports (giữ đúng bề mặt API của bản VSCode):
 * - AGENT_REGISTRY / AgentDescriptor : Định danh + màu + buildPrompt từng agent
 * - ORCHESTRATOR_AGENT / ORCHESTRATOR_META : Leader của workflow
 * - SUB_AGENT_IDS        : Id các agent không phải orchestrator
 * - isOrchestratorAgent / normalizeAgentId / isWorkflowAgentId
 * - buildAgentPrompt()   : Build prompt theo agent id (tra module sở hữu)
 * - ReceiveMessageRow   : Re-export lazy để tránh vòng import với workflow.store
 * - SystemPromptMode / PromptLengthMode / SystemInfo / McpEndpointInfo
 * - combinePromptsForMode / formatSkillsSection
 * - needsHandoffReminder / buildHandoffReminder / buildErrorReport
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { createElement, lazy, Suspense, type ComponentProps } from "react";

// ── Registries ──
import { getZenModules } from "./module.registry";

// ── Types ──
import type { AgentType, WorkflowAgent } from "../types/agent/agents.types";
import { ORCHESTRATOR_AGENT } from "../types/agent/agents.types";
import type {
  SystemPromptMode,
  PromptLengthMode,
  SystemInfo,
  McpEndpointInfo,
} from "../types/agent/prompt.types";

// ── Constants ──
import {
  AGENT_TYPE_COLORS,
  CODE_WORKFLOW_AGENT_IDS,
  RECON_WORKFLOW_AGENT_IDS,
  EMULATE_WORKFLOW_AGENT_IDS,
} from "../constants/agents.constants";

// ── Utils ──
export {
  needsHandoffReminder,
  buildHandoffReminder,
  buildErrorReport,
} from "../utils/handoff.util";

// ─── Types (re-export đúng bề mặt VSCode) ────────────────────────────────
export type {
  SystemPromptMode,
  PromptLengthMode,
  SystemInfo,
  McpEndpointInfo,
};

export interface AgentMeta {
  id: string;
  name?: string;
  tools?: readonly string[];
  isOrchestrator?: boolean;
}

export interface AgentDescriptor {
  color: string;
  skipSkills?: boolean;
  isOrchestrator?: boolean;
  buildPrompt: (config: any) => string;
}

// ─── Agent directory ─────────────────────────────────────────────────────

/** Toàn bộ agent id (type) mà app electron khai báo, gộp mọi module. */
const ALL_AGENT_TYPES: AgentType[] = [
  ORCHESTRATOR_AGENT.type,
  ...CODE_WORKFLOW_AGENT_IDS,
  ...RECON_WORKFLOW_AGENT_IDS,
  ...EMULATE_WORKFLOW_AGENT_IDS,
].filter((id, i, all) => all.indexOf(id) === i) as AgentType[];

/** Tìm module sở hữu prompt của một agent (prompt id == agent type). */
const findPromptOwner = (
  agentId: string,
): { moduleId: string; buildPrompt: (config: any) => string } | null => {
  for (const mod of getZenModules()) {
    const descriptor = mod.prompts?.systemPrompts?.get(agentId);
    if (descriptor) {
      return {
        moduleId: mod.id,
        buildPrompt: (config: any) =>
          descriptor.buildPrompt({ moduleId: mod.id, ...config }),
      };
    }
  }
  return null;
};

/**
 * Registry agent. Màu là static; buildPrompt tra module sở hữu LÚC GỌI
 * (module đăng ký sau khi modules/module.loader chạy, không thể resolve ở
 * module-scope của file này).
 */
export const AGENT_REGISTRY = Object.fromEntries(
    ALL_AGENT_TYPES.map((id) => [
      id,
      {
        color: AGENT_TYPE_COLORS[id] ?? "#A78BFA",
        isOrchestrator: id === ORCHESTRATOR_AGENT.id,
        buildPrompt: (config: any) => {
          const owner = findPromptOwner(id);
          if (!owner) {
            console.warn(
              `[AgentRegistry] No prompt registered for agent '${id}' in any module`,
            );
            return "";
          }
          return owner.buildPrompt(config);
        },
      },
    ]),
  ) as Record<AgentType, AgentDescriptor>;

// ─── Metas (đối ứng agents/agent-metas.ts) ────────────────────────────────

/** Electron: id các sub-agent = mọi agent type trừ orchestrator. */
export const SUB_AGENT_IDS: string[] = ALL_AGENT_TYPES.filter(
  (id) => id !== ORCHESTRATOR_AGENT.id,
);

export const ORCHESTRATOR_META: AgentMeta = {
  id: ORCHESTRATOR_AGENT.id,
  name: ORCHESTRATOR_AGENT.name,
  isOrchestrator: true,
};

// ─── Identity helpers ────────────────────────────────────────────────────

export { ORCHESTRATOR_AGENT };

/**
 * Electron: id 'orchestrator' là id hiện hành (dữ liệu persist đang dùng);
 * VSCode đã đổi sang 'leader' kèm migration — giữ passthrough để API khớp.
 */
export const normalizeAgentId = <T extends string | null | undefined>(id: T) =>
  id;

export const isOrchestratorAgent = (agentId?: string | null): boolean =>
  normalizeAgentId(agentId) === ORCHESTRATOR_AGENT.id;

export const isWorkflowAgentId = (id: string): id is AgentType =>
  Object.prototype.hasOwnProperty.call(AGENT_REGISTRY, id);

export const buildAgentPrompt = (id: AgentType, config: any): string =>
  AGENT_REGISTRY[id].buildPrompt(config);

// ─── Prompt composition (đối ứng prompts/standard/code) ──────────────────

/**
 * Ghép system prompt theo mode. Electron: mỗi module tự ghép prompt của
 * nó khi buildPrompt(config) — hàm này chỉ là façade cho parity API,
 * tra module sở hữu prompt id (agent id hoặc main prompt id).
 */
export const combinePromptsForMode = (
  config: any,
  _mode?: SystemPromptMode,
): string => {
  // Ưu tiên promptId/agentId/moduleId chỉ định; mặc định là module active
  // (window.__activeFeature do FeatureContext host set — 'code'/'emulate'/'recon')
  const promptId: string =
    config?.promptId ?? config?.agentId ?? config?.moduleId ??
    (window as any).__activeFeature ?? "code";
  const owner = findPromptOwner(promptId);
  if (!owner) return "";
  return owner.buildPrompt(config);
};

export const formatSkillsSection = (lines: string[]): string =>
  `\n\n## Available Skills\nInstalled skills you can use. When a task matches a skill's description, call read_skill with its skill_id to load the full instructions before acting.\n${lines.join("\n")}`;

// ─── Lazy UI re-export (đối ứng bản VSCode) ───────────────────────────────
// Lazy: a static re-export creates an import cycle through workflow.store
const LazyReceiveMessageRow = lazy(async () => ({
  default: (await import("../blocks/receive-message/receive-message.renderer"))
    .ReceiveMessageRow,
}));

import type { ReceiveMessageRow as ReceiveMessageRowType } from "../blocks/receive-message/receive-message.renderer";

export const ReceiveMessageRow = (
  props: ComponentProps<typeof ReceiveMessageRowType>,
) =>
  createElement(
    Suspense,
    { fallback: null },
    createElement(LazyReceiveMessageRow, props),
  );
