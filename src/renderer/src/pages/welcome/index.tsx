import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';

const DELAY = 300;
const DURATION = 1700;
const HOLD = 200;
const FADE = 225;

const EYES = [250, 296];
const BODY = [
  'M50 278C125 244 190 228 248 254C292 274 345 274 395 252C358 300 292 306 246 289C192 268 140 268 50 278Z',
  'M112 312C158 290 200 300 240 322C282 344 336 338 380 312C346 360 282 370 234 346C196 326 156 322 112 312Z',
];

const GHOST =
  'M60 255C95 220 105 165 135 105C155 55 205 28 255 38C315 52 340 130 340 190C340 232 362 248 380 258C300 238 190 218 60 255Z';

interface WelcomeScreenProps {
  onDone: () => void;
}

const WelcomeScreen = ({ onDone }: WelcomeScreenProps) => {
  const [percent, setPercent] = useState(0);
  const [exiting, setExiting] = useState(false);
  const [shown, setShown] = useState(false);
  const [reduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const rootRef = useRef<HTMLDivElement>(null);
  const leavingRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const leave = useCallback(() => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setExiting(true);
    timersRef.current.push(window.setTimeout(() => onDoneRef.current(), FADE));
  }, []);

  const skip = useCallback(() => {
    if (leavingRef.current) return;
    setPercent(100);
    leave();
  }, [leave]);

  useEffect(() => {
    const wait = reduced ? 0 : DELAY;
    const duration = reduced ? 500 : DURATION;
    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      setShown(true);
      if (leavingRef.current) return;
      const t = (now - start - wait) / duration;
      if (t > 0) {
        const value = t >= 1 ? 100 : t * t * (3 - 2 * t) * 100;
        setPercent(Math.floor(value));
        if (value >= 100) {
          timersRef.current.push(window.setTimeout(leave, reduced ? 200 : HOLD));
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      timersRef.current.forEach(window.clearTimeout);
      timersRef.current = [];
    };
  }, [leave, reduced]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['Escape', ' ', 'Enter'].includes(e.key)) skip();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [skip]);

  // Mắt dõi theo con trỏ
  const track = (e: PointerEvent) => {
    const el = rootRef.current;
    if (!el || reduced) return;
    el.style.setProperty('--ex', `${(e.clientX / window.innerWidth - 0.5) * 22}px`);
    el.style.setProperty('--ey', `${(e.clientY / window.innerHeight - 0.4) * 16}px`);
  };

  const ready = percent >= 100;
  // Mực "hiện hình": 0% ở y=390, 100% ở y=10
  const level = 390 - percent * 3.8;

  const enter = `transition duration-[250ms] ease-out motion-reduce:transition-none ${
    shown ? 'opacity-100 blur-0' : 'opacity-0 blur-md'
  }`;

  return (
    <div
      ref={rootRef}
      onClick={skip}
      onPointerMove={track}
      className={`fixed inset-0 z-[9999] flex cursor-pointer select-none flex-col items-center justify-center overflow-hidden bg-[rgb(var(--background))] text-[rgb(var(--text-primary))] transition-opacity duration-[225ms] ${
        exiting ? 'pointer-events-none opacity-0' : ''
      }`}
    >
      {/* Texture: lưới chấm + hạt nhiễu */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgb(var(--text-primary)/0.18)_1px,transparent_1px)] bg-[size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_80%)]" />
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.12] mix-blend-overlay"
      >
        <filter id="pw-noise">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.8"
            numOctaves="3"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#pw-noise)" />
      </svg>

      {/* Quầng sáng lớn dần theo tiến độ */}
      <div
        className="absolute size-[90vmin] rounded-full bg-[radial-gradient(circle,rgb(var(--primary)/0.22),transparent_65%)]"
        style={{ opacity: 0.2 + percent / 125, transform: `scale(${0.6 + percent / 200})` }}
      />

      <div
        role="progressbar"
        aria-label="Starting Phantoma"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className={`relative transition duration-[225ms] ease-in ${exiting && !reduced ? '-translate-y-10 scale-150 blur-md' : ''}`}
      >
        <svg
          viewBox="0 0 420 390"
          aria-hidden="true"
          className={`w-[min(18rem,65vw,36vh)] overflow-visible ${enter}`}
        >
          <defs>
            <linearGradient id="pw-g" x1="0" x2="1">
              <stop offset="0" stopColor="rgb(var(--primary))" />
              <stop offset="1" stopColor="rgb(var(--info, var(--primary)))" />
            </linearGradient>
            <clipPath id="pw-fill">
              <path
                transform={`translate(0 ${level})`}
                d="M-420 0q52.5-18 105 0t105 0t105 0t105 0t105 0t105 0t105 0t105 0t105 0t105 0t105 0t105 0V420H-420Z"
              >
                {!reduced && (
                  <animateTransform
                    attributeName="transform"
                    type="translate"
                    from="0 0"
                    to="210 0"
                    dur="1.8s"
                    repeatCount="indefinite"
                    additive="sum"
                  />
                )}
              </path>
            </clipPath>
          </defs>

          <g>
            {!reduced && (
              <animateTransform
                attributeName="transform"
                type="translate"
                values="0 0;0 -10;0 0"
                dur="4s"
                repeatCount="indefinite"
              />
            )}

            {/* Nét viền: phần chưa hiện hình */}
            <g fill="none" stroke="rgb(var(--primary) / 0.35)" strokeWidth="1.5">
              {[GHOST, ...BODY].map((d) => (
                <path key={d} d={d} />
              ))}
            </g>

            {/* Phần đã hiện hình */}
            <g clipPath="url(#pw-fill)">
              <path d={GHOST} fill="rgb(var(--text-primary))" />
              <path d={BODY[0]} fill="url(#pw-g)" />
              <path d={BODY[1]} fill="url(#pw-g)" />
            </g>

            {/* Mắt: sáng lên khi sẵn sàng */}
            <g
              className={`transition duration-300 ${ready ? 'fill-[rgb(var(--primary))] drop-shadow-[0_0_10px_rgb(var(--primary))]' : 'fill-[rgb(var(--background))]'}`}
              style={{ transform: 'translate(var(--ex, 0px), var(--ey, 0px))' }}
            >
              {EYES.map((cx) => (
                <ellipse key={cx} cx={cx} cy="128" rx="13" ry="19" />
              ))}
            </g>
          </g>
        </svg>
      </div>

      <h1
        className={`relative mt-6 pl-[0.4em] text-2xl font-light uppercase transition-all duration-[450ms] ease-out motion-reduce:transition-none sm:text-3xl ${
          shown ? 'tracking-[0.4em] opacity-100' : 'tracking-[0.9em] opacity-0'
        }`}
      >
        Phantoma
      </h1>
      <p
        className={`relative mt-5 max-w-xl text-balance px-6 text-center text-xl font-medium leading-relaxed delay-[125ms] sm:text-2xl ${enter}`}
      >
        See every surface, trace every weakness, and turn hours of work into minutes.
      </p>
      <span
        className={`absolute bottom-6 text-xs text-[rgb(var(--text-secondary))] delay-[250ms] ${enter}`}
      >
        Click or press Esc to skip
      </span>
    </div>
  );
};

export default WelcomeScreen;
