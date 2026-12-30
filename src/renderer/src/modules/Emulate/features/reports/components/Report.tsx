/**
 * ------------------------------------------------------------------
 * ReportPanel
 * ------------------------------------------------------------------
 * Panel chính hiển thị danh sách report (trái) và nội dung markdown
 * của report đang chọn (phải). Mỗi report chỉ là một file markdown.
 * Dùng ResizableSplit để có thể kéo thay đổi kích thước.
 *
 * Dữ liệu được load từ backend API thông qua useReportStore.
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import React, { useEffect, useCallback } from 'react';

// ── UI ──
import { ResizableSplit } from '@renderer/components/ui/ResizableSplit/ResizableSplit';

// ── Components ──
import { ReportListPanel } from './ReportListPanel';
import { ReportViewPanel } from './ReportViewPanel';

// ── Stores ──
import { useReportStore } from '../stores/report.store';
import { FileText } from 'lucide-react';
import { toastService } from '@renderer/components/ui/Toast';
import { TabEmptyState } from '@renderer/modules/Emulate/app/layout/TabEmptyState';

// ─── Types ──────────────────────────────────────────────────────────────
interface ReportPanelProps {
  targetId: string | null;
}

// ─── Component ──────────────────────────────────────────────────────────
export const ReportPanel: React.FC<ReportPanelProps> = ({ targetId }) => {
  const reports = useReportStore((s) => s.reports);
  const selectedReportId = useReportStore((s) => s.selectedReportId);
  const setSelectedReportId = useReportStore((s) => s.setSelectedReportId);
  const loadReports = useReportStore((s) => s.loadReports);

  const reload = useCallback(() => {
    if (targetId) {
      loadReports(targetId);
    }
  }, [targetId, loadReports]);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => {
    const handleReportUpdated = () => reload();
    window.addEventListener('report-updated', handleReportUpdated);
    return () => window.removeEventListener('report-updated', handleReportUpdated);
  }, [reload]);

  const selectedReport = reports.find((r) => r.id === selectedReportId) || null;

  if (reports.length === 0) {
    const createFirstReport = async () => {
      if (!targetId) return;
      try {
        const report = await useReportStore
          .getState()
          .createReport(targetId, '# Untitled 1\n\n## Summary\n\n', 'Untitled 1');
        setSelectedReportId(report.id);
      } catch (error) {
        console.error('[ReportPanel] Failed to create report:', error);
        toastService.show({ variant: 'error', title: 'Create report failed' });
      }
    };

    return (
      <TabEmptyState
        icon={FileText}
        chips={['MD', 'POC', 'CVE']}
        title="No reports yet"
        description={
          targetId ? 'Create a new markdown report.' : 'Select a target to create a report.'
        }
        action={targetId ? { label: 'New Report', onClick: createFirstReport } : undefined}
      />
    );
  }

  return (
    <div className="flex h-full w-full flex-col">
      <ResizableSplit direction="horizontal" initialSize={30} minSize={15} maxSize={50}>
        <ReportListPanel
          reports={reports}
          selectedReportId={selectedReportId}
          onSelectReport={setSelectedReportId}
          targetId={targetId}
        />
        <ReportViewPanel report={selectedReport} targetId={targetId} />
      </ResizableSplit>
    </div>
  );
};

export default ReportPanel;