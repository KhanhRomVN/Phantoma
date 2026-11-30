// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──
import { memo } from 'react';

// ── UI ──
import { Trash2 } from 'lucide-react';
import {
  Dropdown,
  DropdownTrigger,
  DropdownContent,
  DropdownItem,
} from '@renderer/components/ui/Dropdown';

// ─── Interfaces ──────────────────────────────────────────────────────────────
interface RemoteBranchContextMenuProps {
  position: { top: number; left: number };
  onClose: () => void;
  onDelete: () => void;
}

// ─── Component ───────────────────────────────────────────────────────────────
export const RemoteBranchContextMenu = memo(function RemoteBranchContextMenu({
  position,
  onClose,
  onDelete,
}: RemoteBranchContextMenuProps) {
  // ── Render ──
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
        <DropdownItem icon={<Trash2 className={'w-3.5 h-3.5'} />} onClick={onDelete}>
          Delete remote branch
        </DropdownItem>
      </DropdownContent>
    </Dropdown>
  );
});