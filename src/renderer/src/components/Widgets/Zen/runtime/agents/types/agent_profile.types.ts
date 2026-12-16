/**
 * ------------------------------------------------------------------
 * Agent Profile Types
 * ------------------------------------------------------------------
 * Định nghĩa profile cho các agent trong multi-agent workflow.
 * Mỗi profile mô tả display name, role label, color và capabilities
 * của một agent cụ thể.
 * ------------------------------------------------------------------
 */

export interface AgentProfileDefinition {
  /** Unique identifier, matches promptId in systemPrompts */
  id: string;
  /** ID của system prompt tương ứng trong ZenModule.prompts.systemPrompts */
  promptId: string;
  /** Tên hiển thị của agent (e.g. "Orchestrator") */
  displayName: string;
  /** Label mô tả vai trò (e.g. "Team coordinator") */
  roleLabel: string;
  /** Màu đại diện cho agent (hex color) */
  color: string;
  /** Protected agent không thể xóa (e.g. orchestrator) */
  protected?: boolean;
  /** Các capability riêng của agent (optional, override module capabilities) */
  capabilities?: Record<string, any>;
}

export interface AgentProfileRef {
  /** ID của module chứa profile */
  moduleId: string;
  /** ID của profile trong module */
  profileId: string;
}