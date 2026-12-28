/**
 * ------------------------------------------------------------------
 * useGlobalCopyShortcut
 * ------------------------------------------------------------------
 * Hook bắt Ctrl/Cmd+C toàn cục và ghi đoạn text đang chọn vào clipboard.
 * ------------------------------------------------------------------
 */

import { useEffect } from 'react';

export const useGlobalCopyShortcut = () => {
  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        const selection = window.getSelection();
        const selectedText = selection?.toString();

        if (selectedText && selectedText.trim().length > 0) {
          try {
            await navigator.clipboard.writeText(selectedText);
          } catch (err) {
            console.error('[GlobalCopy] Failed to copy to clipboard:', err);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
};
