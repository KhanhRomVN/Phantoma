/**
 * ------------------------------------------------------------------
 * CodeBlock
 * ------------------------------------------------------------------
 * Trình soạn thảo file dựa trên CodeMirror 6 (được bundle cùng app nên
 * chạy offline), đồng bộ trạng thái chưa lưu và lưu file như CodeBlock.
 *
 * Main functions:
 * - CodeBlock : Component editor, tương thích các props chính của CodeBlock
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──
import { codeApi } from '@renderer/api/code.api';
import { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useRef } from 'react';

// ── CodeMirror ──
import { Compartment, EditorState, Transaction, type Extension } from '@codemirror/state';
import {
  Decoration,
  EditorView,
  drawSelection,
  dropCursor,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
  rectangularSelection,
  crosshairCursor,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { bracketMatching, foldGutter, foldKeymap, indentOnInput } from '@codemirror/language';
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search';
import { indentationMarkers } from '@replit/codemirror-indentation-markers';
import { stickyScroll } from '@fazelstudio/codemirror-stickyscroll';
import { hyperLink } from '@uiw/codemirror-extensions-hyper-link';
import { color } from '@uiw/codemirror-extensions-color';
import { autocompletion, closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import { useTheme } from '../../theme/ThemeProvider';
import type { CodeMirrorTheme } from '../../theme/types/theme.types';

// ── Services ──
import { fileEditorSync } from '../../services/file-editor-sync.service';
import { formatCode, isLanguageSupported } from '../../utils/format-code';
import { toastService } from '../ui/Toast';

const buildTheme = (theme: CodeMirrorTheme | undefined, dark: boolean): Extension => {
  if (!theme) return [];
  const s = theme.syntax;
  return [
    EditorView.theme(
      {
        '&': { backgroundColor: theme.background, color: theme.foreground },
        '.cm-content': { caretColor: theme.caret },
        '.cm-cursor, .cm-dropCursor': { borderLeftColor: theme.caret },
        '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection':
          { backgroundColor: theme.selection },
        '.cm-activeLine': { backgroundColor: theme.activeLine },
        '.cm-gutters': {
          backgroundColor: theme.background,
          color: theme.gutterForeground,
          border: 'none',
        },
        '.cm-activeLineGutter': { backgroundColor: theme.activeLine },
      },
      { dark },
    ),
    syntaxHighlighting(
      HighlightStyle.define([
        { tag: [t.comment, t.lineComment, t.blockComment], color: s.comment },
        { tag: [t.keyword, t.controlKeyword, t.moduleKeyword], color: s.keyword },
        { tag: [t.string, t.special(t.string)], color: s.string },
        { tag: t.number, color: s.number },
        { tag: [t.function(t.variableName), t.function(t.propertyName)], color: s.function },
        { tag: [t.typeName, t.className], color: s.type },
        { tag: [t.variableName, t.propertyName], color: s.variable },
        { tag: [t.operator, t.punctuation], color: s.operator },
        { tag: [t.bool, t.null, t.atom, t.constant(t.variableName)], color: s.constant },
        { tag: t.tagName, color: s.tag },
        { tag: t.attributeName, color: s.attribute },
        { tag: t.escape, color: s.escape },
        { tag: t.invalid, color: s.invalid },
      ]),
    ),
  ];
};

// ─── Interfaces ──────────────────────────────────────────────────────────────
export interface CodeBlockRef {
  getValue: () => string;
  focus: () => void;
  format: () => Promise<void>;
  getMatchCount: () => number;
  goToMatch: (index: number) => void;
  contentHeight?: number;
}

interface CodeBlockProps {
  code: string;
  language?: string;
  className?: string;
  filePath?: string;
  fileId?: string;
  showLineNumbers?: boolean;
  readOnly?: boolean;
  wordWrap?: string;
  editorOptions?: any;
  hideDiagnostics?: boolean;
  highlightRanges?: Array<{ startLine: number; endLine: number; color: string; label: string }>;
  themeConfig?: { background: string };
  searchTerm?: string;
  onChange?: (value: string) => void;
  revealPosition?: { line: number; column?: number; nonce: number } | null;
  onRevealed?: () => void;
  onEditorMounted?: (editor: CodeBlockRef) => void;
}

// ─── Functions ───────────────────────────────────────────────────────────────
const loadLanguage = async (lang: string): Promise<Extension | null> => {
  switch (lang) {
    case 'js':
    case 'jsx':
    case 'mjs':
    case 'cjs':
    case 'javascript':
      return (await import('@codemirror/lang-javascript')).javascript({ jsx: true });
    case 'ts':
    case 'typescript':
      return (await import('@codemirror/lang-javascript')).javascript({ typescript: true });
    case 'tsx':
      return (await import('@codemirror/lang-javascript')).javascript({
        jsx: true,
        typescript: true,
      });
    case 'json':
    case 'jsonc':
      return (await import('@codemirror/lang-json')).json();
    case 'md':
    case 'markdown':
      return (await import('@codemirror/lang-markdown')).markdown();
    case 'html':
    case 'htm':
      return (await import('@codemirror/lang-html')).html();
    case 'css':
    case 'scss':
    case 'less':
      return (await import('@codemirror/lang-css')).css();
    case 'py':
    case 'python':
      return (await import('@codemirror/lang-python')).python();
    case 'yaml':
    case 'yml':
      return (await import('@codemirror/lang-yaml')).yaml();
    case 'c':
    case 'h':
      return (await import('@fazelstudio/codemirror-lang-c')).c();
    case 'cpp':
    case 'cc':
    case 'cxx':
    case 'hpp':
    case 'hh':
      return (await import('@codemirror/lang-cpp')).cpp();
    case 'go':
      return (await import('@codemirror/lang-go')).go();
    case 'java':
      return (await import('@codemirror/lang-java')).java();
    case 'kt':
    case 'kts':
    case 'kotlin':
      return (await import('@fazelstudio/codemirror-lang-kotlin')).kotlin();
    case 'scala':
    case 'sc':
      return (await import('@fazelstudio/codemirror-lang-scala')).scala();
    case 'swift':
      return (await import('@fazelstudio/codemirror-lang-swift')).swift();
    case 'rs':
    case 'rust':
      return (await import('@codemirror/lang-rust')).rust();
    case 'php':
      return (await import('@codemirror/lang-php')).php();
    case 'lua':
      return (await import('@fazelstudio/codemirror-lang-lua')).lua();
    case 'sql':
      return (await import('@codemirror/lang-sql')).sql();
    case 'sass':
      return (await import('@codemirror/lang-sass')).sass();
    case 'vue':
      return (await import('@codemirror/lang-vue')).vue();
    case 'svelte':
      return (await import('@replit/codemirror-lang-svelte')).svelte();
    case 'astro':
      return (await import('@fazelstudio/codemirror-lang-astro')).astro();
    case 'component.html':
      return (await import('@codemirror/lang-angular')).angular();
    case 'xml':
    case 'svg':
    case 'xsd':
    case 'xsl':
      return (await import('@codemirror/lang-xml')).xml();
    case 'jinja':
    case 'j2':
      return (await import('@codemirror/lang-jinja')).jinja();
    case 'liquid':
      return (await import('@codemirror/lang-liquid')).liquid();
    case 'hbs':
    case 'handlebars':
      return (await import('@xiechao/codemirror-lang-handlebars')).handlebarsLanguage;
    case 'wat':
    case 'wast':
      return (await import('@codemirror/lang-wast')).wast();
    case 'prisma':
      return (await import('@fazelstudio/codemirror-lang-prisma')).prisma();
    case 'graphql':
    case 'gql':
      return (await import('cm6-graphql')).graphql();
    case 'jl':
    case 'julia':
      return (await import('@plutojl/lang-julia')).julia();
    case 'tex':
    case 'latex':
      return (await import('codemirror-lang-latex')).latex();
    case 'nix':
      return (await import('@replit/codemirror-lang-nix')).nix();
    case 'r':
      return (await import('codemirror-lang-r')).r();
    case 'sol':
    case 'solidity':
      return (await import('@replit/codemirror-lang-solidity')).solidity;
    case 'tf':
    case 'hcl':
      return (await import('codemirror-lang-hcl')).hcl();
    case 'ex':
    case 'exs':
    case 'elixir':
      return (await import('codemirror-lang-elixir')).elixir();
    case 'dot':
    case 'gv':
      return (await import('@viz-js/lang-dot')).dot();
    default:
      return null;
  }
};

// ─── Component ───────────────────────────────────────────────────────────────
export const CodeBlock = memo(
  forwardRef<CodeBlockRef, CodeBlockProps>(function CodeBlock(
    {
      code,
      language,
      className,
      filePath,
      fileId,
      showLineNumbers = true,
      readOnly = false,
      highlightRanges,
      revealPosition,
      onRevealed,
      onEditorMounted,
    },
    ref,
  ) {
    const hostRef = useRef<HTMLDivElement>(null);
    const viewRef = useRef<EditorView | null>(null);

    const languageCompartment = useRef(new Compartment());
    const themeCompartment = useRef(new Compartment());
    const highlightCompartment = useRef(new Compartment());
    const { currentPreset } = useTheme();
    const themeRef = useRef(currentPreset?.codemirror);
    themeRef.current = currentPreset?.codemirror;
    const dark = (currentPreset?.type ?? 'dark') === 'dark';
    const idsRef = useRef({ fileId, filePath });
    idsRef.current = { fileId, filePath };

    const saveToDisk = useCallback((): Promise<void> | null => {
      const view = viewRef.current;
      const { fileId: id, filePath: path } = idsRef.current;
      if (!view || !id || !path) return null;
      const content = view.state.doc.toString();
      return codeApi.fs.writeFile(path, content, true).then(() => {
        fileEditorSync.markSaved(id);
        fileEditorSync.setOriginalContent(id, content);
      });
    }, []);

    useEffect(() => {
      const host = hostRef.current;
      if (!host) return;

      const view = new EditorView({
        parent: host,
        state: EditorState.create({
          doc: code,
          extensions: [
            showLineNumbers ? [lineNumbers(), highlightActiveLineGutter(), foldGutter()] : [],
            EditorState.readOnly.of(readOnly),
            history(),
            drawSelection(),
            dropCursor(),
            highlightSpecialChars(),
            EditorState.allowMultipleSelections.of(true),
            rectangularSelection(),
            crosshairCursor(),
            indentOnInput(),
            bracketMatching(),
            closeBrackets(),
            autocompletion(),
            highlightActiveLine(),
            highlightSelectionMatches(),
            indentationMarkers({ hideFirstIndent: true }),
            stickyScroll({ maxStickyLines: 4 }),
            hyperLink,
            color,
            themeCompartment.current.of(buildTheme(themeRef.current, dark)),
            EditorView.lineWrapping,
            languageCompartment.current.of([]),
            highlightCompartment.current.of([]),
            keymap.of([
              {
                key: 'Mod-s',
                run: () => {
                  const pending = saveToDisk();
                  if (!pending) return false;
                  pending.catch((err: Error) => console.error('[CodeBlock] Save failed:', err));
                  return true;
                },
              },
              {
                key: 'Shift-Alt-f',
                run: () => {
                  const refValue: CodeBlockRef = {
                    getValue: () => view.state.doc.toString(),
                    focus: () => view.focus(),
                    format: async () => {
                      if (!language) return;
                      const lang = language.toLowerCase();
                      if (!isLanguageSupported(lang)) return;
                      const currentCode = view.state.doc.toString();
                      const result = await formatCode(currentCode, lang);
                      if (result.success && result.code && result.code !== currentCode) {
                        view.dispatch({
                          changes: { from: 0, to: view.state.doc.length, insert: result.code },
                        });
                        const id = idsRef.current.fileId;
                        if (id) fileEditorSync.markUnsaved(id, result.code);
                        toastService.show({
                          variant: 'success',
                          title: 'Formatted',
                          description: 'Code formatted successfully',
                        });
                      } else if (!result.success) {
                        toastService.show({
                          variant: 'error',
                          title: 'Format failed',
                          description: result.error || 'Unknown error',
                        });
                      }
                    },
                    getMatchCount: () => 0,
                    goToMatch: () => {},
                  };
                  refValue
                    .format()
                    .catch((err) => console.error('[CodeBlock] Format failed:', err));
                  return true;
                },
              },
              indentWithTab,
              ...closeBracketsKeymap,
              ...defaultKeymap,
              ...historyKeymap,
              ...foldKeymap,
              ...searchKeymap,
            ]),
            EditorView.updateListener.of((update) => {
              if (
                !update.docChanged ||
                update.transactions.some((tr) => tr.annotation(Transaction.remote))
              )
                return;
              const content = update.state.doc.toString();
              const { fileId: id, filePath: path } = idsRef.current;
              if (id) fileEditorSync.markUnsaved(id, content);
              if (path) fileEditorSync.notifyContent(path, content);
            }),
            EditorView.theme({
              '&': { height: '100%' },
              '.cm-scroller': {
                overflow: 'auto',
                fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
                fontSize: '12px',
              },
              '.cm-scroller::-webkit-scrollbar': {
                width: '14px',
              },
              '.cm-scroller::-webkit-scrollbar-thumb': {
                background: 'rgb(var(--border))',
                borderRadius: '0',
              },
              '.cm-scroller::-webkit-scrollbar-track': {
                background: 'transparent',
              },
              '.cm-content': { padding: '16px 0', userSelect: 'text !important' },
              '.cm-line': { userSelect: 'text !important' },
              '.cm-activeLine': { userSelect: 'text !important' },
            }),
          ],
        }),
      });

      viewRef.current = view;
      const refValue: CodeBlockRef = {
        getValue: () => view.state.doc.toString(),
        focus: () => view.focus(),
        format: async () => {
          if (!language) return;
          const lang = language.toLowerCase();
          if (!isLanguageSupported(lang)) return;
          const currentCode = view.state.doc.toString();
          const result = await formatCode(currentCode, lang);
          if (result.success && result.code && result.code !== currentCode) {
            view.dispatch({
              changes: { from: 0, to: view.state.doc.length, insert: result.code },
            });
            const id = idsRef.current.fileId;
            if (id) fileEditorSync.markUnsaved(id, result.code);
            toastService.show({
              variant: 'success',
              title: 'Formatted',
              description: 'Code formatted successfully',
            });
          } else if (!result.success) {
            toastService.show({
              variant: 'error',
              title: 'Format failed',
              description: result.error || 'Unknown error',
            });
          }
        },
        getMatchCount: () => 0,
        goToMatch: () => {},
        get contentHeight() {
          return view.contentHeight;
        },
      };
      onEditorMounted?.(refValue);

      return () => {
        view.destroy();
        if (viewRef.current === view) viewRef.current = null;
      };
    }, [filePath]);

    useImperativeHandle(
      ref,
      () => ({
        getValue: () => viewRef.current?.state.doc.toString() ?? '',
        focus: () => viewRef.current?.focus(),
        format: async () => {
          const view = viewRef.current;
          if (!view || !language) return;

          const lang = language.toLowerCase();
          if (!isLanguageSupported(lang)) {
            toastService.show({
              variant: 'error',
              title: 'Format not supported',
              description: `Language "${language}" is not supported for formatting`,
            });
            return;
          }

          const currentCode = view.state.doc.toString();
          const result = await formatCode(currentCode, lang);

          if (!result.success) {
            toastService.show({
              variant: 'error',
              title: 'Format failed',
              description: result.error || 'Unknown error',
            });
            return;
          }

          if (result.code && result.code !== currentCode) {
            view.dispatch({
              changes: { from: 0, to: view.state.doc.length, insert: result.code },
            });
            const id = idsRef.current.fileId;
            if (id) fileEditorSync.markUnsaved(id, result.code);
            toastService.show({
              variant: 'success',
              title: 'Formatted',
              description: 'Code formatted successfully',
            });
          }
        },
        getMatchCount: () => 0,
        goToMatch: () => {},
      }),
      [language],
    );

    useEffect(() => {
      let cancelled = false;
      void loadLanguage((language ?? '').toLowerCase()).then((extension) => {
        if (cancelled || !extension) return;
        viewRef.current?.dispatch({
          effects: languageCompartment.current.reconfigure(extension),
        });
      });
      return () => {
        cancelled = true;
      };
    }, [filePath, language]);

    useEffect(() => {
      viewRef.current?.dispatch({
        effects: themeCompartment.current.reconfigure(buildTheme(themeRef.current, dark)),
      });
    }, [currentPreset, dark]);

    useEffect(() => {
      const view = viewRef.current;
      if (!view || view.state.doc.toString() === code) return;
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: code },
        annotations: [Transaction.remote.of(true), Transaction.addToHistory.of(false)],
      });
      const id = idsRef.current.fileId;
      if (id) {
        fileEditorSync.markSaved(id);
        fileEditorSync.setOriginalContent(id, code);
      }
    }, [code]);

    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      const { doc } = view.state;
      const marks = (highlightRanges ?? []).flatMap(({ startLine, endLine, color, label }) => {
        const line = Decoration.line({
          attributes: { style: `background-color: ${color}`, title: label },
        });
        const from = Math.max(startLine, 1);
        const count = Math.max(Math.min(endLine, doc.lines) - from + 1, 0);
        return Array.from({ length: count }, (_, i) => line.range(doc.line(from + i).from));
      });
      view.dispatch({
        effects: highlightCompartment.current.reconfigure(
          EditorView.decorations.of(Decoration.set(marks, true)),
        ),
      });
    }, [highlightRanges, code]);

    useEffect(() => {
      if (fileId) fileEditorSync.setOriginalContent(fileId, code);
    }, [fileId]);

    useEffect(() => {
      if (!fileId || !filePath) return;

      const onKeyDown = (e: KeyboardEvent) => {
        if (!e.ctrlKey || e.shiftKey || e.altKey || e.key.toLowerCase() !== 's') return;
        const el = hostRef.current;
        if (!el || getComputedStyle(el).visibility === 'hidden' || el.offsetParent === null) return;
        if (!fileEditorSync.isDirty(fileId)) return;
        e.preventDefault();
        e.stopPropagation();
        saveToDisk()?.catch((err: Error) => console.error('[CodeBlock] Save failed:', err));
      };

      const onSaveRequest = (e: Event) => {
        const detail = (e as CustomEvent<{ fileId: string; pending: Promise<void>[] }>).detail;
        if (!detail || detail.fileId !== fileId) return;
        const pending = saveToDisk();
        if (pending) detail.pending.push(pending);
      };

      window.addEventListener('keydown', onKeyDown, true);
      window.addEventListener('code:save-file', onSaveRequest);
      return () => {
        window.removeEventListener('keydown', onKeyDown, true);
        window.removeEventListener('code:save-file', onSaveRequest);
      };
    }, [fileId, filePath, saveToDisk]);

    useEffect(() => {
      const view = viewRef.current;
      if (!view || !revealPosition) return;
      const line = view.state.doc.line(
        Math.min(Math.max(revealPosition.line, 1), view.state.doc.lines),
      );
      const pos = Math.min(line.from + Math.max((revealPosition.column ?? 1) - 1, 0), line.to);
      view.dispatch({
        selection: { anchor: pos },
        effects: EditorView.scrollIntoView(pos, { y: 'center' }),
      });
      onRevealed?.();
    }, [revealPosition?.nonce]);

    return (
      <div
        ref={hostRef}
        className={`w-full h-full overflow-auto ${className ?? ''}`}
        style={{
          scrollbarWidth: 'auto',
          scrollbarColor: 'rgb(var(--border) / 0.5) transparent',
        }}
        onCopy={(e) => {
          const view = viewRef.current;
          if (!view) return;
          const selection = view.state.selection;
          const selectedText = selection.ranges
            .map((r) => view.state.sliceDoc(r.from, r.to))
            .join('\n');
          const fullText = view.state.doc.toString();

          // Force copy selection text nếu có, fallback toàn bộ nếu empty
          const textToCopy = selectedText.length > 0 ? selectedText : fullText;

          // Use modern async clipboard API for better reliability
          e.preventDefault();
          navigator.clipboard
            .writeText(textToCopy)
            .then(() => {})
            .catch((err) => {
              console.error('[CodeBlock] Clipboard write failed:', err);
              // Fallback to sync clipboard
              if (e.clipboardData) {
                e.clipboardData.setData('text/plain', textToCopy);
              }
            });
        }}
      />
    );
  }),
);

export default CodeBlock;
