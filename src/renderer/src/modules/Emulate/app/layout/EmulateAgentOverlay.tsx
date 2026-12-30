import { Globe, Monitor, Smartphone, Terminal } from 'lucide-react';
import { useAgentFeature } from '@renderer/widgets/Zen/context/FeatureContext';

const D = 8;
const C = 180;

// angle: độ theo chiều kim đồng hồ tính từ đỉnh
const BLIPS = [
  { Icon: Globe, label: 'WEB', angle: 45, r: 112, color: '#38bdf8' },
  { Icon: Monitor, label: 'PC', angle: 135, r: 78, color: '#a78bfa' },
  { Icon: Smartphone, label: 'MOBILE', angle: 225, r: 118, color: '#34d399' },
  { Icon: Terminal, label: 'CLI', angle: 315, r: 86, color: '#fbbf24' },
];

const point = (angle: number, r: number) => {
  const rad = (angle * Math.PI) / 180;
  return { x: C + r * Math.sin(rad), y: C - r * Math.cos(rad) };
};

// Hình quạt ghép từ nhiều lát mỏng, đậm dần về phía mép quét (0 độ)
const TRAIL = Array.from({ length: 30 }, (_, i) => {
  const a = point(-(i + 1) * 3, 140);
  const b = point(-i * 3, 140);
  return { d: `M${C} ${C}L${a.x} ${a.y}A140 140 0 0 1 ${b.x} ${b.y}Z`, o: 0.5 * (1 - i / 30) ** 2 };
});

const CSS = `
.rdr-rot { transform-origin: ${C}px ${C}px; animation: rdr-spin ${D}s linear infinite; }
.rdr-slow { transform-origin: ${C}px ${C}px; animation: rdr-spin 60s linear infinite; }
.rdr-back { transform-origin: ${C}px ${C}px; animation: rdr-spin 40s linear infinite reverse; }
.rdr-blip { animation: rdr-blip ${D}s ease-out infinite both; }
.rdr-ping { transform-box: fill-box; transform-origin: center; animation: rdr-ping ${D}s ease-out infinite both; }
.rdr-lock { animation: rdr-lock ${D}s linear infinite both; }
.rdr-core { transform-origin: ${C}px ${C}px; animation: rdr-core 2s ease-out infinite; }
@keyframes rdr-spin { to { transform: rotate(360deg); } }
@keyframes rdr-blip { 0% { opacity: 1; } 25% { opacity: .85; } 70%, 97% { opacity: .18; } 100% { opacity: 1; } }
@keyframes rdr-ping { 0% { transform: scale(1); opacity: 1; } 25%, 100% { transform: scale(2.6); opacity: 0; } }
@keyframes rdr-lock { 0%, 24% { opacity: 1; } 25%, 100% { opacity: 0; } }
@keyframes rdr-core { from { transform: scale(1); opacity: .8; } to { transform: scale(4); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .rdr * { animation: none !important; } .rdr-ping, .rdr-lock, .rdr-core { display: none; } }
`;

export function EmulateAgentOverlay() {
  const { activeTargetId } = useAgentFeature().emulateState;
  if (activeTargetId) return null;

  return (
    <div className="rdr absolute inset-0 z-50 flex overflow-auto bg-background p-6">
      <style>{CSS}</style>
      <div className="m-auto flex w-full flex-col items-center text-center">
        <svg viewBox="0 0 360 360" className="mb-4 w-full overflow-visible text-primary" style={{ maxWidth: 240 }} aria-hidden="true">
          <defs>
            <radialGradient id="rdr-glow">
              <stop offset="0" stopColor="currentColor" stopOpacity=".22" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx={C} cy={C} r="178" fill="url(#rdr-glow)" />

          <g fill="none" stroke="currentColor">
            <circle className="rdr-slow" cx={C} cy={C} r="160" strokeWidth="7" strokeDasharray="1 7.38" strokeOpacity=".5" />
            <circle className="rdr-back" cx={C} cy={C} r="172" strokeWidth="1.5" strokeDasharray="90 180.2" strokeOpacity=".7" />
            {[140, 105, 70, 35].map((r) => (
              <circle key={r} cx={C} cy={C} r={r} strokeOpacity={r === 140 ? 0.6 : 0.2} />
            ))}
            <path d={`M${C} 40V320M40 ${C}H320M81 81l198 198M279 81L81 279`} strokeOpacity=".12" />
          </g>

          <g className="rdr-rot">
            {TRAIL.map((slice) => (
              <path key={slice.d} d={slice.d} fill="currentColor" fillOpacity={slice.o} />
            ))}
            <path d={`M${C} ${C}V40`} stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx={C} cy="40" r="4" fill="currentColor" />
          </g>

          <circle className="rdr-core" cx={C} cy={C} r="7" fill="none" stroke="currentColor" />
          <circle cx={C} cy={C} r="7" fill="currentColor" />

          {BLIPS.map(({ Icon, label, angle, r, color }) => {
            const { x, y } = point(angle, r);
            const delay = { animationDelay: `${(angle / 360 - 1) * D}s` };
            return (
              <g key={label} style={{ color }}>
                <g className="rdr-lock" style={delay} stroke="currentColor" fill="none">
                  <path d={`M${C} ${C}L${x} ${y}`} strokeDasharray="3 5" />
                  <path strokeWidth="2" d={`M${x - 26} ${y - 16}v-10h10M${x + 16} ${y - 26}h10v10M${x + 26} ${y + 16}v10h-10M${x - 16} ${y + 26}h-10v-10`} />
                </g>
                <circle className="rdr-ping" style={delay} cx={x} cy={y} r="18" fill="none" stroke="currentColor" />
                <g className="rdr-blip" style={delay}>
                  <circle cx={x} cy={y} r="18" className="fill-background" />
                  <circle cx={x} cy={y} r="18" fill="currentColor" fillOpacity=".2" stroke="currentColor" strokeWidth="1.5" />
                  <Icon x={x - 9} y={y - 9} size={18} strokeWidth={1.75} />
                </g>
              </g>
            );
          })}
        </svg>

        <div className="relative mb-3 h-5 w-full font-mono text-[11px] font-semibold tracking-widest">
          {BLIPS.map(({ label, angle, color }) => (
            <span
              key={label}
              className="rdr-lock absolute inset-x-0"
              style={{ color, animationDelay: `${(angle / 360 - 1) * D}s` }}
            >
              ◉ SIGNAL DETECTED · {label}
            </span>
          ))}
        </div>
        <h1 className="mb-1.5 text-base font-semibold tracking-tight text-text-primary">
          No target for the Agent
        </h1>
        <p className="m-0 text-[12.5px] leading-relaxed text-text-secondary">
          Lock on a target from the list to unlock the Agent.
        </p>
      </div>
    </div>
  );
}