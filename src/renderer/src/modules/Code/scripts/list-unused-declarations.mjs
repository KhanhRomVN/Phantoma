import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const SCRIPTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const CODE_DIR = path.resolve(SCRIPTS_DIR, '..');
const SRC = path.resolve(CODE_DIR, '../..');
const ROOT = path.resolve(SRC, '../../..');
const TSCONFIG = path.join(ROOT, 'tsconfig.renderer.json');

const args = new Set(process.argv.slice(2));

// ASSUMED: "không được dùng" = không có tham chiếu nào (ngoài import/export) từ bên trong modules/Code. Mặc định vẫn liệt kê mục chỉ được dùng ở ngoài Code (kèm số lần dùng ngoài), thêm --no-external để ẩn các mục đó
const HIDE_EXTERNAL = args.has('--no-external');

const useColor = (Boolean(process.stdout.isTTY) || Boolean(process.env.FORCE_COLOR)) && !process.env.NO_COLOR;
const STYLE = { bold: '1', dim: '2', red: '31', green: '32', yellow: '33', blue: '34', magenta: '35', cyan: '36', gray: '90' };
const paint = (s, ...styles) => (useColor ? styles.map((x) => `\x1b[${STYLE[x]}m`).join('') + s + '\x1b[0m' : s);

const isInside = (child, parent) => {
  const r = path.relative(parent, child);
  return r === '' || (!r.startsWith('..') && !path.isAbsolute(r));
};

const cfg = ts.readConfigFile(TSCONFIG, ts.sys.readFile);
if (cfg.error) {
  console.error(ts.flattenDiagnosticMessageText(cfg.error.messageText, '\n'));
  process.exit(1);
}
const parsed = ts.parseJsonConfigFileContent(cfg.config, ts.sys, ROOT);

const host = {
  getScriptFileNames: () => parsed.fileNames,
  getScriptVersion: () => '0',
  getScriptSnapshot: (f) => (fs.existsSync(f) ? ts.ScriptSnapshot.fromString(fs.readFileSync(f, 'utf8')) : undefined),
  getCurrentDirectory: () => ROOT,
  getCompilationSettings: () => parsed.options,
  getDefaultLibFileName: (o) => ts.getDefaultLibFilePath(o),
  fileExists: ts.sys.fileExists,
  readFile: ts.sys.readFile,
  readDirectory: ts.sys.readDirectory,
  directoryExists: ts.sys.directoryExists,
  getDirectories: ts.sys.getDirectories
};
const ls = ts.createLanguageService(host, ts.createDocumentRegistry());
const program = ls.getProgram();

const ignores = process.argv.slice(2).filter((a) => a.startsWith('--ignore=')).flatMap((a) => a.slice('--ignore='.length).split(',')).filter(Boolean);

const globToRegex = (g) =>
  new RegExp(
    '^' +
      g
        .replace(/[.+^$()|[\]\\]/g, '\\$&')
        .replace(/\*\*/g, '§§')
        .replace(/\*/g, '[^/]*')
        .replace(/§§/g, '.*')
        .replace(/\{([^}]*)\}/g, (_, a) => '(' + a.split(',').join('|') + ')') +
      '$'
  );

const globPatterns = [];
for (const f of parsed.fileNames) {
  if (!isInside(f, CODE_DIR) || !/\.(ts|tsx)$/.test(f)) continue;
  const fsf = program.getSourceFile(f);
  if (!fsf) continue;
  const visit = (n) => {
    if (ts.isCallExpression(n) && n.expression.getText(fsf) === 'import.meta.glob') {
      const a = n.arguments[0];
      const lits = a && ts.isArrayLiteralExpression(a) ? [...a.elements] : a ? [a] : [];
      lits.filter((l) => ts.isStringLiteralLike(l)).forEach((l) => globPatterns.push([f, l.text]));
    }
    ts.forEachChild(n, visit);
  };
  visit(fsf);
}

