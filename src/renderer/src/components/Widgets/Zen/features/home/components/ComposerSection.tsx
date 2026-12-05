/**
 * ComposerSection — vùng nhập liệu của Home.
 * Sở hữu: draft, file handling, attachments, model/account, toggles, previews, send orchestration.
 */

import { electronWidgetBridge } from '@renderer/components/Widgets/Zen/shared/platform/electron-widget-bridge.service';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useComposerDraft } from '../hooks/useComposerDraft';
import { useWorkflowAgentSync } from '@renderer/components/Widgets/Zen/context/WorkflowAgentContext';
import { useSettings } from '@renderer/components/Widgets/Zen/context/SettingsContext';
import { useModelAccount } from '@renderer/components/Widgets/Zen/shared/hooks/useModelAccount';
import { useToolFormatSettings } from '@renderer/components/Widgets/Zen/shared/hooks/useToolFormatSettings';
import { useFileHandling } from '@renderer/components/Widgets/Zen/shared/files/useFileHandling';
import FilesPreviews from '../../composer/components/FilesPreviews';
import Composer from '../../composer/Composer';
import { useMcpHeartbeat } from '../hooks/useMcpHeartbeat';

export interface SendOverrides {
  useSkillEnabled?: boolean;
  memoryEnabled?: boolean;
  toolFormat?: 'xml' | 'json';
  workflowAgentId?: 'orchestrator' | 'planner' | 'executor' | 'reviewer' | null;
}

interface ComposerSectionProps {
  folderPath: string | null;
  onSendMessage: (
    content: string,
    files: any[],
    model: any,
    account: any,
    conversationOverrides?: SendOverrides,
  ) => void;
}

