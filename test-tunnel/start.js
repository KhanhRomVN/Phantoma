const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { PORT } = require('./server');
const env = require('./env');

const local = path.join(os.homedir(), '.local', 'bin', 'ngrok');
const binary = env.NGROK_PATH || (fs.existsSync(local) ? local : 'ngrok');
const domain = env.NGROK_DOMAIN;
const args = ['http', String(PORT)];
if (domain) args.push(`--url=${domain}`);

const childEnv = env.NGROK_AUTHTOKEN ? { ...process.env, NGROK_AUTHTOKEN: env.NGROK_AUTHTOKEN } : process.env;
const child = spawn(binary, args, { stdio: ['ignore', 'pipe', 'pipe'], env: childEnv });

const onData = (data) => {
  for (const line of data.toString().split('\n')) {
    if (line.trim()) console.log(`[ngrok] ${line}`);
  }
};

const fetchPublicUrl = async () => {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch('http://127.0.0.1:4040/api/tunnels');
      const data = await res.json();
      const tunnel = data.tunnels.find((t) => t.public_url.startsWith('https://'));
      if (tunnel) return tunnel.public_url;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return null;
};

const publish = async () => {
  const url = await fetchPublicUrl();
  if (!url) {
    console.error('[tunnel] Không lấy được URL từ ngrok (http://127.0.0.1:4040/api/tunnels)');
    return;
  }
  console.log(`\n[tunnel] URL: ${url}`);
  console.log(`[tunnel] MCP endpoint: ${url}/mcp\n`);
};

child.stdout.on('data', onData);
child.stderr.on('data', onData);
child.on('error', (err) => {
  console.error(`[tunnel] spawn error: ${err.message}`);
  process.exit(1);
});
child.on('exit', (code) => {
  console.log(`[tunnel] ngrok exit code=${code}`);
  process.exit(code ?? 0);
});

publish();

const shutdown = () => {
  child.kill();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);