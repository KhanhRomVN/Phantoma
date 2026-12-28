import { extractParamValue } from '@renderer/widgets/Zen/features/chat/utils/tool_parser.util';
export interface GetSourceDetailParams {
  filepath: string;
}

/**
 * Parse get_source_detail tag from AI response.
 * Format: <get_source_detail><filepath>example.com/assets/main.js</filepath></get_source_detail>
 */
export function parseGetSourceDetail(innerContent: string): GetSourceDetailParams {
  const params: GetSourceDetailParams = { filepath: '' };

  const filepathParam = extractParamValue(innerContent, 'filepath');
  if (filepathParam) {
    params.filepath = filepathParam.trim();
  }

  return params;
}
