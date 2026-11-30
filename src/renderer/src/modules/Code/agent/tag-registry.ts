/**
 * ------------------------------------------------------------------
 * Code Tool Tag Registry
 * ------------------------------------------------------------------
 * Định nghĩa metadata cho các tool thao tác với code/filesystem.
 * Bao gồm cấu hình permission, timeout, và features cho từng tool.
 * Tool có field `mcp` sẽ được mở cho ChatGPT qua MCP gateway.
 *
 * Main exports:
 * - CODE_TAG_REGISTRY : Registry chứa định nghĩa 16 code tools
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── Utils ──
import { TagDefinition } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ─── Constants ──────────────────────────────────────────────────────────
const readOnly = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const mutating = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };
const destructive = { readOnlyHint: false, destructiveHint: true, openWorldHint: false };

export const CODE_TAG_REGISTRY: Record<string, TagDefinition> = {
  read_file: {
    id: 'read_file',
    title: 'READ',
    timeout: 60000,
    features: {
      showFileStats: true,
    },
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
      annotations: readOnly,
    },
  },

  write_to_file: {
    id: 'write_to_file',
    title: 'WRITE',
    timeout: 60000,
    features: {
      showFileStats: true,
      isFileMutation: true,
    },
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
      annotations: mutating,
    },
  },

  replace_in_file: {
    id: 'replace_in_file',
    title: 'UPDATE',
    timeout: 60000,
    features: {
      validateFuzzyMatch: true,
      isFileMutation: true,
    },
    mcp: {
      title: 'Replace In File',
      description:
        'Replace an exact snippet in a project file. old_content must match byte-for-byte.',
      inputSchema: {
        type: 'object',
        properties: {
          file_path: { type: 'string', description: 'Path relative to project root' },
          old_content: { type: 'string', description: 'Exact original snippet' },
          new_content: { type: 'string', description: 'Replacement snippet' },
        },
        required: ['file_path', 'old_content', 'new_content'],
      },
      annotations: mutating,
    },
  },

  list_files: {
    id: 'list_files',
    title: 'LIST',
    timeout: 60000,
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
      annotations: readOnly,
    },
  },

  find_files: {
    id: 'find_files',
    title: 'FIND',
    timeout: 60000,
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
      annotations: readOnly,
    },
  },

  grep: {
    id: 'grep',
    title: 'GREP',
    timeout: 60000,
    mcp: {
      title: 'Grep',
      description: 'Search text (case-insensitive regex) in one file or recursively in a folder.',
      inputSchema: {
        type: 'object',
        properties: {
          search_term: { type: 'string', description: 'Regex pattern' },
          file_path: { type: 'string', description: 'Single file to search (or use folder_path)' },
          folder_path: {
            type: 'string',
            description: 'Folder to search recursively (or use file_path)',
          },
        },
        required: ['search_term'],
      },
      annotations: readOnly,
    },
  },

  delete_file: {
    id: 'delete_file',
    title: 'DELETE',
    timeout: 60000,
    mcp: {
      title: 'Delete File',
      description: 'Delete a project file.',
      inputSchema: {
        type: 'object',
        properties: { file_path: { type: 'string', description: 'Path relative to project root' } },
        required: ['file_path'],
      },
      annotations: destructive,
    },
  },

  run_command: {
    id: 'run_command',
    title: 'EXECUTE',
    timeout: 60000,
    mcp: {
      title: 'Run Command',
      description:
        'Run a shell command in the project (default: project root). Returns the output once the command finishes.',
      inputSchema: {
        type: 'object',
        properties: {
          command: { type: 'string', description: 'Shell command to execute' },
          folder_path: {
            type: 'string',
            description: 'Working folder relative to project root (optional)',
          },
        },
        required: ['command'],
      },
      annotations: destructive,
    },
  },

  read_skill: {
    id: 'read_skill',
    title: 'READ SKILL',
    timeout: 20000,
    mcp: {
      title: 'Read Skill',
      description: 'Read the full instructions of one skill by its id.',
      inputSchema: {
        type: 'object',
        properties: { skill_id: { type: 'string', description: 'Skill id' } },
        required: ['skill_id'],
      },
      annotations: readOnly,
    },
  },

  read_memory: {
    id: 'read_memory',
    title: 'READ MEMORY',
    timeout: 30000,
    mcp: {
      title: 'Read Memory',
      description: 'Read the full content of the global memory file.',
      inputSchema: { type: 'object', properties: {} },
      annotations: readOnly,
    },
  },

  update_memory: {
    id: 'update_memory',
    title: 'UPDATE MEMORY',
    timeout: 30000,
    mcp: {
      title: 'Update Memory',
      description:
        'Replace an exact snippet in the global memory file. Call read_memory first; use empty old_content only for the first write.',
      inputSchema: {
        type: 'object',
        properties: {
          old_content: { type: 'string', description: 'Exact original snippet' },
          new_content: { type: 'string', description: 'Replacement snippet' },
        },
        required: ['old_content', 'new_content'],
      },
      annotations: mutating,
    },
  },

  conversation_title: {
    id: 'conversation_title',
    title: 'TITLE',
    features: { clickable: false },
  },

  move_file: {
    id: 'move_file',
    title: 'MOVE',
    timeout: 60000,
    mcp: {
      title: 'Move File',
      description: 'Move a project file into a target folder.',
      inputSchema: {
        type: 'object',
        properties: {
          file_path: { type: 'string', description: 'File path relative to project root' },
          target_folder_path: {
            type: 'string',
            description: 'Destination folder relative to project root',
          },
        },
        required: ['file_path', 'target_folder_path'],
      },
      annotations: mutating,
    },
  },

  list_agents: {
    id: 'list_agents',
    title: 'LIST AGENTS',
    timeout: 10000,
    mcp: {
      title: 'List Agents',
      description: 'List the agents of the current workspace workflow.',
      inputSchema: { type: 'object', properties: {} },
      annotations: readOnly,
    },
  },

  create_agent: {
    id: 'create_agent',
    title: 'CREATE AGENT',
    timeout: 30000,
    mcp: {
      title: 'Create Agent',
      description:
        'Create an agent and open its Zen tab. agent_id must be unique snake_case. provider_id, model_id and account_id are optional but must be given together.',
      inputSchema: {
        type: 'object',
        properties: {
          agent_id: { type: 'string', description: 'Unique snake_case id' },
          agent_type: { type: 'string', description: 'Agent type (e.g. executor, planner)' },
          agent_name: { type: 'string', description: 'Display name' },
          provider_id: { type: 'string', description: 'Provider id (optional)' },
          model_id: { type: 'string', description: 'Model id (optional)' },
          account_id: { type: 'string', description: 'Account id (optional)' },
          account_email: { type: 'string', description: 'Account email (optional)' },
        },
        required: ['agent_id', 'agent_type', 'agent_name'],
      },
      annotations: mutating,
    },
  },

  send_message: {
    id: 'send_message',
    title: 'SEND MESSAGE',
    timeout: 30000,
    mcp: {
      title: 'Send Message',
      description:
        'Send a message to an existing agent whose Zen tab is open. Create the agent first with create_agent.',
      inputSchema: {
        type: 'object',
        properties: {
          agent_id: { type: 'string', description: 'Target agent id' },
          message: { type: 'string', description: 'Self-contained message' },
        },
        required: ['agent_id', 'message'],
      },
      annotations: mutating,
    },
  },

  delete_agent: {
    id: 'delete_agent',
    title: 'DELETE AGENT',
    timeout: 10000,
    mcp: {
      title: 'Delete Agent',
      description: 'Delete an agent and close its Zen tab. The orchestrator cannot be deleted.',
      inputSchema: {
        type: 'object',
        properties: { agent_id: { type: 'string', description: 'Agent id' } },
        required: ['agent_id'],
      },
      annotations: destructive,
    },
  },

  list_tasks: {
    id: 'list_tasks',
    title: 'LIST TASKS',
    timeout: 15000,
    mcp: {
      title: 'List Tasks',
      description:
        'List the tasks of the project (id, title, status, priority, due_date, session_id, workflow_id).',
      inputSchema: {
        type: 'object',
        properties: {
          status: {
            type: 'string',
            enum: ['todo', 'progress', 'review', 'done'],
            description: 'Filter by status (optional)',
          },
        },
      },
      annotations: readOnly,
    },
  },

  get_task: {
    id: 'get_task',
    title: 'GET TASK',
    timeout: 15000,
    mcp: {
      title: 'Get Task',
      description: 'Get the full detail of one task.',
      inputSchema: {
        type: 'object',
        properties: { task_id: { type: 'string', description: 'Task id' } },
        required: ['task_id'],
      },
      annotations: readOnly,
    },
  },

  create_task: {
    id: 'create_task',
    title: 'CREATE TASK',
    timeout: 15000,
    mcp: {
      title: 'Create Task',
      description: 'Create a task in the project. It starts as todo and has no workflow.',
      inputSchema: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Task title' },
          description: { type: 'string', description: 'Task description (optional)' },
          priority: {
            type: 'string',
            enum: ['low', 'medium', 'high'],
            description: 'Priority, default medium (optional)',
          },
          due_date: { type: 'string', description: 'YYYY-MM-DD (optional)' },
        },
        required: ['title'],
      },
      annotations: mutating,
    },
  },

  update_task: {
    id: 'update_task',
    title: 'UPDATE TASK',
    timeout: 15000,
    mcp: {
      title: 'Update Task',
      description: 'Update an existing task. Provide task_id plus at least one field to change.',
      inputSchema: {
        type: 'object',
        properties: {
          task_id: { type: 'string', description: 'Task id' },
          title: { type: 'string' },
          description: { type: 'string' },
          status: { type: 'string', enum: ['todo', 'progress', 'review', 'done'] },
          priority: { type: 'string', enum: ['low', 'medium', 'high'] },
          due_date: { type: 'string', description: 'YYYY-MM-DD' },
        },
        required: ['task_id'],
      },
      annotations: mutating,
    },
  },

  assign_task: {
    id: 'assign_task',
    title: 'ASSIGN TASK',
    timeout: 15000,
    mcp: {
      title: 'Assign Task',
      description: 'Assign an existing task to the current workspace session.',
      inputSchema: {
        type: 'object',
        properties: { task_id: { type: 'string', description: 'Task id' } },
        required: ['task_id'],
      },
      annotations: mutating,
    },
  },

  create_workflow: {
    id: 'create_workflow',
    title: 'CREATE WORKFLOW',
    timeout: 15000,
    mcp: {
      title: 'Create Workflow',
      description:
        'Create the Markdown workflow of an existing task. Fails if the task already has a workflow.',
      inputSchema: {
        type: 'object',
        properties: {
          task_id: { type: 'string', description: 'Task id' },
          content: { type: 'string', description: 'Complete workflow (Markdown)' },
        },
        required: ['task_id', 'content'],
      },
      annotations: mutating,
    },
  },

  get_workflow: {
    id: 'get_workflow',
    title: 'GET WORKFLOW',
    timeout: 15000,
    mcp: {
      title: 'Get Workflow',
      description: 'Return the complete workflow content of a task.',
      inputSchema: {
        type: 'object',
        properties: { task_id: { type: 'string', description: 'Task id' } },
        required: ['task_id'],
      },
      annotations: readOnly,
    },
  },

  update_workflow: {
    id: 'update_workflow',
    title: 'UPDATE WORKFLOW',
    timeout: 15000,
    mcp: {
      title: 'Update Workflow',
      description:
        'Edit a task workflow by exact text replacement. Call get_workflow first; old_content must occur exactly once.',
      inputSchema: {
        type: 'object',
        properties: {
          task_id: { type: 'string', description: 'Task id' },
          old_content: { type: 'string', description: 'Exact original snippet' },
          new_content: { type: 'string', description: 'Replacement snippet (may be empty)' },
        },
        required: ['task_id', 'old_content', 'new_content'],
      },
      annotations: mutating,
    },
  },
};
