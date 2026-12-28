import {
  getToolLabel,
  type ActionDisplayFormatter,
  type CompletedTooltipFormatter,
  type DiffCalculator,
  type FilePathExtractor,
  type SingleLineReviewChecker,
  type ToolMutationChecker,
  type ToolOutputTransformer,
} from '@renderer/modules/Code/shared/zen/zen-bridge';
import type { CodeToolLogic } from './tool-logic.types';
import { readFileLogic } from './read-file/read-file.logic';
import { writeToFileLogic } from './write-to-file/write-to-file.logic';
import { replaceInFileLogic } from './replace-in-file/replace-in-file.logic';
import { deleteFileLogic } from './delete-file/delete-file.logic';
import { listFilesLogic } from './list-files/list-files.logic';
import { findFilesLogic } from './find-files/find-files.logic';
import { grepLogic } from './grep/grep.logic';
import { readSkillLogic } from './read-skill/read-skill.logic';
import { conversationTitleLogic } from './conversation-title/conversation-title.logic';
import { runCommandLogic } from './run-command/run-command.logic';

export const CODE_TOOL_LOGICS: CodeToolLogic[] = [
  readFileLogic,
  writeToFileLogic,
  replaceInFileLogic,
  deleteFileLogic,
  listFilesLogic,
  findFilesLogic,
  grepLogic,
  readSkillLogic,
  conversationTitleLogic,
  runCommandLogic,
];

const getLogic = (id: string): CodeToolLogic | undefined =>
  CODE_TOOL_LOGICS.find((logic) => logic.id === id);

export const formatCodeAction: ActionDisplayFormatter = (action, moduleId) =>
  getLogic(action.type)?.formatAction?.(action, getToolLabel(action.type, moduleId)) ?? null;

export const formatCodeCompletedTooltip: CompletedTooltipFormatter = (toolType, diffStats, meta) =>
  getLogic(toolType)?.completedTooltip?.(diffStats, meta) ?? null;

export const checkCodeToolMutation: ToolMutationChecker = (action) => {
  const mutationType = getLogic(action.type)?.mutationType;
  return mutationType ? { mutates: true, mutationType } : { mutates: false };
};

export const extractCodeFilePath: FilePathExtractor = (action) =>
  getLogic(action.type)?.filePath?.(action) ?? null;

export const checkCodeSingleLineReview: SingleLineReviewChecker = (action) =>
  getLogic(action.type)?.needsSingleLineReview?.(action) ?? false;

export const calculateCodeDiff: DiffCalculator = (action) =>
  getLogic(action.type)?.diff?.(action) ?? null;

export const transformCodeToolOutput: ToolOutputTransformer = (params) =>
  getLogic(params.action.type)?.transformOutput?.(params) ?? null;
