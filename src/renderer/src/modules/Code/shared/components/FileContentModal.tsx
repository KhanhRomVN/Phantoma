import React from 'react';
import { CodeBlock } from '@renderer/components/block/CodeBlock';
import { Modal, ModalBody } from '@renderer/components/ui/Modal';
import { codeApi } from '@renderer/modules/Code/code.api';
import { getFileIconPath } from '@renderer/utils/file-icon';
import { X } from 'lucide-react';


// ─── Line diff ────────────────────
type LineStatus = 'same' | 'add' | 'del';

function computeLineDiff(
  oldText: string,
  newText: string,
): { left: LineStatus[]; right: LineStatus[] } {
  const a = oldText.split('\n');
  const b = newText.split('\n');
  const n = a.length;
  const m = b.length;
  const left: LineStatus[] = a.map(() => 'del');
  const right: LineStatus[] = b.map(() => 'add');
  if (n * m > 4_000_000) {
    return { left: a.map(() => 'same'), right: b.map(() => 'same') };
  }
  const w = m + 1;
  const dp = new Uint32Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i * w + j] =
        a[i] === b[j]
          ? dp[(i + 1) * w + j + 1] + 1
          : Math.max(dp[(i + 1) * w + j], dp[i * w + j + 1]);
    }
  }
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      left[i] = 'same';
      right[j] = 'same';
      i++;
      j++;
    } else if (dp[(i + 1) * w + j] >= dp[i * w + j + 1]) {
      i++;
    } else {
      j++;
    }
  }
  return { left, right };
}

function CodeView({
  content,
  filePath,
  lineStatus,
}: {
  content: string;
  filePath: string;
  lineStatus?: LineStatus[];
}) {
  const highlightRanges = React.useMemo(
    () =>
      lineStatus?.flatMap((status, i) =>
        status === 'same'
          ? []
          : [{ startLine: i + 1, endLine: i + 1, color: `rgb(var(--${status === 'add' ? 'success' : 'error'}) / 0.2)`, label: '' }],
      ),
    [lineStatus],
  );
  return (
    <div className="flex-1 min-h-0">
      <CodeBlock
        code={content}
        language={filePath.split('.').pop()?.toLowerCase()}
        highlightRanges={highlightRanges}
        readOnly
      />
    </div>
  );
}

const DEFAULT_NEW_LABEL = 'Nội dung mới';
const DEFAULT_OLD_LABEL = 'Nội dung cũ';

export type FilePreviewMode = 'content' | 'diff';

// Width cố định theo từng mode — content nhỏ gọn, diff rộng để đủ 2 cột.
const MODAL_WIDTH_CLASS: Record<FilePreviewMode, string> = {
  content: 'w-[60vw] max-w-[900px] h-[70vh]',
  diff: 'w-[54vw] max-w-[900px] h-[85vh]',
};

export interface FileContentModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Đường dẫn file — dùng cho tiêu đề, nhận diện ngôn ngữ, và đọc nội dung đang có trên đĩa */
  filePath: string;
  /** Nội dung sẽ được ghi bởi tool (vd: action.params.content / new_content) */
  newContent: string;
  /** Chế độ hiển thị: chỉ nội dung mới, hay so sánh 2 cột */
  mode: FilePreviewMode;
  /**
   * Nội dung cũ để so sánh (cột trái) khi mode='diff'.
   * Nếu bỏ trống → modal sẽ đọc nội dung hiện tại trên đĩa (nếu fetchOldContent=true).
   */
  oldContent?: string;
  /** Có đọc nội dung file hiện tại từ đĩa khi mode='diff' và không truyền oldContent (mặc định: bật) */
  fetchOldContent?: boolean;
  /** Nhãn cột phải */
  newContentLabel?: string;
  /** Nhãn cột trái (chỉ dùng khi mode='diff') */
  oldContentLabel?: string;
}

/**
 * FileContentModal — modal xem nội dung file hoặc diff 2 cột, dùng chung cho
 * các file renderer trong chat (write_to_file, replace_in_file...).
 *
 * Mode do caller quyết định (không có tab bar chuyển đổi trong modal).
 *
 * Lưu ý hiệu năng:
 * - Hiển thị nội dung bằng CodeBlock ở chế độ chỉ đọc.
 * - Không đọc file/không render gì cho tới khi modal mở.
 * - Cột trái ở mode='diff' chỉ đọc đĩa khi cần thiết (không truyền oldContent).
 * - State được reset khi đóng modal để tránh RAM/CPU tăng sau nhiều lần mở.
 */
