// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──
import { useEffect, useState } from 'react';

// ── UI ──
import { AlertTriangle, Loader2, Trash2 } from 'lucide-react';
import { Modal } from '@renderer/components/ui/Modal';
import { ModalBody } from '@renderer/components/ui/Modal/ModalBody';
import { ModalFooter } from '@renderer/components/ui/Modal/ModalFooter';
import { Button } from '@renderer/components/ui/Button';

// ─── Interfaces ──────────────────────────────────────────────────────────────
interface ConfirmDeleteRemoteBranchModalProps {
  isOpen: boolean;
  refName: string;
  onClose: () => void;
  onConfirm: () => Promise<{ error?: string } | void>;
}

// ─── Component ───────────────────────────────────────────────────────────────
export function ConfirmDeleteRemoteBranchModal({
  isOpen,
  refName,
  onClose,
  onConfirm,
}: ConfirmDeleteRemoteBranchModalProps) {
  // ── State ──
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // ── Effects ──
  useEffect(() => {
    if (!isOpen) setError('');
  }, [isOpen]);

  // ── Handlers ──
  const handleClose = () => {
    if (submitting) return;
    onClose();
  };

  const handleConfirm = async () => {
    setSubmitting(true);
    setError('');
    try {
      const res = await onConfirm();
      if (res && res.error) {
        setError(res.error);
        return;
      }
      onClose();
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setSubmitting(false);
    }
  };

  // ── Render ──
  return (
    <Modal isOpen={isOpen} onClose={handleClose} className={'max-w-[400px]'}>
      <ModalBody className={'py-6 px-5'}>
        <div className={'flex flex-col items-center text-center gap-3'}>
          <div
            className={
              'w-11 h-11 rounded-xl border grid place-items-center shrink-0 bg-error/10 border-error/20 text-error'
            }
          >
            <AlertTriangle className={'w-5 h-5'} strokeWidth={1.8} />
          </div>
          <h3 className={'text-base font-semibold text-text-primary leading-snug'}>
            Delete remote branch?
          </h3>
          <p className={'text-xs text-text-secondary leading-relaxed max-w-[320px]'}>
            This runs <span className={'font-mono'}>git push --delete</span> and permanently removes{' '}
            <b className={'font-mono font-medium text-text-primary break-all'}>{refName}</b> from the
            remote. Other people lose this branch too.
          </p>
          {error && <p className={'text-xs text-error leading-relaxed break-words'}>{error}</p>}
        </div>
      </ModalBody>

      <ModalFooter className={'gap-0 p-0 border-t border-border'}>
        <Button
          onClick={handleClose}
          disabled={submitting}
          className={
            'flex-1 h-[42px] text-xs font-medium bg-text-secondary/10 text-text-secondary hover:bg-text-secondary/20 hover:text-text-primary active:bg-text-secondary/30 border-r border-border rounded-none disabled:opacity-50'
          }
        >
          Cancel
        </Button>
        <Button
          onClick={() => void handleConfirm()}
          disabled={submitting}
          className={
            'flex-1 h-[42px] text-xs font-semibold bg-error/10 text-error hover:bg-error hover:text-text-primary active:bg-error/80 transition-colors rounded-none flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed'
          }
        >
          {submitting ? (
            <Loader2 className={'w-3.5 h-3.5 animate-spin'} />
          ) : (
            <Trash2 className={'w-3.5 h-3.5'} />
          )}
          Delete
        </Button>
      </ModalFooter>
    </Modal>
  );
}

export default ConfirmDeleteRemoteBranchModal;