const ComposerSection: React.FC<ComposerSectionProps> = ({ folderPath, onSendMessage }) => {
  const workflowSync = useWorkflowAgentSync();
  const workflowAgentId = workflowSync?.agentType ?? workflowSync?.agentId ?? undefined;
  const isLockedByWorkflow = !!workflowSync && workflowSync.agentId !== 'orchestrator';

  const {
    useSkillEnabled: globalUseSkillEnabled,
    setUseSkillEnabled,
    memoryEnabled: globalMemoryEnabled,
    setMemoryEnabled,
    apiUrl,
  } = useSettings();

  const { currentModel, setCurrentModel, currentAccount, setCurrentAccount } =
    useModelAccount(folderPath);

  // Fetch provider info to enrich account with connection_type if missing
  useEffect(() => {
    if (
      !currentAccount?.id ||
      currentAccount.connection_type ||
      !apiUrl ||
      !currentModel?.providerId
    )
      return;
    fetch(`${apiUrl}/v1/providers`)
      .then((res) => res.json())
      .then((result) => {
        const provider = result?.data?.find(
          (p: any) => p.provider_id?.toLowerCase() === currentModel.providerId?.toLowerCase(),
        );
        if (provider?.connection_type) {
          setCurrentAccount((prev: any) => ({
            ...prev,
            connection_type: provider.connection_type,
          }));
        }
      })
      .catch((err) => {
        console.warn('[ComposerSection] failed to fetch provider info:', err);
      });
  }, [currentAccount, currentModel, apiUrl, setCurrentAccount]);

  const [mcpBrowserClosed, setMcpBrowserClosed] = useState(false);
  const [mcpBrowserVerified, setMcpBrowserVerified] = useState(false);
  const [mcpOpening, setMcpOpening] = useState(false);
  const [mcpOpenError, setMcpOpenError] = useState<string | null>(null);
  const [mcpIsMcpProvider, setMcpIsMcpProvider] = useState(false);
  const [otherWindows, setOtherWindows] = useState(0);

  const [modelPickerRequest, setModelPickerRequest] = useState(0);
  const mcpProviderId = currentModel?.providerId;
  const mcpAccountId = currentAccount?.id;
  const mcpAccountConflict = mcpIsMcpProvider && !!mcpAccountId && otherWindows > 0;
  const openMcpBrowser = async (): Promise<void> => {
    if (!mcpAccountId || mcpOpening) return;
    setMcpOpening(true);
    try {
      const email = currentAccount?.email;
      const profileFolder = currentAccount?.profile_folder;

      if (!email) {
        setMcpOpenError('Account không có email');
        return;
      }

      if (profileFolder) {
        const createRes = await fetch(`${apiUrl}/v1/mcp/${mcpProviderId}/sessions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, profile_folder: profileFolder }),
        });
        const createResult = await createRes.json();
        if (!createResult.success) {
          setMcpOpenError(createResult.message ?? 'Không tạo được session');
          return;
        }
      }
      const res = await (
        await fetch(
          `${apiUrl}/v1/mcp/${mcpProviderId}/sessions/${encodeURIComponent(email)}/open`,
          {
            method: 'POST',
          },
        )
      ).json();
      if (res?.success) {
        setMcpOpenError(null);
        setMcpBrowserClosed(false);
      } else {
        setMcpOpenError(res?.message ?? 'Không mở được browser');
      }
    } catch (err) {
      setMcpOpenError(err instanceof Error ? err.message : String(err));
    } finally {
      setMcpOpening(false);
    }
  };
  useEffect(() => {
    if (!mcpProviderId || !apiUrl) {
      setMcpBrowserClosed(false);
      setMcpIsMcpProvider(false);
      void import('../../chat/registries/mcp_bridge').then((m) => m.stopMcpBridge());
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setMcpBrowserVerified(false);
    const poll = async (): Promise<void> => {
      try {
        const providersRes = await (await fetch(`${apiUrl}/v1/providers`)).json();
        const provider = (providersRes?.data ?? []).find(
          (p: any) => p.provider_id?.toLowerCase() === mcpProviderId.toLowerCase(),
        );
        if (provider?.connection_type !== 'mcp') {
          if (!cancelled) {
            setMcpBrowserClosed(false);
            setMcpIsMcpProvider(false);
          }
          const { stopMcpBridge } = await import('../../chat/registries/mcp_bridge');
          stopMcpBridge();
          return;
        }
        if (!cancelled) setMcpIsMcpProvider(true);
        // ASSUMED: startMcpBridge idempotent — giữ SSE + đăng ký lại scope sau khi AIWeb2API restart
        const { startMcpBridge } = await import('../../chat/registries/mcp_bridge');
        await startMcpBridge(apiUrl);

        if (!mcpAccountId) {
          if (!cancelled) setMcpBrowserClosed(true);
        } else {
          // FIXED: Dùng email thay vì database account ID cho status check
          const email = currentAccount?.email;
          if (!email) {
            if (!cancelled) setMcpBrowserClosed(true);
          } else {
            const statusRes = await (
              await fetch(
                `${apiUrl}/v1/mcp/${mcpProviderId}/sessions/${encodeURIComponent(email)}/status`,
              )
            ).json();
            if (!cancelled) {
              setMcpBrowserClosed(statusRes?.data?.alive !== true);
              setMcpBrowserVerified(statusRes?.data?.alive === true);
            }
          }
        }
        if (!cancelled) timer = setTimeout(poll, 5000);
      } catch (err) {
        if (!cancelled) timer = setTimeout(poll, 5000);
      }
    };
    poll();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [apiUrl, mcpProviderId, mcpAccountId]);

  // --- MCP Heartbeat ---
  const isMcpProvider = currentAccount?.connection_type === 'mcp';
  const shouldRunHeartbeat =
    isMcpProvider &&
    !!currentAccount?.email &&
    !!currentModel?.providerId &&
    !!apiUrl &&
    !mcpBrowserClosed &&
    mcpBrowserVerified;

  useMcpHeartbeat({
    apiUrl,
    providerId: currentModel?.providerId,
    email: currentAccount?.email,
    enabled: shouldRunHeartbeat,
    onLost: () => {
      console.warn('[ComposerSection] MCP session lost, clearing account');
      setCurrentAccount(null);
    },
  });

  const { toolFormat: conversationToolFormat, toggleToolFormat: toggleConversationToolFormat } =
    useToolFormatSettings(currentModel?.providerId, currentModel?.id);

  const [conversationUseSkillEnabled, setConversationUseSkillEnabled] =
    useState(globalUseSkillEnabled);
  const [conversationMemoryEnabled, setConversationMemoryEnabled] = useState(globalMemoryEnabled);

  const { message, setMessage, clearDraft } = useComposerDraft(folderPath);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [attachedItems, setAttachedItems] = useState<any[]>([]);

  const handleAddAttachedItem = useCallback((item: any) => {
    setAttachedItems((prev) => [...prev, item]);
  }, []);

  const handleRemoveAttachedItem = useCallback((id: string) => {
    setAttachedItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const {
    uploadedFiles,
    fileInputRef,
    externalFileInputRef,
    handlePaste,
    handleFileSelect,
    handleFileInputChange,
    removeFile,
    handleExternalFileInputChange,
    handleDragOver,
    handleDrop,
    clearFiles,
  } = useFileHandling({
    accountId: currentAccount?.id,
    onAddAttachedItem: handleAddAttachedItem,
  });

  const handleSend = useCallback(
    (model: any, account: any) => {
      if (!message.trim() && uploadedFiles.length === 0 && attachedItems.length === 0) return;
      onSendMessage(message, [...uploadedFiles, ...attachedItems], model, account, {
        useSkillEnabled: conversationUseSkillEnabled,
        memoryEnabled: conversationMemoryEnabled,
        toolFormat: conversationToolFormat,
        workflowAgentId: workflowAgentId as SendOverrides['workflowAgentId'],
      });
      setMessage('');
      clearDraft();
      clearFiles();
      setAttachedItems([]);
    },
    [
      message,
      uploadedFiles,
      attachedItems,
      onSendMessage,
      setMessage,
      clearDraft,
      clearFiles,
      conversationUseSkillEnabled,
      conversationMemoryEnabled,
      conversationToolFormat,
      workflowAgentId,
    ],
  );

  const handleTextareaChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => setMessage(e.target.value),
    [setMessage],
  );

  const handleOpenImage = useCallback((file: { content: any; name: string }) => {
    electronWidgetBridge.postMessage({
      command: 'openTempImage',
      content: file.content,
      filename: file.name,
    });
  }, []);

  // Các callback rỗng / giá trị cố định bên dưới là contract hiện tại của MessageInput;
  // chỉ bỏ sau khi xác minh Composer public contract (xem plan §10.2).
  const noop = useCallback(() => {}, []);

  return (
    <div
      className="shrink-0 bg-transparent"
      style={{ maxWidth: '680px', margin: '0 auto', width: '100%', boxSizing: 'border-box' }}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        style={{ display: 'none' }}
        onChange={handleFileInputChange}
        accept="image/*,text/*"
      />
      <input
        ref={externalFileInputRef}
        type="file"
        multiple
        style={{ display: 'none' }}
        onChange={handleExternalFileInputChange}
      />
      <FilesPreviews
        uploadedFiles={uploadedFiles}
        attachedItems={attachedItems}
        onRemoveFile={removeFile}
        onRemoveAttachedItem={handleRemoveAttachedItem}
        onOpenImage={handleOpenImage}
        onAttachedItemClick={noop}
      />
      <div
        className={isLockedByWorkflow ? 'opacity-50 pointer-events-none select-none' : undefined}
        {...(isLockedByWorkflow ? ({ inert: '' } as object) : {})}
      >
        <Composer
          message={message}
          setMessage={setMessage}
          isHistoryMode={false}
          uploadedFiles={uploadedFiles}
          attachedItems={attachedItems}
          textareaRef={textareaRef as React.RefObject<HTMLTextAreaElement>}
          handleTextareaChange={handleTextareaChange}
          handleKeyDown={noop}
          handlePaste={handlePaste}
          handleDragOver={handleDragOver}
          handleDrop={handleDrop}
          handleFileSelect={handleFileSelect}
          onOpenProjectStructure={noop}
          showChangesDropdown={false}
          setShowChangesDropdown={noop}
          messages={[]}
          handleSend={handleSend}
          hasProjectContext={false}
          onOpenProjectContext={noop}
          folderPath={folderPath}
          isConversationStarted={false}
          currentModel={currentModel}
          setCurrentModel={setCurrentModel}
          currentAccount={currentAccount}
          setCurrentAccount={setCurrentAccount}
          isProcessing={false}
          isStreaming={false}
          conversationUseSkillEnabled={conversationUseSkillEnabled}
          conversationMemoryEnabled={conversationMemoryEnabled}
          conversationToolFormat={conversationToolFormat}
          onConversationUseSkillToggle={() => {
            const next = !conversationUseSkillEnabled;
            setConversationUseSkillEnabled(next);
            setUseSkillEnabled(next);
          }}
          onConversationMemoryToggle={() => {
            const next = !conversationMemoryEnabled;
            setConversationMemoryEnabled(next);
            setMemoryEnabled(next);
          }}
          onConversationToolFormatToggle={(format) => toggleConversationToolFormat(format)}
          isSendBlocked={mcpAccountConflict || mcpBrowserClosed}

          sendBlockedReason={
            mcpBrowserClosed
              ? 'The current provider has no browser profile open.'
              : mcpAccountConflict
                ? 'Account này đang được project khác sử dụng.'
                : undefined
          }
          modelPickerRequest={modelPickerRequest}
          onPresenceChange={setOtherWindows}
        />
      </div>
      {mcpAccountConflict && (
        <div
          className="text-left text-xs opacity-80"
          style={{ padding: '0 16px 12px', marginTop: '-6px' }}
        >
          Account này đang được project khác sử dụng (2 projectId cùng lúc).{' '}
          <button
            type="button"
            onClick={() => setModelPickerRequest((n) => n + 1)}
            className="cursor-pointer underline"
            style={{ color: 'var(--accent, #3b82f6)' }}
          >
            Chọn account khác
          </button>
        </div>
      )}
      {mcpBrowserClosed && (
        <div
          className="text-left text-xs opacity-80"
          style={{ padding: '0 16px 12px', marginTop: '-6px' }}
        >
          The current provider has no browser profile open.{' '}
          {mcpAccountId ? (
            <button
              type="button"
              onClick={openMcpBrowser}
              disabled={mcpOpening}
              className="cursor-pointer underline"
              style={{ color: 'var(--accent, #3b82f6)' }}
            >
              {mcpOpening ? 'Opening browser...' : 'Open the selected browser profile'}
            </button>
          ) : (
            <span>Hãy chọn account để mở browser profile tương ứng.</span>
          )}
          {mcpOpenError && (
            <div style={{ color: 'var(--error, #ef4444)' }}>Lỗi: {mcpOpenError}</div>
          )}
        </div>
      )}
    </div>
  );
};

export default ComposerSection;