export const FileContentModal: React.FC<FileContentModalProps> = ({
  isOpen,
  onClose,
  filePath,
  newContent,
  mode,
  oldContent,
  fetchOldContent = true,
  newContentLabel = DEFAULT_NEW_LABEL,
  oldContentLabel = DEFAULT_OLD_LABEL,
}) => {
  const [diskContent, setDiskContent] = React.useState<string | null>(null);
  const [loadingDisk, setLoadingDisk] = React.useState(false);

  // Reset state khi đóng modal — giải phóng string lớn + tránh trạng thái cũ
  React.useEffect(() => {
    if (!isOpen) {
      setDiskContent(null);
      setLoadingDisk(false);
    }
  }, [isOpen]);

  // Chỉ đọc nội dung file trên đĩa khi mode='diff' và không có oldContent truyền sẵn
  React.useEffect(() => {
    if (!isOpen || mode !== 'diff') return;
    if (oldContent !== undefined) return;
    if (!fetchOldContent || !filePath) return;

    let cancelled = false;
    setLoadingDisk(true);
    codeApi.fs
      .readFile(filePath, true)
      .then((content: string) => {
        if (cancelled) return;
        setDiskContent(content ?? '');
        setLoadingDisk(false);
      })
      .catch(() => {
        if (cancelled) return;
        setDiskContent(null);
        setLoadingDisk(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, mode, oldContent, fetchOldContent, filePath]);

  if (!isOpen) return null;

  const fileName = filePath.split('/').pop() || filePath;
  const leftContent = oldContent !== undefined ? oldContent : diskContent;
  const showLoadingLeft = oldContent === undefined && loadingDisk;
  const diffStatus =
    mode === 'diff' && !showLoadingLeft
      ? leftContent === null
        ? { left: [] as LineStatus[], right: newContent.split('\n').map((): LineStatus => 'add') }
        : computeLineDiff(leftContent, newContent)
      : null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} className={MODAL_WIDTH_CLASS[mode]}>
      {/* Custom header cho file preview — có icon theo loại file */}
      <div className="px-5 py-3 border-b border-border shrink-0 flex items-center gap-3">
        <img
          src={getFileIconPath(fileName)}
          alt=""
          style={{ width: '20px', height: '20px' }}
          className="shrink-0"
        />
        <div className="flex-1 min-w-0">
          <h3 className="text-base font-bold text-text-primary truncate">{fileName}</h3>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg bg-card-hover text-text-secondary outline-none hover:bg-error/15 hover:text-error transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <ModalBody className="!p-0 flex flex-col min-h-0">
        {mode === 'content' ? (
          <CodeView content={newContent} filePath={filePath} />
        ) : (
          <div className="flex-1 grid grid-cols-2 min-h-0 divide-x divide-border">
            <div className="flex flex-col min-h-0 overflow-hidden">
              <div className="px-3 py-1.5 text-[11px] font-semibold text-text-secondary bg-card-background/50 border-b border-border shrink-0">
                {oldContentLabel}
              </div>
              {showLoadingLeft ? (
                <div className="flex-1 flex items-center justify-center text-text-secondary/40 text-sm">
                  Đang tải...
                </div>
              ) : leftContent === null ? (
                <div className="flex-1 flex items-center justify-center text-text-secondary/40 text-xs italic px-3 text-center">
                  File chưa tồn tại trên đĩa
                </div>
              ) : (
                <CodeView
                  content={leftContent}
                  filePath={filePath}
                  lineStatus={diffStatus?.left}
                />
              )}
            </div>
            <div className="flex flex-col min-h-0 overflow-hidden">
              <div className="px-3 py-1.5 text-[11px] font-semibold text-text-secondary bg-card-background/50 border-b border-border shrink-0">
                {newContentLabel}
              </div>
              <CodeView
                content={newContent}
                filePath={filePath}
                lineStatus={diffStatus?.right}
              />
            </div>
          </div>
        )}
      </ModalBody>
    </Modal>
  );
};

export default FileContentModal;
