import { useState } from 'react';
import { Lock, Network, ShieldCheck } from 'lucide-react';
import { Modal } from '@renderer/components/ui/Modal';
import { ModalBody } from '@renderer/components/ui/Modal/ModalBody';
import { ModalFooter } from '@renderer/components/ui/Modal/ModalFooter';
import { Checkbox } from '@renderer/components/ui/Checkbox';

interface SudoPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (password: string, remember: boolean) => Promise<void> | void;
  reason?: string;
  error?: string;
}

export function SudoPasswordModal({ isOpen, onClose, onSubmit, reason, error }: SudoPasswordModalProps) {
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    if (!password || busy) return;
    setBusy(true);
    try {
      await onSubmit(password, remember);
      setPassword('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-[400px]">
      <ModalBody className="pt-7 pb-5 px-5">
        <div className="flex flex-col items-center text-center gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-400/15 text-amber-400">
            <Lock className="w-5 h-5" strokeWidth={1.8} />
          </div>
          <h3 className="text-base font-semibold text-text-primary leading-snug">Unlock your networks</h3>
          <p className="text-xs text-text-secondary leading-relaxed max-w-[300px]">
            {reason ?? 'This action needs administrator rights. Enter your OS password to continue.'}
          </p>
          <div className="flex w-full flex-col gap-1.5 text-left">
            <div className="flex items-center gap-2 rounded-lg bg-card-background px-3 py-2 text-[11px] text-text-secondary">
              <Network className="h-3.5 w-3.5 shrink-0 text-primary" />
              Read the ZeroTier networks this laptop has joined
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-card-background px-3 py-2 text-[11px] text-text-secondary">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              Read-only, nothing is changed on your system
            </div>
          </div>
          <input
            type="password"
            autoFocus
            value={password}
            disabled={busy}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void handleSubmit()}
            placeholder="Enter your sudo password..."
            className="h-9 w-full rounded-lg border-0 bg-input-background px-3 text-xs text-text-primary outline-none ring-0 focus:outline-none focus:ring-0 placeholder:text-text-secondary/60"
          />
          <div className="flex items-center gap-2 self-start text-[11px] text-text-secondary">
            <Checkbox size="sm" checked={remember} onChange={setRemember} />
            <span className="cursor-pointer select-none" onClick={() => setRemember((v) => !v)}>
              Remember (encrypted by the OS)
            </span>
          </div>
          {error && <p className="text-xs text-error leading-relaxed">{error}</p>}
        </div>
      </ModalBody>

      <ModalFooter className="gap-0 p-0 border-t border-border">
        <button
          onClick={onClose}
          disabled={busy}
          className="flex-1 h-[42px] text-xs font-medium text-text-secondary hover:bg-white/[0.03] hover:text-text-primary transition-colors border-r border-border disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          onClick={() => void handleSubmit()}
          disabled={busy || !password}
          className="flex-1 h-[42px] text-xs font-semibold text-primary hover:bg-primary/[0.06] transition-colors disabled:opacity-50"
        >
          Continue
        </button>
      </ModalFooter>
    </Modal>
  );
}

export default SudoPasswordModal;