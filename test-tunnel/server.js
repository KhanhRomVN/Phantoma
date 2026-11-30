const http = require('http');
const { PORT } = require('./env');

const send = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
};

const PROJECTS = {
  'proj-alpha-7f3a': {
    name: 'Alpha',
    files: { 'README.md': '# Alpha\nĐây là README của project ALPHA (id=proj-alpha-7f3a).' },
  },
  'proj-beta-9c21': {
    name: 'Beta',
    files: { 'README.md': '# Beta\nĐây là README của project BETA (id=proj-beta-9c21).' },
  },
};

const MCP_TOOLS = [
  {
    name: 'health',
    title: 'Health',
    description: 'Kiểm tra trạng thái server, trả về OK',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'read_file',
    title: 'Read File',
    description: 'Đọc nội dung một file trong một project. Bắt buộc truyền project_id của project cần đọc.',
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'string', description: 'ID của project chứa file' },
        path: { type: 'string', description: 'Đường dẫn file trong project, ví dụ README.md' },
      },
      required: ['project_id', 'path'],
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
];

const fail = (text) => ({ isError: true, content: [{ type: 'text', text }] });

const callTool = (name, args = {}) => {
  if (name === 'health') return { content: [{ type: 'text', text: JSON.stringify({ status: 'OK' }) }] };
  if (name === 'read_file') {
    console.log(`[TOOL] read_file args=${JSON.stringify(args)}`);
    const project = PROJECTS[args.project_id];
    if (!project) return fail(`project not found: ${args.project_id}`);
    const content = project.files[args.path];
    if (content === undefined) return fail(`file not found: ${args.path}`);
    return { content: [{ type: 'text', text: content }] };
  }
  return fail(`unknown tool ${name}`);
};

const handleMcp = (msg) => {
  console.log(`[MCP] method=${msg.method}`);
  if (msg.id === undefined) return null;
  const ok = (result) => ({ jsonrpc: '2.0', id: msg.id, result });
  if (msg.method === 'initialize') {
    return ok({
      protocolVersion: msg.params?.protocolVersion ?? '2025-03-26',
      capabilities: { tools: {} },
      serverInfo: { name: 'test-tunnel', version: '1.0.0' },
    });
  }
  if (msg.method === 'ping') return ok({});
  if (msg.method === 'tools/list') return ok({ tools: MCP_TOOLS });
  if (msg.method === 'tools/call') return ok(callTool(msg.params?.name, msg.params?.arguments));
  return { jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: `Method not found: ${msg.method}` } };
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url} ua=${req.headers['user-agent'] ?? '-'}`);

  if (url.pathname === '/health') return send(res, 200, { status: 'OK' });
  if (url.pathname === '/mcp') {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, { Allow: 'POST, OPTIONS' });
      return res.end();
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'use POST' });
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch {
        return send(res, 400, { error: 'invalid json' });
      }
      const reply = handleMcp(msg);
      if (reply === null) {
        res.writeHead(202);
        return res.end();
      }
      send(res, 200, reply);
    });
    return;
  }
  return send(res, 404, { error: 'not found' });
});

server.listen(PORT, () => console.log(`[server] http://localhost:${PORT}`));

module.exports = { PORT };