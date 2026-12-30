/**
 * ------------------------------------------------------------------
 * Recon Module Definition
 * ------------------------------------------------------------------
 * Đăng ký Recon module vào Zen: tool registry, executor, parser,
 * renderer, system prompt của từng agent và services.
 *
 * Main constants:
 * - reconModule : ZenModule chứa tagRegistry, executors, parsers, renderers, prompts
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
// ── Tools ──
import { RECON_TAG_REGISTRY } from './agent/tag-registry';
import { executeListTabs, parseListTabs } from './agent/tools/list-tabs';
import { executeCreateTab, parseCreateTab } from './agent/tools/create-tab';
import { executeCloseTab, parseCloseTab } from './agent/tools/close-tab';
import { executeSwitchTab, parseSwitchTab } from './agent/tools/switch-tab';
import { executeNavigate, parseNavigate } from './agent/tools/navigate';
import { executeBack, parseBack } from './agent/tools/back';
import { executeForward, parseForward } from './agent/tools/forward';
import { executeReload, parseReload } from './agent/tools/reload';
import {
  executeGetPageContent,
  parseGetPageContent,
} from './agent/tools/get-page-content';
import {
  executeListElements,
  parseListElements,
} from './agent/tools/list-elements';
import { executeClickElement, parseClickElement } from './agent/tools/click-element';
import { executeFillInput, parseFillInput } from './agent/tools/fill-input';
import { executePressKey, parsePressKey } from './agent/tools/press-key';
import { executeScroll, parseScroll } from './agent/tools/scroll';
import {
  executeCaptureScreenshot,
  parseCaptureScreenshot,
  getLastScreenshotFileId,
  clearLastScreenshotFileId,
} from './agent/tools/capture-screenshot';
import {
  executeSelectOption,
  parseSelectOption,
} from './agent/tools/select-option';
import { executeWaitFor, parseWaitFor } from './agent/tools/wait-for';
import {
  executeScrollToElement,
  parseScrollToElement,
} from './agent/tools/scroll-to-element';
import { executeListFrames, parseListFrames } from './agent/tools/list-frames';
import { executeHover, parseHover } from './agent/tools/hover';
import { executeClearInput, parseClearInput } from './agent/tools/clear-input';
import { executeUploadFile, parseUploadFile } from './agent/tools/upload-file';
import { executeEvaluateJs, parseEvaluateJs } from './agent/tools/evaluate-js';

// ── Prompts ──
import { buildAgentPrompt } from './agent/agent.registry';
import { CAPABILITIES as RECON_ORCHESTRATOR_CAPABILITIES } from './agent/prompts/delegation/orchestrator/config';
import { CAPABILITIES as RECON_PLANNER_CAPABILITIES } from './agent/prompts/delegation/planner/config';
import { CAPABILITIES as RECON_WEB_CAPABILITIES } from './agent/prompts/delegation/web-collector/config';
import { CAPABILITIES as RECON_LOCAL_CAPABILITIES } from './agent/prompts/delegation/local-operator/config';
import { CAPABILITIES as RECON_VERIFIER_CAPABILITIES } from './agent/prompts/delegation/verifier/config';
import { CAPABILITIES as RECON_SYNTH_CAPABILITIES } from './agent/prompts/delegation/synthesizer/config';

// ── Utils ──
import { ZenModule } from '@renderer/widgets/Zen/features/chat/types/agent/zen_module.types';
import { rendererMapFromGlob } from '@renderer/widgets/Zen/features/chat/utils/renderer_helpers';

// ─── Functions ───────────────────────────────────────────────────────────────
const unwrap =
  (fn: any): ZenModule['executors'][string] =>
  async (a) => {
    const r = await fn(a.params || {});
    return r.success ? r.output || null : r.error || null;
  };

const executorFns: Record<string, any> = {
  list_tabs: executeListTabs,
  create_tab: executeCreateTab,
  close_tab: executeCloseTab,
  switch_tab: executeSwitchTab,
  navigate: executeNavigate,
  back: executeBack,
  forward: executeForward,
  reload: executeReload,
  get_page_content: executeGetPageContent,
  list_elements: executeListElements,
  click_element: executeClickElement,
  fill_input: executeFillInput,
  press_key: executePressKey,
  scroll: executeScroll,
  capture_screenshot: executeCaptureScreenshot,
  select_option: executeSelectOption,
  wait_for: executeWaitFor,
  scroll_to_element: executeScrollToElement,
  list_frames: executeListFrames,
  hover: executeHover,
  clear_input: executeClearInput,
  upload_file: executeUploadFile,
  evaluate_js: executeEvaluateJs,
};

const parserFns: Record<string, any> = {
  list_tabs: parseListTabs,
  create_tab: parseCreateTab,
  close_tab: parseCloseTab,
  switch_tab: parseSwitchTab,
  navigate: parseNavigate,
  back: parseBack,
  forward: parseForward,
  reload: parseReload,
  get_page_content: parseGetPageContent,
  list_elements: parseListElements,
  click_element: parseClickElement,
  fill_input: parseFillInput,
  press_key: parsePressKey,
  scroll: parseScroll,
  capture_screenshot: parseCaptureScreenshot,
  select_option: parseSelectOption,
  wait_for: parseWaitFor,
  scroll_to_element: parseScrollToElement,
  list_frames: parseListFrames,
  hover: parseHover,
  clear_input: parseClearInput,
  upload_file: parseUploadFile,
  evaluate_js: parseEvaluateJs,
};

// ─── Constants ───────────────────────────────────────────────────────────────
export const reconModule: ZenModule = {
  tagRegistry: RECON_TAG_REGISTRY,
  id: 'recon',
  services: {
    getLastScreenshotFileId,
    clearLastScreenshotFileId,
  },
  executors: Object.fromEntries(Object.entries(executorFns).map(([k, fn]) => [k, unwrap(fn)])),
  parsers: Object.fromEntries(
    Object.entries(parserFns).map(([k, fn]) => [k, (inner: string) => fn(inner) || {}]),
  ),
  renderers: rendererMapFromGlob(import.meta.glob('./agent/tools/*/*.renderer.tsx', { eager: true })),
  prompts: {
    systemPrompts: new Map([
      [
        'orchestrator',
        {
          getCapabilities: () => RECON_ORCHESTRATOR_CAPABILITIES,
          buildPrompt: (config: any) => buildAgentPrompt('orchestrator', config),
        },
      ],
      [
        'recon_planner',
        {
          getCapabilities: () => RECON_PLANNER_CAPABILITIES,
          buildPrompt: (config: any) => buildAgentPrompt('recon_planner', config),
        },
      ],
      [
        'recon_web',
        {
          getCapabilities: () => RECON_WEB_CAPABILITIES,
          buildPrompt: (config: any) => buildAgentPrompt('recon_web', config),
        },
      ],
      [
        'recon_local',
        {
          getCapabilities: () => RECON_LOCAL_CAPABILITIES,
          buildPrompt: (config: any) => buildAgentPrompt('recon_local', config),
        },
      ],
      [
        'recon_verifier',
        {
          getCapabilities: () => RECON_VERIFIER_CAPABILITIES,
          buildPrompt: (config: any) => buildAgentPrompt('recon_verifier', config),
        },
      ],
      [
        'recon_synthesizer',
        {
          getCapabilities: () => RECON_SYNTH_CAPABILITIES,
          buildPrompt: (config: any) => buildAgentPrompt('recon_synthesizer', config),
        },
      ],
    ]),
  },
};

export default reconModule;
