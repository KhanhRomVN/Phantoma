/**
 * ------------------------------------------------------------------
 * PromptSettingsDropdown
 * ------------------------------------------------------------------
 * Dropdown gộp các cài đặt phụ thuộc vào prompt-length:
 *   1. Style Code   — chọn preset system prompt style
 *   2. Skill        — toggle skill instructions
 *   4. Tool Format  — chọn XML hoặc JSON cho tool calls
 *
 * Trigger button: pill hiển thị các icon liên tiếp.
 * Khi promptLengthMode === "none": chỉ hiển thị icon Tool Format (formatOnly).
 * ------------------------------------------------------------------
 */

import React, { useState } from 'react';
import { Stethoscope, Sparkles, Code2, Zap } from 'lucide-react';
import type { SystemPromptMode } from '@renderer/widgets/Zen/context/SettingsContext';
import { Dropdown, DropdownTrigger, DropdownContent } from '@renderer/components/ui/Dropdown';
import { SimpleTooltip, TooltipHeader, TooltipRow, TooltipCard } from '@renderer/components/ui/Tooltip';
import { $ as resolveColor } from '@renderer/utils/color';

// ─── Color helpers ──────────────────────────────────────────────────────
// Theme vars là bộ ba RGB (vd "54 134 255") → resolve bằng CSS lúc render,
// không đọc computed style lúc import module (khi đó theme chưa áp dụng).
const $ = (name: string, alpha?: number) => resolveColor(name, alpha);
const tint = (color: string, percent: number) =>
  `color-mix(in srgb, ${color} ${percent}%, transparent)`;

// ─── Local Definitions for STYLE_CODE_MODE_META & StyleCodeTriggerIcon ──
interface StyleCodeModeMeta {
  key: SystemPromptMode;
  label: string;
  desc: string;
  color: string;
  icon: React.ReactNode;
}

export const STYLE_CODE_MODE_META: StyleCodeModeMeta[] = [
  {
    key: 'fast',
    label: 'Fast',
    desc: 'Minimal confirmations, quick edits',
    get color() {
      return $('--warn');
    },
    icon: <Zap size={14} />,
  },
  {
    key: 'balanced',
    label: 'Balanced',
    desc: 'Moderate confirmations, standard flow',
    get color() {
      return $('--primary');
    },
    icon: <Stethoscope size={14} />,
  },
  {
    key: 'thorough',
    label: 'Thorough',
    desc: 'Extensive checks, detailed explanations',
    get color() {
      return $('--purple');
    },
    icon: <Sparkles size={14} />,
  },
];

const StyleCodeTriggerIcon: React.FC<{ mode: SystemPromptMode }> = ({ mode }) => {
  const meta = STYLE_CODE_MODE_META.find((m) => m.key === mode);
  return <span className="inline-flex items-center">{meta?.icon || <Code2 size={14} />}</span>;
};

// ─── Aliases ────────────────────────────────────────────────────────────
const SkillIcon = Sparkles;
const FormatIcon = Code2;

const getFormatColors = () => ({ json: $('--primary'), xml: $('--warn') }) as const;

const FormatText: React.FC<{ format: 'xml' | 'json' }> = ({ format }) => (
  <span
    className="text-[9px] font-bold tracking-wider leading-none uppercase"
    style={{ color: getFormatColors()[format] }}
  >
    {format}
  </span>
);


type PromptLengthMode = 'none' | 'short' | 'medium' | 'long';

const PROMPT_LENGTH_MODE_META: {
  key: PromptLengthMode;
  label: string;
  shortLabel: string;
  barHeight: number;
  color: string;
  desc: string;
  /** Nếu true, option này không gắn system prompt. */
  isNoPrompt?: boolean;
}[] = [
  {
    key: 'none',
    label: 'No Prompt',
    shortLabel: 'None',
    barHeight: 4,
    get color() {
      return $('--text-secondary');
    },
    desc: 'No system prompt — only your message is sent',
    isNoPrompt: true,
  },
  {
    key: 'short',
    label: 'Short',
    shortLabel: 'Short',
    barHeight: 12,
    get color() {
      return $('--teal');
    },
    desc: 'Ultra-compact prompt — fastest generation, minimal context',
  },
  {
    key: 'medium',
    label: 'Medium',
    shortLabel: 'Medium',
    barHeight: 20,
    get color() {
      return $('--warn');
    },
    desc: 'Balanced length — removes examples, keeps core instructions',
  },
  {
    key: 'long',
    label: 'Long',
    shortLabel: 'Long',
    barHeight: 28,
    get color() {
      return $('--purple');
    },
    desc: 'Full prompt — includes all examples and details',
  },
];

