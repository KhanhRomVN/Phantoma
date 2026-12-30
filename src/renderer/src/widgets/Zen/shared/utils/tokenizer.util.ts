import { getEncoding } from 'js-tiktoken';

const encoder = getEncoding('cl100k_base');

export const calculateTokens = (text: string): number => {
  if (!text) return 0;
  return encoder.encode(text, [], []).length;
};

/**
 * Alias giữ tương thích API với Zen VSCode (bên kia tên là countTokens).
 */
export const countTokens = calculateTokens;

export const applyInputTokenLimit = (content: string, max: number | null): string => {
  if (max === null) return content;
  const tokens = calculateTokens(content);
  if (tokens <= max) return content;
  return `[System] Your last action exceeded the allowed input token limit. Total allowed: ${max.toLocaleString()} tokens, but your request was ${tokens.toLocaleString()} tokens. The tool result was NOT sent. Retry with a smaller scope (e.g. read_file with start_line/end_line, a narrower grep, fewer files per turn).`;
};

export interface CompactCountOptions {
  kSuffix?: "K" | "k";
  trimZeroDecimal?: boolean;
}

/**
 * Compact count with 1 decimal for K/M (e.g. 1500 → "1.5K").
 * Unlike formatTokenCount it does not round and has no B suffix.
 * trimZeroDecimal drops the decimal only when the scaled value is an exact integer.
 */
export const formatCompactCount = (
  count: number,
  { kSuffix = "K", trimZeroDecimal = false }: CompactCountOptions = {},
): string => {
  const scaled = (value: number) =>
    trimZeroDecimal && value % 1 === 0 ? value.toFixed(0) : value.toFixed(1);
  if (count >= 1_000_000) return `${scaled(count / 1_000_000)}M`;
  if (count >= 1_000) return `${scaled(count / 1_000)}${kSuffix}`;
  return String(count);
};
