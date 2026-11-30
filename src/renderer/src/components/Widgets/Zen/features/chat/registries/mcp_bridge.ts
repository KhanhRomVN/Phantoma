/**
 * ------------------------------------------------------------------
 * Zen MCP Bridge
 * ------------------------------------------------------------------
 * Cầu nối renderer <-> MCP gateway của AIWeb2API. Tool ChatGPT nhìn thấy do
 * từng ZenModule khai báo (`mcpTools`); khi ChatGPT gọi tool, gateway đẩy
 * event `call` về đây và executor của module thực thi.
 *
 * Main functions:
 * - registerMcpScopes() : Đăng ký tool của các module theo scope hiện tại
 * - startMcpBridge()    : Mở kênh SSE nhận tool call từ gateway
 * - stopMcpBridge()     : Đóng kênh SSE
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Types ──
import type { ExecutorContext } from '../types/executor.types';

// ── Registries ──
import { getZenModule, getZenModules } from './module.registry';

// ── Services ──
import { electronWidgetBridge } from '../../../shared/platform/electron-widget-bridge.service';

// ─── Constants ──────────────────────────────────────────────────────────
const API_PREFIX = '/v1/chatgpt-mcp';
const TOOL_TIMEOUT_MS = 120000;

// ─── State ──────────────────────────────────────────────────────────────
let source: EventSource | null = null;
let bridgeApiUrl: string | null = null;

const BRIDGE_CLIENT_ID_KEY = 'zen-mcp-bridge-client-id';
const getBridgeClientId = (): string => {
  try {
    let id = sessionStorage.getItem(BRIDGE_CLIENT_ID_KEY);
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem(BRIDGE_CLIENT_ID_KEY, id);
    }
    return id;
  } catch {
    return `zen-mcp-${Date.now()}`;
  }
};

// ─── Helpers ────────────────────────────────────────────────────────────
const post = (apiUrl: string, path: string, body: unknown): Promise<Response> =>
  fetch(`${apiUrl}${API_PREFIX}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

const errMsg = (e: unknown): string => (e instanceof Error ? e.message : String(e));

const buildContext = (moduleId: string, projectId: string): ExecutorContext => {
  const services = getZenModule(moduleId)?.services;
  const worktree = services?.getWorktreeById?.(projectId);
  const project = worktree ? undefined : services?.getProjectById?.(projectId);
  return {
    setToolOutputs: () => {},
    getToolTimeout: () => TOOL_TIMEOUT_MS,
    extensionService: electronWidgetBridge,
    messageDispatcher: null,
    moduleId,
    folderPath: worktree?.path ?? project?.explorerRoot ?? project?.path ?? null,
  };
};

const handleCall = async (apiUrl: string, data: any): Promise<void> => {
  const { call_id: callId, scope, name, arguments: args } = data ?? {};
  console.warn('[DEBUG][McpBridge] call', { callId, scope, name, args });
  try {
    const [moduleId, ...rest] = String(scope).split(':');
    const projectId = rest.join(':');
    const mod = getZenModule(moduleId);
    if (!mod) throw new Error(`unknown module for scope: ${scope}`);
    if (!mod.mcpTools?.some((t) => t.name === name) || !mod.executors[name]) {
      throw new Error(`tool '${name}' is not exposed by module '${moduleId}'`);
    }
    const allowed = mod.getMcpToolNames?.();
    if (allowed && !allowed.includes(name)) {
      throw new Error(`tool '${name}' is not available in the current mode`);
    }
    const ctx = buildContext(moduleId, projectId);
    console.warn('[DEBUG][McpBridge] resolved', {
      scope,
      moduleId,
      projectId,
      folderPath: ctx.folderPath,
    });
    if (!ctx.folderPath) throw new Error(`project not found for scope: ${scope}`);
    const output = await mod.executors[name]({ type: name, params: args ?? {} }, ctx, {
      bypassIgnore: false,
    });
    await post(apiUrl, 'bridge/results', { call_id: callId, output: output ?? '' });
  } catch (err) {
    console.warn('[DEBUG][McpBridge] call failed', { callId, name, error: errMsg(err) });
    await post(apiUrl, 'bridge/results', { call_id: callId, error: errMsg(err) });
  }
};

// ─── Functions ──────────────────────────────────────────────────────────
export const registerMcpScopes = async (apiUrl: string): Promise<void> => {
  for (const mod of getZenModules()) {
    if (!mod.mcpTools?.length) continue;
    const scope = mod.getConversationScope?.();
    console.warn('[DEBUG][McpBridge] register scope', { module: mod.id, scope });
    if (!scope) continue;
    const allowed = mod.getMcpToolNames?.();
    const tools = allowed ? mod.mcpTools.filter((t) => allowed.includes(t.name)) : mod.mcpTools;
    console.warn('[DEBUG][McpBridge] tools to register', {
      scope,
      total: mod.mcpTools.length,
      sent: tools.length,
      names: tools.map((t) => t.name),
    });
    try {
      await post(apiUrl, 'tools', {
        scope,
        tools,
        client_id: getBridgeClientId(),
      });
    } catch (err) {
      console.warn('[DEBUG][McpBridge] register failed', { scope, error: errMsg(err) });
    }
  }
};

export const stopMcpBridge = (): void => {
  source?.close();
  source = null;
  bridgeApiUrl = null;
};

export const startMcpBridge = async (apiUrl: string): Promise<void> => {
  if (source && bridgeApiUrl === apiUrl && source.readyState !== EventSource.CLOSED) {
    await registerMcpScopes(apiUrl);
    return;
  }
  stopMcpBridge();
  bridgeApiUrl = apiUrl;
  const es = new EventSource(
    `${apiUrl}${API_PREFIX}/bridge/events?client_id=${encodeURIComponent(getBridgeClientId())}`,
  );
  source = es;
  es.addEventListener('open', () => {
    console.warn('[DEBUG][McpBridge] connected');
    void registerMcpScopes(apiUrl);
  });
  es.addEventListener('call', (ev) => {
    void handleCall(apiUrl, JSON.parse((ev as MessageEvent).data));
  });
  es.addEventListener('error', () => console.warn('[DEBUG][McpBridge] SSE error (auto-retry)'));
  await registerMcpScopes(apiUrl);
};
