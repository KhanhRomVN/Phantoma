/**
 * ------------------------------------------------------------------
 * Emulate Module Definition
 * ------------------------------------------------------------------
 * Đăng ký Emulate module vào Zen: tool registry, executor, parser,
 * renderer, system prompt của từng agent và services.
 *
 * Main constants:
 * - emulateModule : ZenModule chứa tagRegistry, executors, parsers, renderers, prompts
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import { EMULATE_TAG_REGISTRY } from './agent/tag-registry';
import { executeListHttps, parseListHttps } from './agent/tools/list-https';
import { executeListHosts, parseListHosts } from './agent/tools/list-hosts';
import { executeListSources, parseListSources } from './agent/tools/list-sources';
import { executeListResources, parseListResources } from './agent/tools/list-resources';
import { executeGetSourceDetail, parseGetSourceDetail } from './agent/tools/get-source-detail';
import { executeGetResourceContent, parseGetResourceContent } from './agent/tools/get-resource-content';
import { executeGetHttpsDetail, parseGetHttpsDetail } from './agent/tools/get-https-detail';
import { executeApplyFilter, parseApplyFilter } from './agent/tools/apply-filter';
import { executeSendToFuzzer, parseSendToFuzzer } from './agent/tools/send-to-fuzzer';
import { executeListFuzzers, parseListFuzzers } from './agent/tools/list-fuzzers';
import { executeDeleteFuzzer, parseDeleteFuzzer } from './agent/tools/delete-fuzzer';
import { executeGetFuzzerDetail, parseGetFuzzerDetail } from './agent/tools/get-fuzzer-detail';
import { executeUpdateFuzzerContent, parseUpdateFuzzerContent } from './agent/tools/update-fuzzer-content';
import { executeRunFuzzer, parseRunFuzzer } from './agent/tools/run-fuzzer';
import { executeListReports, parseListReports } from './agent/tools/list-reports';
import { executeCreateReport, parseCreateReport } from './agent/tools/create-report';
import { executeReadReport, parseReadReport } from './agent/tools/read-report';
import { executeUpdateReport, parseUpdateReport } from './agent/tools/update-report';
import {
  getTrafficSummary,
  getCurrentFilter,
  getFilterText,
} from './shared/services/emulate-context.service';
import { buildAgentPrompt } from './agent/agent.registry';
import { CAPABILITIES as EMULATE_CAPABILITIES } from './agent/prompts/standard/emulate/config';
import {
  buildTrafficContext,
  buildEmptyTrafficContext,
  buildFilterContext,
  buildEmptyFilterContext,
} from './agent/prompts/standard/emulate';
import { ZenModule } from '@renderer/widgets/Zen/features/chat/types/agent/zen_module.types';
import { rendererMapFromGlob } from '@renderer/widgets/Zen/features/chat/utils/renderer_helpers';

export const emulateModule: ZenModule = {
  tagRegistry: EMULATE_TAG_REGISTRY,
  id: 'emulate',
  services: {
    getTrafficSummary,
    getCurrentFilter,
    getFilterText,
    buildTrafficContext,
    buildEmptyTrafficContext,
    buildFilterContext,
    buildEmptyFilterContext,
  },
  executors: {
    list_https: async (a) => executeListHttps(a.params || {}),
    list_hosts: async () => executeListHosts(),
    list_sources: async (a) => executeListSources(a.params || {}),
    list_resources: async (a) => executeListResources(a.params || {}),
    get_source_detail: async (a) => executeGetSourceDetail((a.params || {}) as Parameters<typeof executeGetSourceDetail>[0]),
    get_resource_content: async (a) => executeGetResourceContent((a.params || {}) as Parameters<typeof executeGetResourceContent>[0]),
    get_https_detail: async (a) => executeGetHttpsDetail((a.params || {}) as Parameters<typeof executeGetHttpsDetail>[0]),
    apply_filter: async (a) => executeApplyFilter(a.params || {}),
    send_to_fuzzer: async (a, c) => executeSendToFuzzer((a.params || {}) as Parameters<typeof executeSendToFuzzer>[0], c.activeTargetId),
    list_fuzzers: async (_a, c) => executeListFuzzers(c.activeTargetId),
    delete_fuzzer: async (a, c) => executeDeleteFuzzer((a.params || {}) as Parameters<typeof executeDeleteFuzzer>[0], c.activeTargetId),
    get_fuzzer_detail: async (a, c) => executeGetFuzzerDetail((a.params || {}) as Parameters<typeof executeGetFuzzerDetail>[0], c.activeTargetId),
    update_fuzzer_content: async (a, c) =>
      executeUpdateFuzzerContent((a.params || {}) as Parameters<typeof executeUpdateFuzzerContent>[0], c.activeTargetId),
    run_fuzzer: async (a, c) => executeRunFuzzer((a.params || {}) as Parameters<typeof executeRunFuzzer>[0], c.activeTargetId),
    list_reports: async (_a, c) => executeListReports(c.activeTargetId),
    create_report: async (a, c) => executeCreateReport((a.params || {}) as Parameters<typeof executeCreateReport>[0], c.activeTargetId),
    read_report: async (a, c) => executeReadReport((a.params || {}) as Parameters<typeof executeReadReport>[0], c.activeTargetId),
    update_report: async (a, c) => executeUpdateReport((a.params || {}) as Parameters<typeof executeUpdateReport>[0], c.activeTargetId),
  },
  parsers: {
    list_https: parseListHttps,
    get_https_detail: parseGetHttpsDetail,
    list_hosts: parseListHosts,
    list_sources: parseListSources,
    list_resources: parseListResources,
    get_source_detail: parseGetSourceDetail,
    get_resource_content: parseGetResourceContent,
    apply_filter: parseApplyFilter,
    send_to_fuzzer: parseSendToFuzzer,
    list_fuzzers: parseListFuzzers,
    delete_fuzzer: parseDeleteFuzzer,
    get_fuzzer_detail: parseGetFuzzerDetail,
    update_fuzzer_content: parseUpdateFuzzerContent,
    run_fuzzer: parseRunFuzzer,
    list_reports: parseListReports,
    create_report: parseCreateReport,
    read_report: parseReadReport,
    update_report: parseUpdateReport,
  },
  renderers: rendererMapFromGlob(import.meta.glob('./agent/tools/*/*.renderer.tsx', { eager: true })),
  prompts: {
    systemPrompts: new Map([
      [
        'emulate',
        {
          getCapabilities: () => EMULATE_CAPABILITIES,
          buildPrompt: (config: any) => buildAgentPrompt('emulate', config),
        },
      ],
    ]),
  },
};

export default emulateModule;
