/**
 * ------------------------------------------------------------------
 * SourcesPanel
 * ------------------------------------------------------------------
 * Panel hiển thị source code dạng cây thư mục — tương tự DevTools
 * Sources tab. Hỗ trợ unpacked scripts và file explorer.
 *
 * Các chức năng chính:
 * - Build source tree từ requests và unpacked scripts
 * - File explorer với stats (tổng files, obfuscated files)
 * - Hiển thị nội dung source đã chọn
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useState, useMemo } from 'react';

// ── UI ──
import { ResizableSplit } from '@renderer/components/ui/ResizableSplit/ResizableSplit';
import { FileExplorePanel } from './FileExplorePanel';
import { FileContentSection, SelectedSourceContent } from './FileContentSection';
import { SourceEmptyState } from './SourceEmptyState';

// ── Hooks ──
import type { CdpScriptUnpackedData } from '../../network/types/network.types';

// ── Stores ──
import { useNetworkStore } from '../../network/stores/network.store';

// ── Types ──
import type { SourceNode } from '../utils/source-tree.util';

// ── Utils ──
import { buildSourceTree } from '../utils/source-tree.util';

// ─── Types ──────────────────────────────────────────────────────────────
interface SourcesPanelProps {
  unpackedScripts?: Map<string, CdpScriptUnpackedData>;
  onClose?: () => void;
}

// ─── Component ──────────────────────────────────────────────────────────
export function SourcesPanel({ unpackedScripts }: SourcesPanelProps) {
  const assetsVersion = useNetworkStore((s) => s.assetsVersion);
  const requests = useMemo(
    () => Array.from(useNetworkStore.getState().assetMap.values()),
    [assetsVersion],
  );
  const [selectedContent, setSelectedContent] = useState<SelectedSourceContent | null>(null);

  const sourceTree = useMemo(() => {
    const sources: Array<{
      url: string;
      size?: number;
      scriptId?: string;
      staticSource?: string;
      unpackedSource?: string;
      isDifferent?: boolean;
      compressionRatio?: string;
    }> = [];
    if (unpackedScripts) {
      for (const [, script] of unpackedScripts) {
        sources.push({
          url: script.url,
          size: script.unpackedSource.length,
          scriptId: script.scriptId,
          staticSource: script.staticSource || undefined,
          unpackedSource: script.unpackedSource,
          isDifferent: script.isDifferent,
          compressionRatio: script.compressionRatio,
        });
      }
    }
    requests.forEach((req) => {
      const isSource =
        req.type?.toUpperCase() === 'JS' ||
        req.type?.toUpperCase() === 'CSS' ||
        req.type?.toUpperCase() === 'HTML';
      if (isSource && req.responseBody) {
        if (!sources.some((s) => s.url === req.url)) {
          const bodyContent =
            typeof req.responseBody === 'string'
              ? req.responseBody
              : JSON.stringify(req.responseBody);
          sources.push({ url: req.url, size: bodyContent.length, unpackedSource: bodyContent });
        }
      }
    });
    return buildSourceTree(sources);
  }, [requests, unpackedScripts]);

  const handleSelectNode = (node: SourceNode) => {
    if (node.type !== 'file') return;
    setSelectedContent({
      content: node.unpackedSource || node.staticSource || '',
      fileName: node.name,
      language: 'javascript',
      isDifferent: node.isDifferent,
      compressionRatio: node.compressionRatio,
    });
  };

  const stats = useMemo(() => {
    let totalFiles = 0,
      obfuscatedFiles = 0;
    function count(nodes: SourceNode[]) {
      for (const node of nodes) {
        if (node.type === 'file') {
          totalFiles++;
          if (node.isDifferent) obfuscatedFiles++;
        }
        if (node.children) count(node.children);
      }
    }
    count(sourceTree.roots);
    return { totalFiles, obfuscatedFiles };
  }, [sourceTree]);

  if (sourceTree.roots.length === 0) {
    return (
      <SourceEmptyState
        title="No source files yet"
        description="Start a session and browse the target. Captured JS, CSS and HTML files show up here."
      />
    );
  }

  return (
    <div className="flex h-full w-full flex-col">
      <ResizableSplit direction="horizontal" initialSize={30} minSize={15} maxSize={50}>
        <FileExplorePanel tree={sourceTree} stats={stats} onSelectNode={handleSelectNode} />
        <FileContentSection selectedContent={selectedContent} />
      </ResizableSplit>
    </div>
  );
}

export default SourcesPanel;