const dynamicFiles = new Set();
for (const [f, pattern] of globPatterns) {
  if (pattern.startsWith('!')) continue;
  const base = pattern.startsWith('/') ? path.join(ROOT, pattern) : path.resolve(path.dirname(f), pattern);
  const re = globToRegex(base.split(path.sep).join('/'));
  parsed.fileNames.forEach((p) => {
    if (re.test(p)) dynamicFiles.add(p);
  });
}
for (const f of parsed.fileNames) {
  const fsf = program.getSourceFile(f);
  if (!fsf || f.endsWith('.d.ts')) continue;
  const visit = (n) => {
    if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword && n.arguments[0] && ts.isStringLiteralLike(n.arguments[0])) {
      const p = n.parent;
      const wholeModule = ts.isArrowFunction(p) || (ts.isPropertyAccessExpression(p) && p.name.text === 'then');
      if (wholeModule) {
        const r = ts.resolveModuleName(n.arguments[0].text, f, parsed.options, ts.sys).resolvedModule;
        if (r) dynamicFiles.add(r.resolvedFileName);
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(fsf);
}
if (!args.has('--json')) console.error(paint(`Bỏ qua ${dynamicFiles.size} file được nạp động (import.meta.glob, lazy/import().then)`, 'gray'));

const targets = parsed.fileNames.filter(
  (f) =>
    /\.(ts|tsx)$/.test(f) &&
    !f.endsWith('.d.ts') &&
    isInside(f, CODE_DIR) &&
    !isInside(f, SCRIPTS_DIR) &&
    !dynamicFiles.has(f) &&
    !ignores.some((s) => f.includes(s))
);

function collectNames(name, out) {
  if (ts.isIdentifier(name)) out.push(name);
  else name.elements.forEach((el) => {
    if (!ts.isOmittedExpression(el)) collectNames(el.name, out);
  });
}

function topLevelDeclarations(sf) {
  const items = [];
  const push = (nameNode, kind, node, exported) => items.push({ nameNode, kind, node, exported });
  for (const st of sf.statements) {
    const exported = ts.canHaveModifiers(st) && Boolean(ts.getModifiers(st)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword));
    if (ts.isFunctionDeclaration(st) && st.name) push(st.name, 'function', st, exported);
    else if (ts.isClassDeclaration(st) && st.name) push(st.name, 'class', st, exported);
    else if (ts.isInterfaceDeclaration(st)) push(st.name, 'interface', st, exported);
    else if (ts.isTypeAliasDeclaration(st)) push(st.name, 'type', st, exported);
    else if (ts.isEnumDeclaration(st)) push(st.name, 'enum', st, exported);
    else if (ts.isVariableStatement(st)) {
      const flags = st.declarationList.flags;
      const kind = flags & ts.NodeFlags.Const ? 'const' : flags & ts.NodeFlags.Let ? 'let' : 'var';
      for (const decl of st.declarationList.declarations) {
        const names = [];
        collectNames(decl.name, names);
        names.forEach((n) => push(n, kind, decl, exported));
      }
    }
  }
  return items;
}

function nodeAt(sf, pos) {
  let found = sf;
  const visit = (n) => {
    if (pos >= n.getStart(sf) && pos < n.getEnd()) {
      found = n;
      ts.forEachChild(n, visit);
    }
  };
  ts.forEachChild(sf, visit);
  return found;
}

function isImportOrExport(node) {
  const p = node.parent;
  if (!p) return false;
  return (
    ts.isImportSpecifier(p) ||
    ts.isImportClause(p) ||
    ts.isNamespaceImport(p) ||
    ts.isImportEqualsDeclaration(p) ||
    ts.isExportSpecifier(p) ||
    ts.isNamespaceExport(p) ||
    ts.isExportAssignment(p)
  );
}

function countUsages(file, sf, item) {
  const seen = new Set();
  const declStart = item.node.getStart(sf);
  const declEnd = item.node.getEnd();
  let inner = 0;
  let outer = 0;
  const groups = ls.findReferences(file, item.nameNode.getStart(sf)) ?? [];
  for (const group of groups) {
    for (const ref of group.references) {
      if (ref.isDefinition) continue;
      const key = `${ref.fileName}:${ref.textSpan.start}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (ref.fileName === file && ref.textSpan.start >= declStart && ref.textSpan.start < declEnd) continue;
      const rsf = program.getSourceFile(ref.fileName);
      if (!rsf) continue;
      if (isImportOrExport(nodeAt(rsf, ref.textSpan.start))) continue;
      if (isInside(ref.fileName, CODE_DIR)) inner++;
      else outer++;
    }
  }
  return { inner, outer };
}

const rel = (p) => path.relative(SRC, p).split(path.sep).join('/');
if (!args.has('--json')) console.error(paint(`Đang phân tích ${targets.length} file...`, 'gray'));

const showProgress = !args.has('--json') && Boolean(process.stderr.isTTY);
const startedAt = Date.now();
const renderProgress = (done, file) => {
  if (!showProgress) return;
  const width = 24;
  const ratio = targets.length === 0 ? 1 : done / targets.length;
  const filled = Math.round(ratio * width);
  const bar = '█'.repeat(filled) + '░'.repeat(width - filled);
  const secs = ((Date.now() - startedAt) / 1000).toFixed(1);
  const label = file ? rel(file) : '';
  const cols = process.stderr.columns || 120;
  const head = `[${bar}] ${String(Math.round(ratio * 100)).padStart(3)}% ${done}/${targets.length} ${secs}s `;
  const text = (head + label).slice(0, cols - 1);
  process.stderr.write('\r\x1b[2K' + paint(text, 'gray'));
};

const entries = [];
let processed = 0;
for (const file of targets) {
  renderProgress(processed, file);
  processed++;
  const sf = program.getSourceFile(file);
  if (!sf) continue;
  const items = [];
  for (const item of topLevelDeclarations(sf)) {
    const { inner, outer } = countUsages(file, sf, item);
    if (inner > 0) continue;
    if (HIDE_EXTERNAL && outer > 0) continue;
    const { line } = sf.getLineAndCharacterOfPosition(item.nameNode.getStart(sf));
    items.push({ name: item.nameNode.text, kind: item.kind, exported: item.exported, line: line + 1, externalUses: outer });
  }
  if (items.length > 0) entries.push([rel(file), items]);
}
if (showProgress) {
  renderProgress(targets.length, '');
  process.stderr.write('\n');
}
entries.sort((a, b) => a[0].localeCompare(b[0]));

if (args.has('--json')) {
  console.log(JSON.stringify(Object.fromEntries(entries), null, 2));
} else {
  const w = String(entries.length).length;
  console.log(paint('Khai báo không được dùng trong modules/Code', 'bold', 'cyan'));
  console.log(paint(`Đã quét ${targets.length} file${HIDE_EXTERNAL ? ' (ẩn mục được dùng ở ngoài Code)' : ''}\n`, 'gray'));
  entries.forEach(([file, items], i) => {
    console.log(`${paint(String(i + 1).padStart(w), 'yellow')}  ${paint(file, 'green', 'bold')} ${paint(`(${items.length})`, 'magenta')}`);
    items.forEach((it, j) => {
      const tags = [it.exported ? 'export' : '', it.externalUses > 0 ? `dùng ngoài Code: ${it.externalUses}` : ''].filter(Boolean).join(', ');
      console.log(`${' '.repeat(w + 2)}${paint(`${j + 1}.`, 'yellow')} ${paint(it.kind, 'cyan')} ${paint(it.name, 'blue')} ${paint(`:${it.line}`, 'gray')}${tags ? ' ' + paint(`[${tags}]`, 'dim') : ''}`);
    });
  });
  const total = entries.reduce((n, [, items]) => n + items.length, 0);
  console.log(`\n${paint(String(entries.length), 'bold', 'green')} file, ${paint(String(total), 'bold', 'green')} khai báo`);
}