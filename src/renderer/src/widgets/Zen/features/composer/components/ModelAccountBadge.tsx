import React from 'react';
import { $ } from '@renderer/utils/color';
import { getFaviconUrl } from '@renderer/utils/favicon';

interface ModelAccountBadgeProps {
  displayModel: any;
  displayAccount: any;
  providers: any[];
  onToggle: () => void;
  onClear: () => void;
}

export const ModelAccountBadge: React.FC<ModelAccountBadgeProps> = ({
  displayModel,
  displayAccount,
  providers,
  onToggle,
  onClear,
}) => (
              <div
                onClick={() => {
                  onToggle();
                }}
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  flexWrap: 'wrap',
                  borderBottom: `1px dashed ${$('--border')}`,
                  backgroundColor: $('--input-background'),
                  color: $('--text-primary'),
                  padding: '8px 12px',
                  fontSize: '11px',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = $('--card-background-hover');
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = $('--input-background');
                }}
                title="Click to select Model and Account"
              >
                {displayModel ? (
                  <>
                    {(() => {
                      const prov = providers.find(
                        (p: any) => p.provider_id === displayModel.providerId,
                      );
                      if (!prov?.website) {
                        return (
                          <span
                            className="codicon codicon-server-process"
                            style={{ fontSize: '12px' }}
                          />
                        );
                      }

                      const faviconUrl = getFaviconUrl(prov.website);
                      return (
                        <img
                          key={faviconUrl}
                          src={faviconUrl}
                          alt=""
                          style={{
                            width: '12px',
                            height: '12px',
                            borderRadius: '2px',
                            objectFit: 'contain',
                          }}
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display = 'none';
                          }}
                        />
                      );
                    })()}
                    {displayModel.providerId}/
                    {(() => {
                      // Tách effort suffix khỏi model id để hiển thị riêng
                      const EFFORT_LEVELS_TRIGGER = [
                        'low',
                        'medium',
                        'high',
                        'xhigh',
                        'max',
                      ] as const;
                      type EffortLvl = (typeof EFFORT_LEVELS_TRIGGER)[number];
                      const EFFORT_COLOR_TRIGGER: Record<EffortLvl, string> = {
                        low: $('--text-secondary'),
                        medium: $('--blue'),
                        high: $('--green'),
                        xhigh: $('--yellow'),
                        max: $('--red'),
                      };
                      const EFFORT_LABEL_TRIGGER: Record<EffortLvl, string> = {
                        low: 'Low',
                        medium: 'Medium',
                        high: 'High',
                        xhigh: 'Extra',
                        max: 'Max',
                      };
                      let baseId = displayModel.id;
                      let effort: EffortLvl | null = null;
                      for (const lvl of EFFORT_LEVELS_TRIGGER) {
                        if (displayModel.id.endsWith(`-${lvl}`)) {
                          baseId = displayModel.id.slice(0, -(lvl.length + 1));
                          effort = lvl;
                          break;
                        }
                      }
                      if (!effort) return <>{baseId}</>;
                      const effortColor = EFFORT_COLOR_TRIGGER[effort];
                      return (
                        <>
                          {baseId}{' '}
                          <span
                            style={{
                              fontSize: '10px',
                              fontWeight: 700,
                              padding: '1px 5px',
                              borderRadius: '3px',
                              backgroundColor: `color-mix(in srgb, ${effortColor} 15%, transparent)`,
                              color: effortColor,
                              letterSpacing: '0.02em',
                              verticalAlign: 'middle',
                            }}
                          >
                            {EFFORT_LABEL_TRIGGER[effort]}
                          </span>
                        </>
                      );
                    })()}
                    {displayAccount?.email && (
                      <span
                        style={{
                          opacity: 0.8,
                          fontStyle: 'italic',
                          marginLeft: '2px',
                        }}
                      >
                        {displayAccount.email}
                      </span>
                    )}
                    {/* period_requests + period_tokens: hiển thị độc lập, không phụ thuộc usage */}
                    {displayAccount?.period_requests != null && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '2px',
                          opacity: 0.75,
                          marginLeft: '4px',
                          color: $('--text-secondary'),
                        }}
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="9"
                          height="9"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke={$('--success')}
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                        </svg>
                        {Number(displayAccount.period_requests).toLocaleString()}
                      </span>
                    )}
                    {displayAccount?.period_tokens != null && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '2px',
                          opacity: 0.75,
                          marginLeft: '2px',
                          color: $('--text-secondary'),
                        }}
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="9"
                          height="9"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke={$('--warn')}
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <circle cx="8" cy="8" r="6" />
                          <path d="M18.09 10.37A6 6 0 1 1 10.34 18" />
                          <path d="M7 6h1v4" />
                          <path d="m16.71 13.88.7.71-2.82 2.82" />
                        </svg>
                        {(() => {
                          const n = Number(displayAccount.period_tokens);
                          if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
                          if (n >= 1_000) return (n / 1_000).toFixed(1) + 'k';
                          return String(n);
                        })()}
                      </span>
                    )}
                    {/* usage %: chỉ hiển thị khi có */}
                    {displayAccount?.usage != null &&
                      (() => {
                        const usageNum = Number(displayAccount.usage);
                        const usageColor =
                          usageNum >= 90
                            ? $('--error')
                            : usageNum >= 70
                              ? $('--warn')
                              : $('--text-secondary');
                        return (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '2px',
                              opacity: 0.85,
                              marginLeft: '4px',
                              color: usageColor,
                            }}
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              width="9"
                              height="9"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <line x1="18" y1="20" x2="18" y2="10" />
                              <line x1="12" y1="20" x2="12" y2="4" />
                              <line x1="6" y1="20" x2="6" y2="14" />
                            </svg>
                            {usageNum.toFixed(1)}%
                          </span>
                        );
                      })()}
                  </>
                ) : (
                  <>
                    <span className="codicon codicon-server-process" style={{ fontSize: '12px' }} />
                    Select Model
                  </>
                )}
                {displayModel && (
                  <span
                    role="button"
                    title="Bỏ chọn model + account"
                    onClick={(e) => {
                      e.stopPropagation();
                      onClear();
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.opacity = '1';
                      e.currentTarget.style.color = $('--error');
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.opacity = '0.5';
                      e.currentTarget.style.color = 'inherit';
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      marginLeft: '2px',
                      opacity: 0.5,
                      cursor: 'pointer',
                      transition: 'opacity 0.2s, color 0.2s',
                    }}
                  >
                    <span className="codicon codicon-close" style={{ fontSize: '12px' }} />
                  </span>
                )}
              </div>
);
