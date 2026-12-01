// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──
import { memo, useCallback, useEffect, useRef, useState } from 'react';

// ── Components ──
import CodeBlock from '@renderer/components/common/CodeBlock';
import { FileBreadcrumb } from './FileBreadcrumb';

// ── Services ──
import { fsIpc } from '../../../shared/ipc/fs.ipc';
import { dialogIpc } from '@renderer/ipc/dialog.ipc';
import { codeApi } from '@renderer/api/code/code.api';

// ── Stores ──
import { useCodeStore } from '../../../shared/stores/code.store';
import { toastService } from '@renderer/components/ui/Toast';

// ─── Interfaces ──────────────────────────────────────────────────────────────
interface CodeFileProps {
  filePath?: string;
  fileId?: string;
  cwd?: string;
}

// ─── Component ───────────────────────────────────────────────────────────────
export const CodeFile = memo(function CodeFile({ filePath, fileId, cwd }: CodeFileProps) {
  const [code, setCode] = useState<string | null>(null);
  const [editorReady, setEditorReady] = useState(false);
  const loadStartRef = useRef(0);
  const editorRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const savingRef = useRef(false);
  const markFileAsSaved = useCodeStore((s) => s.markFileAsSaved);
  const setOriginalContent = useCodeStore((s) => s.setOriginalContent);
  const reveal = useCodeStore((s) =>
    s.fileReveal && s.fileReveal.filePath === filePath ? s.fileReveal : null,
  );
  const clearFileReveal = useCodeStore((s) => s.clearFileReveal);

  useEffect(() => {
    if (!filePath) {
      setCode('');
      return;
    }
    let cancelled = false;
    setCode(null);
    setEditorReady(false);
    loadStartRef.current = performance.now();
    codeApi.fs
      .readFile(filePath, true)
      .then((content: string) => {
        if (!cancelled) setCode(content ?? '');
      })
      .catch((err: unknown) => {
        console.error('[CodeFile] Read file failed:', filePath, err);
        if (!cancelled) setCode('');
      });

    // ── Render ──
    return () => {
      cancelled = true;
    };
  }, [filePath]);

  const handleSaveTemp = useCallback(async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      const result = await dialogIpc.showSave({
        defaultPath: cwd ? `${cwd}/Untitled.md` : 'Untitled.md',
      });
      if (!result || result.canceled || !result.filePath) return;
      const content: string = editorRef.current?.getValue() ?? '';
      await fsIpc.writeFile(result.filePath, content);
      if (fileId) {
        markFileAsSaved(fileId);
        setOriginalContent(fileId, content);
      }
      window.dispatchEvent(
        new CustomEvent('code:temp-file-saved', { detail: { fileId, filePath: result.filePath } }),
      );
    } catch (err) {
      console.error('[CodeFile] Save temp file failed:', err);
      toastService.show({
        variant: 'error',
        title: 'Save file failed',
        description: String((err as Error)?.message ?? err).split('\n')[0],
      });
    } finally {
      savingRef.current = false;
    }
  }, [cwd, fileId, markFileAsSaved, setOriginalContent]);

  useEffect(() => {
    if (filePath || !fileId) return;

    // ── Handlers ──
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.ctrlKey || e.shiftKey || e.altKey || e.key.toLowerCase() !== 's') return;
      const el = containerRef.current;
      if (!el || !editorRef.current) return;
      if (getComputedStyle(el).visibility === 'hidden' || el.offsetParent === null) return;
      const active = document.activeElement;
      if (active && active !== document.body && !el.contains(active)) return;
      e.preventDefault();
      e.stopPropagation();
      void handleSaveTemp();
    };
    window.addEventListener('keydown', onKeyDown, true);

    // ── Render ──
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [filePath, fileId, handleSaveTemp]);

  const handleEditorMounted = useCallback(
    (editor: any) => {
      editorRef.current = editor;
      setEditorReady(true);
    },
    [filePath],
  );

  const body = (
    <div ref={containerRef} className="relative flex-1 min-h-[3000px]">
      {code !== null && (
        <CodeBlock
          code={code}
          language={filePath ? filePath.split('.').pop() : 'markdown'}
          filePath={filePath}
          fileId={fileId}
          showLineNumbers
          revealPosition={reveal}
          onRevealed={clearFileReveal}
          onEditorMounted={handleEditorMounted}
        />
      )}
      {!editorReady && (
        <div className="absolute inset-0 z-10 flex flex-col gap-2 overflow-hidden p-4 animate-pulse pointer-events-none">
          {[60, 85, 40, 70, 55, 90, 35, 75, 50, 80, 45, 65, 30, 70, 55, 85, 40, 60].map((w, i) => (
            <div key={i} className="h-3 rounded bg-text-secondary/10" style={{ width: `${w}%` }} />
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="flex-1 h-full min-h-0 flex flex-col">
      {filePath && <FileBreadcrumb filePath={filePath} />}
      {body}
    </div>
  );
});
