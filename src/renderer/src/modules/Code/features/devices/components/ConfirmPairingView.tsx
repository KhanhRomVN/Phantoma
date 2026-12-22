// ─── Imports ─────────────────────────────────────────────────────────────────
// ── UI ──
import { Smartphone } from 'lucide-react';
import { motion } from 'framer-motion';

// ─── Component ───────────────────────────────────────────────────────────────
export function ConfirmPairingView() {
  return (
    <div className={'flex flex-col items-center gap-6 py-12'}>
      <span className={'relative grid h-24 w-24 place-items-center'}>
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className={'absolute inset-0 rounded-full border border-primary/40'}
            initial={{ scale: 0.6, opacity: 0.7 }}
            animate={{ scale: 1.7, opacity: 0 }}
            transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.8, ease: 'easeOut' }}
          />
        ))}
        <span
          className={
            'relative grid h-16 w-16 place-items-center rounded-2xl bg-primary/10 text-primary shadow-[0_0_40px_-8px_rgb(var(--primary)/0.6)] ring-1 ring-primary/30'
          }
        >
          <motion.span
            animate={{ rotate: [-8, 8, -8] }}
            transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
          >
            <Smartphone className={'h-7 w-7'} />
          </motion.span>
        </span>
      </span>
      <div className={'flex flex-col items-center gap-1.5 text-center'}>
        <span className={'text-base font-semibold text-text-primary'}>Waiting for confirmation</span>
        <span className={'max-w-[320px] text-[11px] leading-4 text-text-secondary'}>
          Approve the request on your phone to finish linking this device.
        </span>
      </div>
      <div className={'flex items-center gap-1.5'}>
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className={'h-1.5 w-1.5 rounded-full bg-primary'}
            animate={{ opacity: [0.25, 1, 0.25], y: [0, -3, 0] }}
            transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.18 }}
          />
        ))}
      </div>
    </div>
  );
}
