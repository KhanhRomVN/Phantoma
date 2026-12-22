import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

// ASSUMED: "lỗi" = lỗi TypeScript (type, import, cú pháp) trong modules/Recon; --all để xem toàn bộ renderer
const SCRIPTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const RECON_DIR = path.resolve(SCRIPTS_DIR, '..');
const ROOT = path.resolve(RECON_DIR, '../../../../..');
const all = process.argv.includes('--all');

const config = ts.getParsedCommandLineOfConfigFile(
  path.join(ROOT, 'tsconfig.web.json'),
  { noEmit: true, composite: false, incremental: false },
  {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: (d) => {
      console.error(ts.flattenDiagnosticMessageText(d.messageText, '\n'));
      process.exit(2);
    }
  }
);

const program = ts.createProgram({ rootNames: config.fileNames, options: config.options });

const inScope = (d) => {
  if (all || !d.file) return true;
  const r = path.relative(RECON_DIR, d.file.fileName);
  return !r.startsWith('..') && !path.isAbsolute(r);
};

const diagnostics = [...config.errors, ...ts.getPreEmitDiagnostics(program)].filter(inScope);

const byFile = new Map();
for (const d of diagnostics) {
  const file = d.file ? path.relative(ROOT, d.file.fileName) : '(cấu hình)';
  const line = d.file ? d.file.getLineAndCharacterOfPosition(d.start).line + 1 : 0;
  const message = ts.flattenDiagnosticMessageText(d.messageText, '\n    ');
  if (!byFile.has(file)) byFile.set(file, []);
  byFile.get(file).push(`  :${line}  TS${d.code}  ${message}`);
}

for (const [file, items] of [...byFile].sort((a, b) => b[1].length - a[1].length)) {
  console.log(`\n${file} (${items.length})\n${items.join('\n')}`);
}
console.log(`\n${diagnostics.length} lỗi trong ${byFile.size} file`);
process.exitCode = diagnostics.length > 0 ? 1 : 0;