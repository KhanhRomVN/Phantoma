// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──
import { ipcService } from '@renderer/services/ipc.service';
import { useCallback, useEffect, useRef, useState } from 'react';

// ── UI ──
import { Check, Copy, Loader2, ScanLine, ShieldCheck, Wifi } from 'lucide-react';
import { motion } from 'framer-motion';
import { ConfirmPairingView } from './ConfirmPairingView';
import { ServiceStatusList } from './ServiceStatusList';
import { QRCodeSVG } from 'qrcode.react';
import { Modal, ModalHeader, ModalBody } from '@renderer/components/ui/Modal';

// ── Utils ──
import { cn } from '@renderer/utils/cn';

// ─── Types ───────────────────────────────────────────────────────────────────
export interface PairedMobile {
  deviceId?: string;
  name: string;
  platform: string;
  model: string;
  ip: string;
}

interface PairingSession {
  token: string;
  pin: string;
  port: number;
  addresses: string[];
  expiresAt: number;
}

interface PairDeviceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPaired: (device: PairedMobile) => void;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
const pairUrl = (address: string, session: PairingSession): string =>
  `http://${address}:${session.port}/pair?pin=${session.pin}`;

const STEPS = [
  { icon: Wifi, title: 'Same network', text: 'Put your phone on the same Wi-Fi as this machine' },
  { icon: ScanLine, title: 'Scan', text: 'Point the camera at the QR code, or open the link' },
  { icon: ShieldCheck, title: 'Approve', text: 'Accept on your phone and the device is added' },
];

