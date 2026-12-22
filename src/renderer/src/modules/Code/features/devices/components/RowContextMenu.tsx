// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──
import { Fragment, memo, type ReactNode } from 'react';

// ── UI ──
import {
  Dropdown,
  DropdownTrigger,
  DropdownContent,
  DropdownItem,
  DropdownSeparator,
} from '@renderer/components/ui/Dropdown';

// ─── Interfaces ──────────────────────────────────────────────────────────────
export interface MenuEntry {
  label: string;
  icon: ReactNode;
  onClick: () => void;
  variant?: 'default' | 'error';
  disabled?: boolean;
  separatorBefore?: boolean;
}

interface RowContextMenuProps {
  position: { top: number; left: number };
  entries: MenuEntry[];
  onClose: () => void;
}

// ─── Component ───────────────────────────────────────────────────────────────
export const RowContextMenu = memo(function RowContextMenu({ position, entries, onClose }: RowContextMenuProps) {
  return (
    <Dropdown
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      strategy={'fixed'}
      trigger={'contextmenu'}
      position={position}
    >
      <DropdownTrigger asChild>
        <span />
      </DropdownTrigger>

      <DropdownContent>
        {entries.map((e) => (
          <Fragment key={e.label}>
            {e.separatorBefore && <DropdownSeparator />}
            <DropdownItem icon={e.icon} variant={e.variant} disabled={e.disabled} onClick={e.onClick}>
              {e.label}
            </DropdownItem>
          </Fragment>
        ))}
      </DropdownContent>
    </Dropdown>
  );
});