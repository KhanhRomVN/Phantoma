import type { ReactNode } from 'react';
import type { CodeLayoutId } from '../../shared/stores/code-layout.store';

const ICONS: Record<CodeLayoutId, ReactNode> = {
  default: (
    <>
      <path d="M12 12C6 12 3 9 3 3c6 0 9 3 9 9z" />
      <path d="M12 12c0-6 3-9 9-9 0 6-3 9-9 9z" />
      <path d="M12 12c6 0 9 3 9 9-6 0-9-3-9-9z" />
      <path d="M12 12c0 6-3 9-9 9 0-6 3-9 9-9z" />
    </>
  ),
  vscode: (
    <>
      <path d="M12 2.5 20.5 7.25v9.5L12 21.5 3.5 16.75v-9.5z" />
      <path d="M3.5 7.25 12 12l8.5-4.75" />
      <path d="M12 12v9.5" />
    </>
  ),
  zen: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M20.5 8.5A9 9 0 0 0 5 6.5" />
      <path d="M3.5 15.5A9 9 0 0 0 19 17.5" />
      <circle cx="5" cy="6.5" r="1" />
      <circle cx="19" cy="17.5" r="1" />
    </>
  ),
  review: (
    <>
      <path d="M3 7c3-4 6-4 9 0s6 4 9 0" />
      <path d="M3 12c3-4 6-4 9 0s6 4 9 0" />
      <path d="M3 17c3-4 6-4 9 0s6 4 9 0" />
    </>
  ),
};

export function LayoutIcon({ id, className }: { id: CodeLayoutId; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {ICONS[id]}
    </svg>
  );
}