/**
 * Icon step-bar cho trigger: 3 cột tăng dần, tô màu theo mode hiện tại.
 * level 0 = tất cả mờ, 1/2/3 = fill lên tới cột tương ứng.
 */
// ─── Props ──────────────────────────────────────────────────────────────
interface PromptSettingsDropdownProps {
  promptLengthMode?: PromptLengthMode;
  promptLengthModes?: readonly string[];
  onSelectPromptLength?: (mode: PromptLengthMode) => void;

  // Style Code
  systemPromptMode: SystemPromptMode;
  onSelectSystemPromptMode?: (mode: SystemPromptMode) => void;
  systemPromptModes?: readonly string[];

  // Skill
  skillEnabled?: boolean;
  onSkillToggle?: () => void;


  // Tool Format (xml | json)
  toolFormat?: 'xml' | 'json';
  toolFormats?: ('xml' | 'json')[];
  onToolFormatToggle?: (format?: 'xml' | 'json') => void;
  formatOnly?: boolean;
}

// ─── Divider ────────────────────────────────────────────────────────────
const Divider: React.FC = () => <div className="h-px bg-border/50 my-1 mx-3" />;

// ─── Section Row (non-clickable) ────────────────────────────────────────
const SectionLabel: React.FC<{ label: string }> = ({ label }) => (
  <div className="px-3 pt-2 pb-1 text-[10px] font-bold text-text-secondary uppercase tracking-wider">
    {label}
  </div>
);

