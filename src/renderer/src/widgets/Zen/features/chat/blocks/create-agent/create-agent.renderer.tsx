/**
 * ------------------------------------------------------------------
 * Create Agent Renderer
 * ------------------------------------------------------------------
 * Render tool create_agent: thông tin agent và chọn model/account.
 *
 * Đồng bộ từ Zen VSCode kèm adaptation electron:
 * - UI/logic theo source (getToolActionStatus, ToolCallItem, parse kết
 *   quả lưu từ history, trạng thái Creating/Pending approval).
 * - Provider loading: source dùng useProviders (hook của composer VSCode,
 *   electron không có) — electron tự fetch /v1/providers + cache qua
 *   provider-model-cache.store theo pattern bản cũ.
 * - ModelAccountPickerDrawer (VSCode) → ModelAccountPickerModal (electron,
 *   cùng tính năng, prop set khác).
 *
 * Main features:
 * - CreateAgentRenderer : Render tool create_agent
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import React, { useState } from 'react';

// ── Context ──
import { useSettings } from '@renderer/widgets/Zen/context/SettingsContext';

// ── Constants ──
import { getToolLabel } from '../../registries/tool_catalog';

// ── Types ──
import { BaseRendererProps } from '../../types/tool/renderer.types';

// ── Utils ──
import { getToolActionStatus } from '../../utils/tool_action_status.util';

// ── Components ──
import { default as SelectModelAccountModal } from '@renderer/widgets/Zen/features/composer/components/ModelAccountPickerModal';
import ErrorBlock from '../../blocks/error/ErrorBlock';
import { ToolCallItem } from '../../components/chatbody/toolcallitem/ToolCallItem';
import { FOCUS_AGENT_PANEL_EVENT } from '../../constants/agents.constants';
import type { AgentType } from '../../types/agent/agents.types';
import { AGENT_REGISTRY } from '../../registries/agent.registry';

// ── Stores (electron: cache provider khi mở modal) ──
import {
  cacheGet,
  cacheSet,
  providersKey,
} from '@renderer/widgets/Zen/features/composer/stores/provider-model-cache.store';

// ─── Interfaces ──────────────────────────────────────────────────────────────

interface ModelSelection {
  providerId: string;
  modelId: string;
  accountId: string;
  email?: string;
  website?: string;
}

const PROVIDERS_SCOPE = 'default';

const buttonStyle = (primary: boolean, disabled = false): React.CSSProperties => ({
  padding: '4px 12px',
  fontSize: '12px',
  borderRadius: 'var(--border-radius, 6px)',
  border: 'none',
  cursor: disabled ? 'not-allowed' : 'pointer',
  opacity: disabled ? 0.5 : 1,
  color: primary ? 'var(--vscode-button-foreground)' : 'var(--vscode-foreground)',
  background: primary
    ? 'var(--vscode-button-background)'
    : 'color-mix(in srgb, var(--vscode-foreground) 10%, transparent)',
});

// ─── Component ───────────────────────────────────────────────────────────────

/**
 * Renderer cho tool create_agent.
 * Dòng 1: badge + tool label + tên agent. Dòng 2: loại · provider/model · email.
 * Chờ người dùng bấm Tạo agent / Hủy; có thể chọn model + account trước khi tạo.
 */
