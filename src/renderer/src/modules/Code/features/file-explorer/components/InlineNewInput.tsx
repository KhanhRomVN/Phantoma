import { useRef, useEffect, useState } from 'react';
import { toastService } from '@renderer/components/ui/Toast';
import { codeApi } from '@renderer/modules/Code/code.api';
import { getFileIconPath, getFolderIconPath } from '@renderer/utils/file-icon';

// ─── InlineNewInput ─────────────────────────────────────────────────────────
export interface InlineNewInputProps {
  type: 'file' | 'folder';
  parentPath: string;
  depth: number;
  onCreated: () => void;
  onCancel: () => void;
}

export function InlineNewInput({
  type,
  parentPath,
  depth,
  onCreated,
  onCancel,
}: InlineNewInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const submittedRef = useRef(false);
  const [value, setValue] = useState('');

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
    const frame = requestAnimationFrame(() => {
      containerRef.current?.scrollIntoView({ block: 'center' });
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const handleSubmit = async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    const name = inputRef.current?.value.trim();
    if (!name) {
      onCancel();
      return;
    }
    try {
      const fullPath = `${parentPath}/${name}`;
      if (type === 'file') {
        await codeApi.fs.writeFile(fullPath, '');
      } else {
        await codeApi.fs.mkdir(fullPath);
      }
      window.dispatchEvent(
        new CustomEvent('explorer:created', { detail: { path: fullPath, type } }),
      );
      onCreated();
    } catch (err) {
      console.error(`[FileExplorer] Failed to create ${type}:`, err);
      toastService.show({
        variant: 'error',
        title: type === 'file' ? 'Create file failed' : 'Create folder failed',
        description: String((err as Error)?.message ?? err).split('\n')[0],
      });
      onCancel();
    }
  };

  const leaf = value.trim().split('/').pop() ?? '';
  const iconSrc = type === 'folder' ? getFolderIconPath(leaf, false) : getFileIconPath(leaf);
  const fallbackIcon = type === 'folder' ? '/images/icon/folder-base.svg' : '/images/icon/file.svg';

  return (
    <div
      ref={containerRef}
      className="flex items-stretch gap-1.5 w-full h-7"
      style={{ paddingLeft: `${8 + depth * 12 + 20}px` }}
    >
      <img
        src={iconSrc}
        alt=""
        className="w-4 h-4 shrink-0 self-center"
        onError={(e) => {
          e.currentTarget.onerror = null;
          e.currentTarget.src = fallbackIcon;
        }}
      />
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="flex-1 bg-input-background text-[13px] text-text-primary outline outline-1 -outline-offset-1 outline-dashed outline-primary focus:outline-dashed focus-visible:outline-dashed rounded px-1.5 h-full"
        placeholder={type === 'folder' ? 'Folder name...' : 'File name...'}
        onKeyDown={(e) => {
          if (e.key === 'Enter') handleSubmit();
          if (e.key === 'Escape') {
            submittedRef.current = true;
            onCancel();
          }
        }}
        onBlur={handleSubmit}
      />
    </div>
  );
}
