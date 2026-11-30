/** MCP connector section: URL tunnel do AIWeb2API cấp khi provider là ChatGPT MCP (tool được gọi qua connector, không qua text). */

export interface McpEndpointInfo {
  /** URL MCP public (qua Cloudflare Tunnel) mà ChatGPT dùng để gọi tool. */
  url: string;
  /** Tên connector đã đăng ký trong ChatGPT (nếu có). */
  connectorName?: string;
}

export const buildMcpConnectorSection = (info?: McpEndpointInfo, projectId?: string): string => {
  if (!info?.url && !projectId) return '';
  const name = info?.connectorName ?? 'Zen MCP';
  const where = info?.url ? ` at:\n${info.url}` : '.';
  const projectLine = projectId
    ? `\n- Current project_id: \`${projectId}\`. Pass it as the \`project_id\` parameter in EVERY tool call.`
    : '';

  return `# MCP CONNECTOR
Project tools (read_file, write_to_file, replace_in_file, list_files, find_files, grep, run_command) are exposed to you through the MCP connector "${name}"${where}
${projectLine}
- Call these tools through the connector. Do NOT print tool calls as text, JSON or XML in your reply.
- All paths are relative to the project root (CWD).
- Wait for each tool result before deciding the next step; results may be truncated — re-read with start_line/end_line when needed.
- If the connector is unavailable or a call fails, report the exact error to the user instead of guessing.
- Never include the connector URL in files, commits or logs.`;
};