// ─── Component ─────────────────────────────────────────────────────────
const PromptSettingsDropdown: React.FC<PromptSettingsDropdownProps> = ({
  promptLengthMode,
  promptLengthModes,
  onSelectPromptLength,
  systemPromptMode,
  onSelectSystemPromptMode,
  systemPromptModes,
  skillEnabled = false,
  onSkillToggle,
  toolFormat = 'xml',
  toolFormats = ['xml', 'json'],
  onToolFormatToggle,
  formatOnly = false,
}) => {
  const [hovered, setHovered] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const SKILL_COLOR = $('--violet');
  const FORMAT_COLORS = getFormatColors();

  const styleCodeMeta =
    STYLE_CODE_MODE_META.find((m) => m.key === systemPromptMode) ??
    STYLE_CODE_MODE_META.find((m) => m.key === 'balanced')!;

  // Check nếu tất cả features đều undefined → không hiển thị gì
  const hasAnyFeature =
    onSelectPromptLength !== undefined ||
    onSelectSystemPromptMode !== undefined ||
    onSkillToggle !== undefined ||
    onToolFormatToggle !== undefined;

  if (!hasAnyFeature) {
    return null;
  }

  if (formatOnly) {
    const isJson = toolFormat === 'json';
    const activeColor = FORMAT_COLORS[toolFormat];

    return (
      <SimpleTooltip
        content={
          <div className="flex items-center gap-1.5">
            <span
              className={isJson ? '' : 'opacity-60'}
              style={isJson ? { color: activeColor } : undefined}
            >
              <FormatIcon size={11} />
            </span>
            <span
              className="font-semibold"
              style={{ color: isJson ? activeColor : $('--text-secondary') }}
            >
              Format {isJson ? 'JSON' : 'XML'}
            </span>
          </div>
        }
      >
        <button
          onClick={() => onToolFormatToggle?.()}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          className={`inline-flex items-center justify-center h-6 px-1.5 rounded-md border border-transparent transition-all cursor-pointer ${
            hovered ? 'bg-gray-500/16' : 'bg-gray-500/6'
          }`}
        >
          <FormatText format={toolFormat} />
        </button>
      </SimpleTooltip>
    );
  }

  // ── Trigger pill: chỉ hiển thị icons của features được hỗ trợ ──────
  const icons: React.ReactNode[] = [];

  if (onSelectSystemPromptMode) {
    icons.push(
      <span
        key="style-code"
        className="inline-flex items-center"
        style={{ color: styleCodeMeta.color }}
      >
        <StyleCodeTriggerIcon mode={systemPromptMode} />
      </span>,
    );
  }

  if (onSkillToggle) {
    icons.push(
      <span
        key="skill"
        className={`inline-flex items-center ${
          skillEnabled ? '' : 'text-text-secondary opacity-60'
        }`}
        style={skillEnabled ? { color: SKILL_COLOR } : undefined}
      >
        <SkillIcon size={13} />
      </span>,
    );
  }


  if (onToolFormatToggle) {
    icons.push(
      <span key="format" className="inline-flex items-center">
        <FormatText format={toolFormat} />
      </span>,
    );
  }

  const pill = (
    <button
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`inline-flex items-center h-6 px-1.5 gap-1 rounded-md border border-transparent transition-all cursor-pointer ${
        hovered ? 'bg-gray-500/16' : 'bg-gray-500/6'
      }`}
    >
      {icons.map((icon, idx) => (
        <React.Fragment key={idx}>
          {idx > 0 && <span className="w-px h-3 bg-border/40 flex-shrink-0" />}
          {icon}
        </React.Fragment>
      ))}
    </button>
  );

  const tooltipRows: React.ReactNode[] = [];

  if (onSelectSystemPromptMode) {
    tooltipRows.push(
      <TooltipHeader
        key="style-header"
        icon={<StyleCodeTriggerIcon mode={systemPromptMode} />}
        title={styleCodeMeta.label}
        color={styleCodeMeta.color}
      />,
    );
    tooltipRows.push(<div key="style-divider" className="h-px bg-border/30" />);
  }

  if (onSkillToggle) {
    tooltipRows.push(
      <TooltipRow
        key="skill-row"
        icon={<SkillIcon size={13} />}
        label="Skill"
        value={skillEnabled ? 'ON' : 'OFF'}
        color={SKILL_COLOR}
        active={skillEnabled}
      />,
    );
  }


  if (onToolFormatToggle) {
    tooltipRows.push(
      <TooltipRow
        key="format-row"
        icon={<FormatIcon size={13} />}
        label="Format"
        value={toolFormat.toUpperCase()}
        color={FORMAT_COLORS[toolFormat]}
      />,
    );
  }

  const tooltipContent = <TooltipCard>{tooltipRows}</TooltipCard>;

  return (
    <SimpleTooltip content={tooltipContent} disabled={dropdownOpen}>
      <span className="inline-flex">
        <Dropdown
          side="top"
          align="start"
          sideOffset={4}
          onOpenChange={setDropdownOpen}
          width={340}
        >
          <DropdownTrigger asChild>{pill}</DropdownTrigger>
          <DropdownContent size="lg">
            {onSelectPromptLength && (
              <>
                <SectionLabel label="Prompt Length" />
                <style>{`
              .zen-page { transition: transform .18s ease, box-shadow .18s ease; }
              .zen-page-btn:hover .zen-page, .zen-page-btn:focus-visible .zen-page { transform: translateY(-3px); }
              .zen-page-line { transform-origin: left; animation: zen-write .25s ease both; }
              @keyframes zen-write { from { transform: scaleX(0); } }
              @media (prefers-reduced-motion: reduce) { .zen-page { transition: none; } .zen-page-line { animation: none; } }
            `}</style>
            <div style={{ display: "flex", padding: "0 8px" }}>
              {PROMPT_LENGTH_MODE_META.filter((m) => !promptLengthModes || promptLengthModes.includes(m.key)).map((meta, i) => {
                const active = meta.key === promptLengthMode;
                return (
                  <button
                    key={meta.key}
                    type="button"
                    className="zen-page-btn"
                    title={meta.desc}
                    aria-pressed={active}
                    onClick={() => onSelectPromptLength(meta.key)}
                    style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: "5px", padding: "6px 0 4px", border: "none", background: "transparent", cursor: "pointer" }}
                  >
                    <span
                      className="zen-page"
                      style={{
                        width: "40px",
                        height: "48px",
                        boxSizing: "border-box",
                        display: "flex",
                        flexDirection: "column",
                        gap: "3px",
                        padding: "7px 6px",
                        borderRadius: "4px 11px 4px 4px",
                        border: `1px ${i === 0 ? "dashed" : "solid"} ${active ? meta.color : "rgba(128,128,128,0.3)"}`,
                        background: active ? `color-mix(in srgb, ${meta.color} 14%, transparent)` : "transparent",
                        boxShadow: active ? `0 4px 14px color-mix(in srgb, ${meta.color} 35%, transparent)` : "none",
                      }}
                    >
                      {[100, 70, 90, 55, 80, 40].slice(0, i * 2).map((width, line) => (
                        <span
                          key={`${line}-${active}`}
                          className={active ? "zen-page-line" : undefined}
                          style={{ width: `${width}%`, height: "2px", flexShrink: 0, borderRadius: "1px", background: active ? meta.color : "rgba(128,128,128,0.45)", animationDelay: `${line * 45}ms` }}
                        />
                      ))}
                    </span>
                    <span style={{ fontSize: "10px", fontWeight: 600, color: active ? meta.color : "var(--text-secondary)" }}>{meta.label}</span>
                  </button>
                );
              })}
            </div>
            <div style={{ fontSize: "10.5px", color: "var(--text-secondary)", textAlign: "center", padding: "0 12px 4px" }}>{PROMPT_LENGTH_MODE_META.find((m) => m.key === promptLengthMode)?.desc}</div>
            <Divider />
              </>
            )}

            <fieldset
              disabled={promptLengthMode === 'none'}
              className={`border-0 m-0 p-0 min-w-0 ${promptLengthMode === 'none' ? 'opacity-40 pointer-events-none' : ''}`}
            >
            {/* ── Section 1: Style Code ── */}
            {onSelectSystemPromptMode && (
              <>
                <SectionLabel label="Style Code" />

                {STYLE_CODE_MODE_META.filter(
                  (m) => !systemPromptModes || systemPromptModes.includes(m.key),
                ).map((meta) => {
                  const isSelected = systemPromptMode === meta.key;
                  return (
                    <button
                      key={meta.key}
                      onClick={() => onSelectSystemPromptMode(meta.key)}
                      className={`w-full px-3 py-2 flex items-center gap-2.5 text-left transition-colors cursor-pointer hover:bg-card-hover ${isSelected ? 'bg-primary/10 border-l-2 border-l-primary' : 'border-l-2 border-l-transparent'}`}
                    >
                      <span
                        className="inline-flex items-center justify-center w-7 h-7 rounded-lg flex-shrink-0"
                        style={{ backgroundColor: tint(meta.color, 15), color: meta.color }}
                      >
                        {meta.icon}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="text-[12.5px] font-semibold text-text-primary flex items-center gap-1.5">
                          {meta.label}
                          {isSelected && (
                            <span
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: meta.color }}
                            />
                          )}
                        </div>
                        <div className="text-[10.5px] text-text-secondary truncate">
                          {meta.desc}
                        </div>
                      </div>
                    </button>
                  );
                })}

                <Divider />
              </>
            )}

            </fieldset>

            {/* ── Section 3: Tool Format ── */}
            {onToolFormatToggle && (
              <>
                <SectionLabel label="Tool Format" />

                {[
                  {
                    key: 'xml' as const,
                    label: 'XML tool calls',
                    desc: 'AI uses XML tags for tool calls (default)',
                  },
                  {
                    key: 'json' as const,
                    label: 'JSON tool calls',
                    desc: 'AI uses fenced JSON objects for tool calls',
                  },
                ]
                  .filter((opt) => toolFormats.includes(opt.key))
                  .map((opt) => {
                    const isSelected = toolFormat === opt.key;
                    const color = FORMAT_COLORS[opt.key];
                    return (
                      <button
                        key={opt.key}
                        onClick={() => {
                          if (!isSelected) onToolFormatToggle?.(opt.key);
                        }}
                        className={`w-full px-3 py-2 flex items-center gap-2.5 text-left transition-colors ${
                          isSelected
                            ? 'bg-primary/10 border-l-2 border-l-primary'
                            : 'border-l-2 border-l-transparent hover:bg-card-hover'
                        }`}
                      >
                        <span
                          className="inline-flex items-center justify-center w-7 h-7 rounded-lg flex-shrink-0"
                          style={{ backgroundColor: tint(color, 15) }}
                        >
                          <FormatText format={opt.key} />
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="text-[12.5px] font-semibold text-text-primary flex items-center gap-1.5">
                            {opt.label}
                            {isSelected && (
                              <span
                                className="w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: color }}
                              />
                            )}
                          </div>
                          <div className="text-[10.5px] text-text-secondary truncate">
                            {opt.desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
              </>
            )}
          </DropdownContent>
        </Dropdown>
      </span>
    </SimpleTooltip>
  );
};

export default PromptSettingsDropdown;
