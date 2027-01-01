/**
 * ------------------------------------------------------------------
 * File Operations Utils
 * ------------------------------------------------------------------
 * Helper functions xử lý file operations: validation, reading, và
 * build accept string cho file input.
 *
 * Main functions:
 * - isFileAllowed()    : Kiểm tra file extension có được phép không
 * - readFileAsText()   : Đọc File object thành plain text
 * - buildAcceptString(): Build accept attribute cho file input dựa vào model capabilities
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Constants ──
import { ALLOWED_FILE_EXTENSIONS } from '@renderer/widgets/Zen/shared/utils/file_utils.util';

// ─── Functions ──────────────────────────────────────────────────────────
/** Returns true if the file extension is in the allowed list. */
export const isFileAllowed = (filename: string): boolean => {
  const ext = filename.substring(filename.lastIndexOf('.')).toLowerCase();
  return ALLOWED_FILE_EXTENSIONS.includes(ext);
};

/** Reads a File object as plain text. */
export const readFileAsText = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsText(file);
  });
};

/**
 * Builds the `accept` attribute string for a file input based on the
 * current model's upload capabilities. Always includes text/*.
 * Does NOT default to images — only adds image/* if is_image_upload is true.
 */
export const buildAcceptString = (model: any): string => {
  const parts: string[] = ['text/*'];

  if (model?.is_image_upload) {
    parts.push('image/*');
  }
  if (model?.is_video_upload) {
    parts.push('video/*');
  }
  if (model?.is_audio_upload) {
    parts.push('audio/*');
  }
  if (model?.is_file_upload) {
    parts.push('application/pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx');
  }

  return parts.join(',');
};