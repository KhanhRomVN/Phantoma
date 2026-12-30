import { getFaviconUrl } from '@renderer/utils/favicon';

const AGENT_DOMAIN_MAP: Record<string, string> = {
  claude: 'https://claude.ai',
  codex: 'https://openai.com',
  chatgpt: 'https://chatgpt.com',
  deepseek: 'https://deepseek.com',
  gemini: 'https://gemini.google.com',
  copilot: 'https://github.com/features/copilot',
  cursor: 'https://cursor.sh',
  aider: 'https://aider.chat',
  goose: 'https://goose.block.co',
  amp: 'https://sourcegraph.com/amp',
  opencode: 'https://opencode.ai',
  cline: 'https://cline.bot',
  continue: 'https://continue.dev',
  antigravity: 'https://antigravity.dev', // Placeholder if unknown
  qoder: 'https://qoder.ai',
  grok: 'https://grok.x.ai',
  muse: 'https://muse.dev',
  kimi: 'https://moonshot.cn',
  droid: 'https://droid.app',
  hermes: 'https://nousresearch.com',
  aug: 'https://augmentcode.com',
  trae: 'https://trae.ai',
  zcode: 'https://zcode.io',
  devin: 'https://devin.ai',
  kiro: 'https://kiro.dev',
  kilo: 'https://kilo.codes',
  pi: 'https://pi.dev',
  omp: 'https://omp.sh',
  rovo: 'https://rovo.dev',
  codebuff: 'https://codebuff.dev',
  codebuddy: 'https://tencent.com',
  openclaude: 'https://openclaude.dev',
  mimo: 'https://xiaomimimo.com',
  ante: 'https://ante.dev',
  command: 'https://command.code',
  autohand: 'https://autohand.dev',
  freebuff: 'https://freebuff.dev',
  crush: 'https://crush.dev',
  openclaw: 'https://openclaw.dev',
  prime: 'https://prime.agent',
};

export function getAgentFavicon(agentId: string | null | undefined): string | undefined {
  if (!agentId) return undefined;
  const domain = AGENT_DOMAIN_MAP[agentId];
  return domain ? getFaviconUrl(domain) : undefined;
}