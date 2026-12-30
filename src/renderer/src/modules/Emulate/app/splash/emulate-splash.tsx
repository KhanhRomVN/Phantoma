import { useEffect, useRef, useState } from 'react';
import { LOGO } from '../../assets/logo';

const MIN_VISIBLE = 1600;
const HOLD = 350;
const FADE = 600;

// Giữ tiến độ khi chuyển từ Suspense fallback sang splash trong module, tránh nhảy về 0%.
const progress = { percent: 0, start: 0 };

export function EmulateSplash({ loaded, onDone }: { loaded: boolean; onDone: () => void }) {
  const [percent, setPercent] = useState(progress.percent);
  const [exiting, setExiting] = useState(false);
  const [reduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const startRef = useRef(progress.start || performance.now());
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    progress.percent = percent;
    progress.start = startRef.current;
  }, [percent]);

  useEffect(() => {
    if (loaded) return;
    const timer = window.setInterval(
      () => setPercent((p) => Math.min(90, p + Math.max(1, Math.round((90 - p) / 12)))),
      80,
    );
    return () => window.clearInterval(timer);
  }, [loaded]);

  useEffect(() => {
    if (!loaded) return;
    const wait = Math.max(0, MIN_VISIBLE - (performance.now() - startRef.current));
    const timers = [
      window.setTimeout(() => setPercent(100), wait),
      window.setTimeout(() => setExiting(true), wait + HOLD),
      window.setTimeout(() => onDoneRef.current(), wait + HOLD + FADE),
    ];
    return () => timers.forEach(window.clearTimeout);
  }, [loaded]);

  const level = 132 - percent * 1.4;

  return (
    <div
      className={`absolute inset-0 z-[10000] flex select-none flex-col items-center justify-center overflow-hidden bg-[rgb(var(--background))] text-[rgb(var(--text-primary))] transition-opacity duration-[600ms] ${exiting ? 'pointer-events-none opacity-0' : ''}`}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgb(var(--text-primary)/0.18)_1px,transparent_1px)] bg-[size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_80%)]" />
      <div
        className="absolute size-[70vmin] rounded-full bg-[radial-gradient(circle,rgb(var(--primary)/0.22),transparent_65%)]"
        style={{ opacity: 0.2 + percent / 125, transform: `scale(${0.6 + percent / 200})` }}
      />
      <svg
        viewBox="0 0 160 122"
        role="progressbar"
        aria-label="Loading Emulate targets"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className={`relative w-40 overflow-visible transition duration-[600ms] ${exiting && !reduced ? 'scale-125 blur-md' : ''}`}
      >
        <defs>
          <clipPath id="emulate-fill">
            <path
              transform={`translate(0 ${level})`}
              d="M-160 0q20-8 40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0V200H-160Z"
            >
              {!reduced && (
                <animateTransform
                  attributeName="transform"
                  type="translate"
                  from="0 0"
                  to="80 0"
                  dur="1.2s"
                  repeatCount="indefinite"
                  additive="sum"
                />
              )}
            </path>
          </clipPath>
        </defs>
        <image href={LOGO} width="160" height="122" className="opacity-20 grayscale" />
        <image href={LOGO} width="160" height="122" clipPath="url(#emulate-fill)" />
      </svg>
      <h1 className="relative mt-6 pl-[0.4em] text-2xl font-light uppercase tracking-[0.4em]">
        Emulate
      </h1>
      <p className="relative mt-3 text-sm text-[rgb(var(--text-secondary))]">
        Loading your targets… {percent}%
      </p>
    </div>
  );
}