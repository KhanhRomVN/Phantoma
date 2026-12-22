// ─── Imports ─────────────────────────────────────────────────────────────────
// ── UI ──
import { AlertTriangle, Trash2 } from 'lucide-react';
import { Modal } from '@renderer/components/ui/Modal';
import { ModalBody } from '@renderer/components/ui/Modal/ModalBody';
import { ModalFooter } from '@renderer/components/ui/Modal/ModalFooter';
import { Button } from '@renderer/components/ui/Button';

// ─── Interfaces ──────────────────────────────────────────────────────────────
interface ConfirmDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  name: string;
  note?: string;
}

// ─── Component ───────────────────────────────────────────────────────────────
export function ConfirmDeleteModal({ isOpen, onClose, onConfirm, title, name, note }: ConfirmDeleteModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} className={'max-w-[400px]'}>
      <ModalBody className={'px-5 py-6'}>
        <div className={'flex flex-col items-center gap-3 text-center'}>
          <div className={'grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-error/20 bg-error/10 text-error'}>
            <AlertTriangle className={'h-5 w-5'} strokeWidth={1.8} />
          </div>
          <h3 className={'text-base font-semibold leading-snug text-text-primary'}>{title}</h3>
          <p className={'max-w-[300px] text-xs leading-relaxed text-text-secondary'}>
            Are you sure you want to remove <b className={'font-medium text-text-primary'}>{name}</b>?
            {note && <> {note}</>}
          </p>
        </div>
      </ModalBody>

      <ModalFooter className={'gap-0 border-t border-border p-0'}>
        <Button
          onClick={onClose}
          className={'h-[42px] flex-1 rounded-none border-r border-border bg-text-secondary/10 text-xs font-medium text-text-secondary hover:bg-text-secondary/20 hover:text-text-primary active:bg-text-secondary/30'}
        >
          Cancel
        </Button>
        <Button
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className={'flex h-[42px] flex-1 items-center justify-center gap-1.5 rounded-none bg-error/10 text-xs font-semibold text-error transition-colors hover:bg-error hover:text-text-primary active:bg-error/80'}
        >
          <Trash2 className={'h-3.5 w-3.5'} />
          Remove
        </Button>
      </ModalFooter>
    </Modal>
  );
}