// ─── Component ───────────────────────────────────────────────────────────────
export function PairDeviceModal({ isOpen, onClose, onPaired }: PairDeviceModalProps) {
  const [session, setSession] = useState<PairingSession | null>(null);
  const [address, setAddress] = useState('');
  const [copied, setCopied] = useState(false);

  const [pending, setPending] = useState<{
    device: PairedMobile;
    host: { name: string; ip: string; os: string };
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const callbacks = useRef({ onPaired, onClose });
  callbacks.current = { onPaired, onClose };

  const start = useCallback(async () => {
    setError(null);
    setSession(null);
    setPending(null);
    try {
      const next = (await ipcService.invoke('devices:pair-start')) as PairingSession;
      setSession(next);
      setAddress(next.addresses[0] ?? '');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    void start();
    // Bạn có thể xóa dòng này nếu chắc chắn không còn cần nữa
    console.log('[PairDebug] modal listening devices:paired');
    const off = ipcService.on('devices:paired', (_event: unknown, device: PairedMobile) => {
      // Bạn có thể xóa dòng này nếu chắc chắn không còn cần nữa
      console.log('[PairDebug] modal received devices:paired', device.ip);
      callbacks.current.onPaired(device);
      callbacks.current.onClose();
    });
    const offPending = ipcService.on(
      'devices:pair-pending',
      (_event: unknown, payload: NonNullable<typeof pending>) => {
        setPending(payload);
      },
    );
    const offRejected = ipcService.on('devices:pair-rejected', () => {
      void start();
    });
    return () => {
      off();
      offPending();
      offRejected();
      void ipcService.invoke('devices:pair-stop');
    };
  }, [isOpen, start]);

  useEffect(() => {
    if (!session || pending) return;
    // ASSUMED: the server token expires at expiresAt → regenerate silently, no countdown shown
    const timer = setTimeout(() => void start(), Math.max(0, session.expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [session, start]);

  const url = session && address ? pairUrl(address, session) : '';

  const copy = async () => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      className={pending ? 'max-w-[420px]' : 'max-w-[680px]'}
    >
      {!pending && (
        <ModalHeader
          title={'Pair device'}
          description={'Connect your phone to this machine over the local network'}
          onClose={onClose}
        />
      )}
      <ModalBody className={'relative overflow-hidden p-5'}>

        {error && (
          <div
            className={
              'relative rounded-lg border border-red-400/20 bg-red-400/10 px-3 py-2 text-xs text-red-400'
            }
          >
            {error}
          </div>
        )}

        {!session && !error && (
          <div className={'relative grid place-items-center py-16'}>
            <div
              className={'grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary'}
            >
              <Loader2 className={'h-6 w-6 animate-spin'} />
            </div>
          </div>
        )}

        {session && session.addresses.length === 0 && (
          <div className={'relative py-12 text-center text-xs text-text-secondary'}>
            No LAN address found on this machine
          </div>
        )}

        {pending && <ConfirmPairingView />}

        {session && url && !pending && (
          <div className={'relative flex items-stretch gap-6'}>
            <div className={'flex shrink-0 items-center justify-center'}>
              <div className={'relative p-3'}>
                <span
                  className={
                    'absolute left-0 top-0 h-5 w-5 rounded-tl-lg border-l-2 border-t-2 border-primary'
                  }
                />
                <span
                  className={
                    'absolute right-0 top-0 h-5 w-5 rounded-tr-lg border-r-2 border-t-2 border-primary'
                  }
                />
                <span
                  className={
                    'absolute bottom-0 left-0 h-5 w-5 rounded-bl-lg border-b-2 border-l-2 border-primary'
                  }
                />
                <span
                  className={
                    'absolute bottom-0 right-0 h-5 w-5 rounded-br-lg border-b-2 border-r-2 border-primary'
                  }
                />
                <div
                  className={
                    'rounded-xl bg-white p-3 shadow-[0_0_40px_-8px_rgb(var(--primary)/0.6)]'
                  }
                >
                  <div className={'relative overflow-hidden'}>
                    <QRCodeSVG value={url} size={200} level={'M'} />
                    <motion.div
                      className={
                        'pointer-events-none absolute inset-x-0 h-8 bg-gradient-to-b from-transparent via-primary/30 to-transparent'
                      }
                      initial={{ top: '-15%' }}
                      animate={{ top: ['-15%', '100%'] }}
                      transition={{ duration: 2.4, repeat: Infinity, ease: 'linear' }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className={'flex min-w-0 flex-1 flex-col justify-between gap-4'}>
              <div className={'flex flex-col gap-3'}>
                <ol className={'relative flex flex-col gap-3'}>
                  <span className={'absolute bottom-3 left-[13px] top-3 w-px bg-border'} />
                  {STEPS.map(({ icon: Icon, title, text }) => (
                    <li key={title} className={'relative flex items-start gap-3'}>
                      <span
                        className={
                          'relative grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-border bg-card-background text-primary'
                        }
                      >
                        <Icon className={'h-3.5 w-3.5'} />
                      </span>
                      <span className={'flex flex-col'}>
                        <span className={'text-xs font-semibold text-text-primary'}>{title}</span>
                        <span className={'text-[11px] leading-4 text-text-secondary'}>{text}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              </div>

              <div
                className={
                  'flex flex-1 flex-col items-center justify-center gap-3 rounded-xl p-4 outline-1 outline-dashed outline-primary/30'
                }
              >
                <div className={'flex items-center justify-center gap-1.5'}>
                  {session.pin.split('').flatMap((digit, i) => {
                    const box = (
                      <motion.span
                        key={`${session.token}-${i}`}
                        initial={{ opacity: 0, y: 16, scale: 0.8 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{
                          delay: i * 0.07,
                          type: 'spring',
                          stiffness: 320,
                          damping: 20,
                        }}
                        className={
                          'relative grid h-12 w-10 place-items-center overflow-hidden rounded-xl border border-primary/30 bg-gradient-to-b from-primary/20 to-primary/5 font-mono text-2xl font-bold tabular-nums text-text-primary shadow-[inset_0_1px_0_rgb(255_255_255/0.1),0_8px_18px_-8px_rgb(var(--primary)/0.6)]'
                        }
                      >
                        <motion.span
                          className={
                            'pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/15 to-transparent'
                          }
                          initial={{ left: '-60%' }}
                          animate={{ left: ['-60%', '120%'] }}
                          transition={{
                            duration: 1.6,
                            repeat: Infinity,
                            repeatDelay: 2.4,
                            delay: i * 0.12,
                            ease: 'easeInOut',
                          }}
                        />
                        <span className={'relative'}>{digit}</span>
                        <motion.span
                          className={'absolute inset-x-2 bottom-1 h-0.5 rounded-full bg-primary'}
                          animate={{ opacity: [0.25, 1, 0.25] }}
                          transition={{ duration: 2, repeat: Infinity, delay: i * 0.15 }}
                        />
                      </motion.span>
                    );
                    return i === 3
                      ? [
                          <span
                            key={`${session.token}-sep`}
                            className={'mx-0.5 h-0.5 w-2 rounded-full bg-primary/40'}
                          />,
                          box,
                        ]
                      : [box];
                  })}
                </div>
                <button
                  onClick={() => void copy()}
                  title={'Copy URL'}
                  className={cn(
                    'group flex max-w-full items-center gap-1.5 text-[11px] transition-colors',
                    copied ? 'text-emerald-400' : 'text-text-secondary hover:text-primary',
                  )}
                >
                  <span className={'min-w-0 truncate font-mono'}>{url}</span>
                  {copied ? (
                    <Check className={'h-3 w-3 shrink-0'} />
                  ) : (
                    <Copy className={'h-3 w-3 shrink-0 opacity-60 group-hover:opacity-100'} />
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {isOpen && !pending && <ServiceStatusList />}
      </ModalBody>
    </Modal>
  );
}
