// ─── Imports ─────────────────────────────────────────────────────────────────
// ── UI ──
import { QRCodeSVG } from 'qrcode.react';
import { Modal, ModalHeader, ModalBody } from '@renderer/components/ui/Modal';

// ─── Constants ───────────────────────────────────────────────────────────────
// ASSUMED: ZeroTier network join link
const joinUrl = (networkId: string) => `https://my.zerotier.com/network/${networkId}`;

// ─── Interfaces ──────────────────────────────────────────────────────────────
interface QrModalProps {
  isOpen: boolean;
  onClose: () => void;
  networkId: string;
  name: string;
}

// ─── Component ───────────────────────────────────────────────────────────────
export function QrModal({ isOpen, onClose, networkId, name }: QrModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} className={'max-w-[340px]'}>
      <ModalHeader title={name} description={'Scan to join this ZeroTier network'} onClose={onClose} />
      <ModalBody className={'flex flex-col items-center gap-3 px-5 py-5'}>
        <div className={'rounded-xl bg-white p-3'}>
          <QRCodeSVG value={joinUrl(networkId)} size={200} level={'M'} />
        </div>
        <span className={'font-mono text-[11px] text-text-secondary'}>{networkId}</span>
      </ModalBody>
    </Modal>
  );
}