export const CreateAgentRenderer: React.FC<BaseRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isLastItemInList,
  toolOutputs,
  allMessages,
  onToolClick,
  isDisplayOnly,
}) => {
  const {
    agent_type: agentType = '',
    agent_name: agentName = '',
    provider_id: providerId,
    model_id: modelId,
    account_id: accountId,
    account_email: accountEmail,
    _validationError: validationError,
  } = action.params || {};

  const { outputEntry, output, isError, nextUserMessage, isCompleted } = getToolActionStatus({
    messageId,
    actionIndex,
    toolOutputs,
    isActionClicked,
    validationError: validationError,
    allMessages,
  });
  const isCreating = isActionClicked && !outputEntry;

  const { apiUrl } = useSettings();
  const [showModelDrawer, setShowModelDrawer] = useState(false);
  const [selection, setSelection] = useState<ModelSelection | null>(null);
  const [providers, setProviders] = useState<any[]>([]);
  const [isLoadingProviders, setIsLoadingProviders] = useState(false);

  // Params parsed from history lack the picked model, so read it back from the persisted tool result.
  // id thật có thể mang hậu tố _2, _3 nên đọc từ kết quả tool
  const resultText = String(output || nextUserMessage?.content || '');
  const createdId =
    resultText.match(new RegExp(`\\(id: (${action.params?.agent_id}(?:_\\d+)?)\\)`))?.[1] ??
    action.params?.agent_id;
  const saved = resultText
    .split(`(id: ${createdId}) with `)[1]
    ?.match(/^([^/\s]+)\/(\S+) \(account: ([^,)]+)(?:, email: ([^)]+))?\)/);

  const effective: ModelSelection | null =
    selection ??
    (providerId && modelId && accountId
      ? { providerId, modelId, accountId, email: accountEmail }
      : saved
        ? { providerId: saved[1], modelId: saved[2], accountId: saved[3], email: saved[4] }
        : null);

  const canAct = !isCompleted && !isError && !isDisplayOnly;
  const canConfirm = canAct && !!agentType && !!agentName;
  const canPickModel = canAct && !isLoadingProviders;

  const handleSelectModel = (model: {
    providerId: string;
    modelId: string;
    accountId?: string;
    email?: string;
  }) => {
    if (!model.accountId) return;
    const provider = providers.find((p: any) => p.provider_id === model.providerId);
    setSelection({
      providerId: model.providerId,
      modelId: model.modelId,
      accountId: model.accountId,
      email: model.email,
      website: provider?.website,
    });
    setShowModelDrawer(false);
  };

  const handleConfirm = () => {
    if (!canConfirm) return;
    const updatedAction = {
      ...action,
      params: {
        ...action.params,
        ...(effective && {
          provider_id: effective.providerId,
          model_id: effective.modelId,
          account_id: effective.accountId,
          account_email: effective.email,
        }),
      },
    };
    onToolClick(updatedAction, messageId, actionIndex);
  };

  const fetchProviders = async () => {
    try {
      const response = await fetch(`${apiUrl}/v1/providers`);
      const result = await response.json();
      if (result.success) {
        const enabled = result.data.filter((p: any) => p.is_enabled);
        cacheSet(providersKey(PROVIDERS_SCOPE), enabled);
        setProviders(enabled);
      }
    } catch (err) {
      console.error('[CreateAgentRenderer] Failed to fetch providers:', err);
    } finally {
      setIsLoadingProviders(false);
    }
  };

  // Electron: mở modal chọn model — fetch providers (có cache) thay cho useProviders
  const handleOpenModelDrawer = async () => {
    if (!canPickModel) return;
    const cached = cacheGet<any[]>(providersKey(PROVIDERS_SCOPE));
    if (cached) setProviders(cached);
    else setIsLoadingProviders(true);
    setShowModelDrawer(true);
    await fetchProviders();
  };

  const handleRefreshProviders = () => {
    setIsLoadingProviders(true);
    void fetchProviders();
  };

  const handleNoModelClick = () => {
    if (canAct) {
      void handleOpenModelDrawer();
      return;
    }
    window.dispatchEvent(
      new CustomEvent(FOCUS_AGENT_PANEL_EVENT, {
        detail: {
          agentId: createdId,
          title: agentName,
        },
      }),
    );
  };

  const status = isError
    ? 'Create failed'
    : isCreating
      ? 'Creating'
      : isCompleted
        ? ''
        : 'Pending approval';

  const modelText = effective
    ? `${effective.providerId} / ${effective.modelId}`
    : null;

  const subText = (
    <>
      {status ? `${status} · ` : ''}
      <span
        style={{
          cursor: 'pointer',
          ...(modelText ? {} : { fontStyle: 'italic', textDecoration: 'underline' }),
        }}
        onClick={(e) => {
          e.stopPropagation();
          handleNoModelClick();
        }}
      >
        {modelText ?? (canAct ? 'no model — pick one' : 'no model')}
      </span>
      {effective?.email ? ` · ${effective.email}` : ''}
    </>
  );

  const tone = isError ? 'error' : isCompleted ? 'success' : 'pending';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        paddingBottom: '4px',
        marginBottom: isLastItemInList ? '0' : '2px',
      }}
    >
      <ToolCallItem
        toolType="create_agent"
        name={getToolLabel('create_agent')}
        value={
          <>
            {agentName || '—'}
            {agentType && (
              <span
                style={{
                  marginLeft: 6,
                  padding: '1px 6px',
                  borderRadius: 4,
                  fontSize: 10,
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  color: AGENT_REGISTRY[agentType as AgentType]?.color ?? '#A78BFA',
                  background: `color-mix(in srgb, ${AGENT_REGISTRY[agentType as AgentType]?.color ?? '#A78BFA'} 18%, transparent)`,
                }}
              >
                {agentType}
              </span>
            )}
          </>
        }
        subText={subText}
        tone={tone}
        isPartial={isCreating}
      >
        {isError && (
          <ErrorBlock
            content={output || validationError || 'Create agent failed'}
            compact={true}
            maxHeight='300px'
          />
        )}
      </ToolCallItem>

      {canAct && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>

          <button
            type='button'
            style={{
              ...buttonStyle(false, !effective || !canConfirm),
              color: 'var(--vscode-button-background)',
              background:
                'color-mix(in srgb, var(--vscode-button-background) 18%, transparent)',
            }}
            disabled={!effective || !canConfirm}
            onClick={handleConfirm}
          >
            Create agent
          </button>
        </div>
      )}

      {showModelDrawer && (
        <SelectModelAccountModal
          isOpen={showModelDrawer}
          onClose={() => setShowModelDrawer(false)}
          providers={providers}
          isLoadingProviders={isLoadingProviders}
          apiUrl={apiUrl}
          onRefresh={handleRefreshProviders}
          cacheScope={PROVIDERS_SCOPE}
          currentProviderId={effective?.providerId}
          currentModelId={effective?.modelId}
          currentAccountId={effective?.accountId}
          showEffort
          onSelect={handleSelectModel}
        />
      )}
    </div>
  );
};
