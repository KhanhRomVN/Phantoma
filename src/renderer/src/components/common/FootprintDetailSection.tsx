import { useMemo } from 'react';
import { cn } from '@renderer/utils/cn';
import type { FootprintPreset } from '@renderer/services/fingerprint-generator.service';
import type { ProxyItem } from '@renderer/modules/Proxy/shared';
import { buildFullReport } from '@renderer/services/fingerprint-generator.service';
import { DetailCard, KV, Metric } from './DetailBits';
import type { Tone } from '@renderer/modules/Proxy/shared';
import {
  Fingerprint,
  Sparkles,
  Battery,
  Cpu,
  Database,
  Eye,
  Globe,
  Languages,
  Layers,
  Maximize2,
  Monitor,
  Palette,
  Puzzle,
  Wifi,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

const SECTION_ICON: Record<string, LucideIcon> = {
  ua: Fingerprint,
  hardware: Cpu,
  screen: Monitor,
  window: Maximize2,
  locale: Languages,
  meta: Globe,
  canvas: Layers,
  prefs: Eye,
  color: Palette,
  storage: Database,
  battery: Battery,
  plugins: Puzzle,
  network: Wifi,
};

const MONO_LABELS = new Set([
  'User agent',
  'App version',
  'OS CPU',
  'Canvas seed',
  'WebGL renderer',
  'WebGL version',
  'WebGL shading lang',
  'Latitude',
  'Longitude',
]);

const TONE_DOT: Record<Tone, string> = {
  success: 'bg-success',
  error: 'bg-error',
  warn: 'bg-warn',
  info: 'bg-info',
  primary: 'bg-primary',
  muted: 'bg-text-secondary',
};

const TONE_PILL: Record<Tone, string> = {
  success: 'bg-success/10 text-success',
  error: 'bg-error/10 text-error',
  warn: 'bg-warn/10 text-warn',
  info: 'bg-info/10 text-info',
  primary: 'bg-primary/10 text-primary',
  muted: 'bg-text-secondary/10 text-text-secondary',
};

export function FootprintDetailSection({
  preset,
  proxy,
}: {
  preset: FootprintPreset;
  proxy: ProxyItem | null;
}) {
  const sections = useMemo(() => buildFullReport(preset).sections, [preset]);
  const match = proxy !== null && proxy.countryCode === preset.cc;
  const total = sections.reduce((n, s) => n + s.fields.length, 0);

  return (
    <div className="flex flex-col gap-3">
      <div className="relative overflow-hidden rounded-xl bg-card-background p-4">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              'radial-gradient(90% 120% at 0% 0%, hsl(265 80% 60% / 0.18), transparent 70%)',
          }}
        />
        <div className="relative flex items-center gap-3">
          <span
            className={cn(
              'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl',
              'bg-primary/10 text-primary',
            )}
          >
            <Fingerprint className="h-6 w-6" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="truncate text-sm font-semibold text-text-primary">{preset.name}</span>
            <span className="truncate text-[11px] text-text-secondary">
              {preset.screen} · {preset.gpu}
            </span>
          </div>
        </div>
        <div className="relative mt-3 flex flex-wrap items-center gap-1.5">
          <span
            className={cn(
              'rounded-md px-1.5 py-0.5 text-[10px] font-medium',
              TONE_PILL[preset.tone],
            )}
          >
            {preset.tag}
          </span>
          <span className="rounded-md bg-text-secondary/10 px-1.5 py-0.5 text-[10px] font-medium text-text-secondary">
            {preset.os}
          </span>
          <span className="rounded-md bg-text-secondary/10 px-1.5 py-0.5 text-[10px] font-medium text-text-secondary">
            {preset.browser}
          </span>
          {match && (
            <span
              className={cn(
                'flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium',
                'bg-success/10 text-success',
              )}
            >
              <Sparkles className="h-3 w-3" />
              Matches proxy region
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Metric label="Cores" value={String(preset.cores)} tone="success" />
        <Metric label="Memory" value={String(preset.memory)} unit="GB" tone="info" />
        <Metric label="Users" value={String(preset.usage)} unit="%" tone={preset.tone} />
      </div>

      <div className="flex flex-col gap-1.5 rounded-xl bg-card-background px-3 py-2.5">
        <div className="flex items-center justify-between text-[10px] uppercase tracking-wide text-text-secondary">
          <span>Popularity</span>
          <span className="tabular-nums">{total} fields</span>
        </div>
        <span className="h-1.5 overflow-hidden rounded-full bg-text-secondary/15">
          <span
            className={cn('block h-full rounded-full', TONE_DOT[preset.tone])}
            style={{ width: `${Math.min(100, preset.usage * 2.4)}%` }}
          />
        </span>
      </div>

      {sections.map((s, i) => (
        <DetailCard
          key={s.id}
          title={`${String(i + 1).padStart(2, '0')}. ${s.title}`}
          icon={SECTION_ICON[s.id] ?? Fingerprint}
          tone={s.tone}
          aside={
            <span className="text-[10px] tabular-nums text-text-secondary">{s.fields.length}</span>
          }
        >
          {s.fields.map(({ label, value }) => (
            <KV
              key={label}
              label={label}
              value={value}
              mono={MONO_LABELS.has(label)}
              copy={MONO_LABELS.has(label)}
            />
          ))}
        </DetailCard>
      ))}
    </div>
  );
}

export default FootprintDetailSection;
