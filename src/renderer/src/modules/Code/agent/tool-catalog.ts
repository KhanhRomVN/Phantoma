import { BLOCK_REGISTRY } from '@renderer/widgets/Zen/features/chat/blocks/block.registry';
import {
  TOOL_TIMEOUT,
  type ToolExample,
  type ToolParams,
} from '@renderer/widgets/Zen/features/chat/types/tool/tool-definition';

export type { ToolExample, ToolParams };
export type ToolRole = string;
export interface ToolDoc {
  description: string;
  examples: ToolExample[];
  roleDescriptions?: Record<string, string>;
  roleExamples?: Record<string, ToolExample[]>;
}

const CODE_TOOL_DOCS = {
  readFile: {
  id: 'read_file' as const,
  mcp: {
    title: 'Read File',
    description:
      'Read a file of the project (path relative to project root), optionally a line range.',
    inputSchema: {
      type: 'object',
      properties: {
        file_path: { type: 'string', description: 'Path relative to project root' },
        start_line: { type: 'integer', description: '1-based first line (optional)' },
        end_line: { type: 'integer', description: '1-based last line (optional)' },
      },
      required: ['file_path'],
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  title: 'READ',
  timeout: TOOL_TIMEOUT.default,
  features: { showFileStats: true },
  isFile: true,
  isReadOnlyAgent: true,
  doc: {
    description:
      'Read a file. Optional start_line/end_line read only a slice. Always read a file before relying on its content.',
    examples: [
      { params: { file_path: 'path/to/file' }, note: 'whole file' },
      {
        params: { file_path: 'path/to/file', start_line: 1, end_line: 50 },
        note: 'slice of a large file',
      },
    ],

  },
  },
  writeToFile: {
  id: 'write_to_file' as const,
  mcp: {
    title: 'Write File',
    description: 'Create or overwrite a project file with the full content.',
    inputSchema: {
      type: 'object',
      properties: {
        file_path: { type: 'string', description: 'Path relative to project root' },
        content: { type: 'string', description: 'Full file content' },
      },
      required: ['file_path', 'content'],
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  },
  title: 'WRITE',
  timeout: TOOL_TIMEOUT.default,
  features: { showFileStats: true },
  isFile: true,
  doc: {
    description:
      'Create a NEW file with its full content. Never use it to modify an existing file.',
    examples: [
      {
        params: { file_path: 'path/to/file', content: 'full file content' },
        note: 'create a new file',
      },
    ],

  },
  isFileMutation: true,
  },
  replaceInFile: {
  id: "replace_in_file" as const,
  mcp: {
    title: "Replace In File",
    description:
      "Replace an exact snippet in a project file. old_content must match byte-for-byte.",
    inputSchema: {
      type: "object",
      properties: {
        file_path: {
          type: "string",
          description: "Path relative to project root",
        },
        old_content: { type: "string", description: "Exact original snippet" },
        new_content: { type: "string", description: "Replacement snippet" },
      },
      required: ["file_path", "old_content", "new_content"],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: false,
    },
  },
  title: "UPDATE",
  timeout: TOOL_TIMEOUT.default,
  isFile: true,
  doc: {
    description:
      "Replace an exact snippet of an existing file. old_content must match byte-for-byte (indentation and spacing included) and be as small as possible.",
    examples: [
      {
        params: {
          file_path: "path/to/file",
          old_content: "exact original",
          new_content: "replacement",
        },
        note: "edit an existing file",
      },
    ],
  },
  isFileMutation: true,
  },
  listFiles: {
  id: 'list_files' as const,
  mcp: {
    title: 'List Files',
    description: 'List files and folders under a project folder (with line counts).',
    inputSchema: {
      type: 'object',
      properties: {
        folder_path: { type: 'string', description: 'Folder relative to project root' },
        depth: {
          anyOf: [{ type: 'integer' }, { type: 'string', enum: ['max'] }],
          description: 'Levels deep, or "max" (optional)',
        },
      },
      required: ['folder_path'],
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  title: 'LIST',
  timeout: TOOL_TIMEOUT.default,
  isFile: true,
  isReadOnlyAgent: true,
  doc: {
    description:
      'List files and folders under a path (respects .gitignore); every file shows its exact line count. Omit depth for one level, or pass a number or max.',
    examples: [
      { params: { folder_path: 'path/to/folder' }, note: 'shallow listing' },
      {
        params: { folder_path: 'path/to/folder', depth: 'max' },
        note: 'full subtree',
      },
    ],
  },
  },
  findFiles: {
  id: 'find_files' as const,
  mcp: {
    title: 'Find Files',
    description: 'Find project files by name or glob pattern.',
    inputSchema: {
      type: 'object',
      properties: {
        file_name: { type: 'string', description: 'File name or pattern' },
        folder_path: { type: 'string', description: 'Limit search to this folder (optional)' },
      },
      required: ['file_name'],
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  title: 'FIND',
  timeout: TOOL_TIMEOUT.default,
  isFile: true,
  isReadOnlyAgent: true,
  doc: {
    description:
      'Find files by name or pattern (one name per call, respects .gitignore); every match shows its line count.',
    examples: [
      { params: { file_name: 'filename.ts' }, note: 'whole workspace' },
      {
        params: { file_name: '*.test.ts', folder_path: 'src/components' },
        note: 'scoped to a folder',
      },
    ],

  },
  },
  grep: {
  id: 'grep' as const,
  mcp: {
    title: 'Grep',
    description: 'Search text (case-insensitive regex) in one file or recursively in a folder.',
    inputSchema: {
      type: 'object',
      properties: {
        search_term: { type: 'string', description: 'Regex pattern' },
        file_path: { type: 'string', description: 'Single file to search (or use folder_path)' },
        folder_path: { type: 'string', description: 'Folder to search recursively (or use file_path)' },
      },
      required: ['search_term'],
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  title: 'GREP',
  timeout: TOOL_TIMEOUT.default,
  isFile: true,
  isReadOnlyAgent: true,
  doc: {
    description:
      "Case-insensitive JavaScript regex search inside files. Provide file_path OR folder_path. Results include line numbers and each file's line count.",
    examples: [
      {
        params: { search_term: 'import.*ContextMenu', folder_path: 'src' },
        note: 'search a folder',
      },
      {
        params: { search_term: 'export function', file_path: 'path/to/file' },
        note: 'search one file',
      },
    ],

  },
  },
  deleteFile: {
  id: 'delete_file' as const,
  mcp: {
    title: 'Delete File',
    description: 'Delete a project file.',
    inputSchema: {
      type: 'object',
      properties: { file_path: { type: 'string', description: 'Path relative to project root' } },
      required: ['file_path'],
    },
    annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
  },
  title: 'DELETE',
  timeout: TOOL_TIMEOUT.default,
  isFile: true,
  doc: {
    description: 'Delete a file.',
    examples: [{ params: { file_path: 'path/to/file' }, note: 'delete one file' }],
  },
  isFileMutation: true,
  },
  runCommand: {
  id: 'run_command' as const,
  mcp: {
    title: 'Run Command',
    description:
      'Run a shell command in the project (default: project root). Returns the output once the command finishes.',
    inputSchema: {
      type: 'object',
      properties: {
        command: { type: 'string', description: 'Shell command to execute' },
        folder_path: { type: 'string', description: 'Working folder relative to project root (optional)' },
      },
      required: ['command'],
    },
    annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
  },
  title: 'EXECUTE',
  timeout: TOOL_TIMEOUT.default,
  isFile: true,
  isReadOnlyAgent: true,
  doc: {
    description:
      'Execute a shell command in the workspace root (or in folder_path). stdin is a pipe, not a TTY. A non-zero exit code means failure: analyze stderr before continuing.',
    examples: [
      { params: { command: 'npm install date-fns' }, note: 'workspace root' },
      {
        params: { command: 'npx tsc --noEmit', folder_path: 'src' },
        note: 'inside a subfolder',
      },
    ],
    roleDescriptions: {
      planner:
        `Execute a shell command in the workspace root (or in folder_path). For the planner this is for INSPECTION ONLY: git status/diff/log, type-check, listing dependencies, reading config. Never run a command that changes files, installs packages, commits or touches git state. stdin is a pipe, not a TTY. A non-zero exit code means failure: analyze stderr before continuing.`,
      reviewer:
        'Execute a shell command for INSPECTION ONLY: type check, lint, run existing tests, build, git status/diff/log. Never run commands that change files, install packages, commit or touch git state (npm/yarn/pnpm install, git add/commit/checkout/stash/reset, sed -i, rm, mv, > or >> redirects, prettier --write, eslint --fix). If unsure a command is non-mutating, do not run it and list it under NOTES. stdin is a pipe, not a TTY. A non-zero exit code means failure: analyze stderr before continuing.',

    },
    roleExamples: {
      planner: [
        { params: { command: 'git status --short' }, note: 'workspace root' },
        {
          params: { command: 'npx tsc --noEmit', folder_path: 'src' },
          note: 'inside a subfolder',
        },
      ],
      reviewer: [
        { params: { command: 'npx tsc --noEmit' }, note: 'type check' },
        {
          params: { command: 'npm test', folder_path: 'src' },
          note: 'run existing tests',
        },
      ],

    },
  },
  },
  readSkill: {
  id: 'read_skill' as const,
  xmlValueParam: 'skill_id',
  mcp: {
    title: 'Read Skill',
    description: 'Read the full instructions of one skill by its id.',
    inputSchema: {
      type: 'object',
      properties: { skill_id: { type: 'string', description: 'Skill id' } },
      required: ['skill_id'],
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  title: 'READ SKILL',
  timeout: TOOL_TIMEOUT.agent,
  isFile: true,
  isReadOnlyAgent: true,
  doc: {
    description:
      "Read the full instructions of one installed skill by its skill_id (see Available Skills). Call it before acting whenever the task matches a skill's description.",
    examples: [{ params: { skill_id: 'skill_id' }, note: 'load one skill' }],
  },
  },
};

export const TOOL_REGISTRY = { ...CODE_TOOL_DOCS, ...BLOCK_REGISTRY };

export type DocToolName = Exclude<
  (typeof TOOL_REGISTRY)[keyof typeof TOOL_REGISTRY]['id'],
  'receive_message'
>;

interface CatalogTool {
  id: DocToolName;
  doc?: ToolDoc;
  isFile?: boolean;
  isReadOnlyAgent?: boolean;
  xmlValueParam?: string;
}

const TOOL_DEFS = Object.values(TOOL_REGISTRY) as CatalogTool[];

export const getToolDef = (id: string): CatalogTool | undefined =>
  TOOL_DEFS.find((def) => def.id === id);

const toolsWhere = (flag: 'isFile' | 'isReadOnlyAgent'): DocToolName[] =>
  TOOL_DEFS.filter((def) => def[flag]).map((def) => def.id);

export const FILE_TOOLS = toolsWhere('isFile');
export const READ_ONLY_AGENT_TOOLS = toolsWhere('isReadOnlyAgent');
