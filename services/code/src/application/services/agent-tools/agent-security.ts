export interface SecurityResult {
  safe: boolean;
  reason?: string;
}

const SENSITIVE_PATTERNS = [
  /\.env$/,
  /\.env\..+$/,
  /credentials\.json$/,
  /credentials\.yaml$/,
  /\.pem$/,
  /\.key$/,
  /id_rsa$/,
  /id_ed25519$/,
  /\.ssh\/config$/,
  /\.netrc$/,
  /\.pgpass$/,
  /\.aws\/credentials$/,
  /\.docker\/config\.json$/,
  /secrets\.yaml$/,
  /secrets\.json$/,
];

const PROTECTED_DIRS = ['/etc', '/usr', '/sbin', '/boot', '/sys', '/proc'];

const DANGEROUS_COMMAND_PATTERNS = [
  { pattern: /;\s*rm\s+-rf\s+\//, label: 'rm -rf /' },
  { pattern: /\|\s*sh\b/, label: 'pipe to sh' },
  { pattern: /\|\s*bash\b/, label: 'pipe to bash' },
  { pattern: />\s*\/etc\//, label: 'write to /etc' },
  { pattern: />\s*\/usr\//, label: 'write to /usr' },
  { pattern: /curl\s.*\|\s*(bash|sh)/, label: 'curl pipe to shell' },
  { pattern: /wget\s.*\|\s*(bash|sh)/, label: 'wget pipe to shell' },
  { pattern: /mkfs\./, label: 'filesystem format' },
  { pattern: /dd\s+if=.*of=\/dev\//, label: 'dd to device' },
  { pattern: /:\(\)\s*\{.*\|.*&\s*\}/, label: 'fork bomb' },
  { pattern: /chmod\s+777\s+\//, label: 'chmod 777 root' },
  { pattern: />\s*\/dev\/sda/, label: 'write to disk device' },
];

const ELEVATION_PATTERNS = [/\bsudo\b/, /\bsu\s+-?\s/, /\bdoas\b/];

export class AgentSecurity {
  static validatePath(filePath: string, isWrite = false): SecurityResult {
    if (!filePath || filePath.trim().length === 0) return { safe: false, reason: 'Empty or invalid path' };
    if (filePath.includes('\0')) return { safe: false, reason: 'Null byte in path' };
    const normalized = filePath.replace(/\\/g, '/');
    const basename = normalized.split('/').pop() || normalized;
    for (const pattern of SENSITIVE_PATTERNS) {
      if (pattern.test(normalized) || pattern.test(basename)) {
        return { safe: false, reason: `Access to sensitive file blocked for security: ${basename}` };
      }
    }
    if (isWrite) {
      for (const dir of PROTECTED_DIRS) {
        if (normalized === dir || normalized.startsWith(dir + '/')) {
          return { safe: false, reason: `Writing to protected system directory is blocked: ${dir}` };
        }
      }
    }
    return { safe: true };
  }

  static validateCommand(command: string): SecurityResult {
    if (!command || typeof command !== 'string') return { safe: false, reason: 'Invalid or empty command' };
    for (const { pattern, label } of DANGEROUS_COMMAND_PATTERNS) {
      if (pattern.test(command)) {
        return { safe: false, reason: `Command rejected: dangerous pattern detected (${label})` };
      }
    }
    for (const pattern of ELEVATION_PATTERNS) {
      if (pattern.test(command)) {
        return { safe: false, reason: 'Command rejected: elevated privilege commands (sudo, su, doas) are blocked' };
      }
    }
    return { safe: true };
  }
}