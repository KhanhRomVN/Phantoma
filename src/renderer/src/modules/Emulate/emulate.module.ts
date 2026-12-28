import { EMULATE_TAG_REGISTRY } from './shared/constants/tag-registry';
import {
  getTrafficSummary,
  getCurrentFilter,
  getFilterText,
} from './shared/services/emulate-context.service';
import { CAPABILITIES as EMULATE_CAPABILITIES } from './agent/prompts/filter-agent/config';
import {
  buildPromptForMode as buildEmulatePrompt,
  buildTrafficContext,
  buildEmptyTrafficContext,
  buildFilterContext,
  buildEmptyFilterContext,
} from './agent/prompts/filter-agent';
import { executeListHttps } from './agent/tools/list-https/list-https.executor';
import { executeListHosts } from './agent/tools/list-hosts/list-hosts.executor';
import { executeListSources } from './agent/tools/list-sources/list-sources.executor';
import { executeListResources } from './agent/tools/list-resources/list-resources.executor';
import { executeGetSourceDetail } from './agent/tools/get-source-detail/get-source-detail.executor';
import { executeGetResourceContent } from './agent/tools/get-resource-content/get-resource-content.executor';
import { executeGetHttpsDetail } from './agent/tools/get-https-detail/get-https-detail.executor';
import { executeApplyFilter } from './agent/tools/apply-filter/apply-filter.executor';
import { executeSendToFuzzer } from './agent/tools/send-to-fuzzer/send-to-fuzzer.executor';
import { executeListFuzzers } from './agent/tools/list-fuzzers/list-fuzzers.executor';
import { executeDeleteFuzzer } from './agent/tools/delete-fuzzer/delete-fuzzer.executor';
import { executeGetFuzzerDetail } from './agent/tools/get-fuzzer-detail/get-fuzzer-detail.executor';
import { executeUpdateFuzzerContent } from './agent/tools/update-fuzzer-content/update-fuzzer-content.executor';
import { executeRunFuzzer } from './agent/tools/run-fuzzer/run-fuzzer.executor';
import { executeListReports } from './agent/tools/list-reports/list-reports.executor';
import { executeCreateReport } from './agent/tools/create-report/create-report.executor';
import { executeReadReport } from './agent/tools/read-report/read-report.executor';
import { executeUpdateReport } from './agent/tools/update-report/update-report.executor';
import { parseListHttps } from './agent/tools/list-https/list-https.parser';
import { parseGetHttpsDetail } from './agent/tools/get-https-detail/get-https-detail.parser';
import { parseListHosts } from './agent/tools/list-hosts/list-hosts.parser';
import { parseListSources } from './agent/tools/list-sources/list-sources.parser';
import { parseListResources } from './agent/tools/list-resources/list-resources.parser';
import { parseGetSourceDetail } from './agent/tools/get-source-detail/get-source-detail.parser';
import { parseGetResourceContent } from './agent/tools/get-resource-content/get-resource-content.parser';
import { parseApplyFilter } from './agent/tools/apply-filter/apply-filter.parser';
import { parseSendToFuzzer } from './agent/tools/send-to-fuzzer/send-to-fuzzer.parser';
import { parseListFuzzers } from './agent/tools/list-fuzzers/list-fuzzers.parser';
import { parseDeleteFuzzer } from './agent/tools/delete-fuzzer/delete-fuzzer.parser';
import { parseGetFuzzerDetail } from './agent/tools/get-fuzzer-detail/get-fuzzer-detail.parser';
import { parseUpdateFuzzerContent } from './agent/tools/update-fuzzer-content/update-fuzzer-content.parser';
import { parseRunFuzzer } from './agent/tools/run-fuzzer/run-fuzzer.parser';
import { parseListReports } from './agent/tools/list-reports/list-reports.parser';
import { parseCreateReport } from './agent/tools/create-report/create-report.parser';
import { parseReadReport } from './agent/tools/read-report/read-report.parser';
import { parseUpdateReport } from './agent/tools/update-report/update-report.parser';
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
    get_source_detail: async (a) => executeGetSourceDetail(a.params || {}),
    get_resource_content: async (a) => executeGetResourceContent(a.params || {}),
    get_https_detail: async (a) => executeGetHttpsDetail(a.params || {}),
    apply_filter: async (a) => executeApplyFilter(a.params || {}),
    send_to_fuzzer: async (a, c) => executeSendToFuzzer(a.params || {}, c.activeTargetId),
    list_fuzzers: async (_a, c) => executeListFuzzers(c.activeTargetId),
    delete_fuzzer: async (a, c) => executeDeleteFuzzer(a.params || {}, c.activeTargetId),
    get_fuzzer_detail: async (a, c) => executeGetFuzzerDetail(a.params || {}, c.activeTargetId),
    update_fuzzer_content: async (a, c) =>
      executeUpdateFuzzerContent(a.params || {}, c.activeTargetId),
    run_fuzzer: async (a, c) => executeRunFuzzer(a.params || {}, c.activeTargetId),
    list_reports: async (_a, c) => executeListReports(c.activeTargetId),
    create_report: async (a, c) => executeCreateReport(a.params || {}, c.activeTargetId),
    read_report: async (a, c) => executeReadReport(a.params || {}, c.activeTargetId),
    update_report: async (a, c) => executeUpdateReport(a.params || {}, c.activeTargetId),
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
          buildPrompt: buildEmulatePrompt,
        },
      ],
    ]),
  },
};

export default emulateModule;
