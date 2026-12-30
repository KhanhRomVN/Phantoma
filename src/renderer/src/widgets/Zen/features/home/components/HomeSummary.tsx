import React, { useEffect, useState } from 'react';
import type { ConversationItem } from '../../history/types';
import { useAIWeb2API } from '../hooks/useAIWeb2API';

interface HomeSummaryProps {
  imagesUri: string;
  periodLabel: string;
  tokens: number;
  requests: number;
  conversations: ConversationItem[];
  isLoading: boolean;
  onLoadConversation: (
    conversationId: string,
    tabId: number,
    folderPath: string | null,
    connectionType?: string,
  ) => void;
  onViewAll: () => void;
  providerFavicons?: Record<string, string>;
  nav?: React.ReactNode;
  children?: React.ReactNode;
}

const SLOGANS = [
  'What are we building?',
  'Ready to ship something?',
  'Which bug dies today?',
  'What’s the next idea?',
  'Let’s write some code.',
];

const muted = 'var(--vscode-descriptionForeground, #888)';
const green = 'var(--vscode-testing-iconPassed, #3fb950)';
const divider = '1px solid var(--vscode-widget-border, rgba(128,128,128,.2))';

const linkStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  padding: 0,
  cursor: 'pointer',
  font: 'inherit',
  color: 'inherit',
};

const getTime = (c: any): number => c.lastModified || c.timestamp || c.createdAt || 0;

const formatAgo = (ts: number): string => {
  const minutes = Math.floor((Date.now() - ts) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return `${Math.floor(minutes / 1440)}d ago`;
};

const formatCompact = (value: number) =>
  new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })
    .format(value)
    .toLowerCase();

const TypingSlogan: React.FC = () => {
  const [index, setIndex] = useState(0);
  const [length, setLength] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const slogan = SLOGANS[index];

  useEffect(() => {
    const typed = !deleting && length === slogan.length;
    const timer = setTimeout(
      () => {
        if (typed) setDeleting(true);
        else if (deleting && length === 0) {
          setDeleting(false);
          setIndex((i) => (i + 1) % SLOGANS.length);
        } else setLength((n) => n + (deleting ? -1 : 1));
      },
      typed ? 3000 : deleting ? 30 : 65,
    );
    return () => clearTimeout(timer);
  }, [length, deleting, slogan]);

  return (
    <span aria-label={slogan}>
      <style>{`@keyframes zen-caret { 50% { opacity: 0; } }`}</style>
      <span aria-hidden="true">{slogan.slice(0, length)}</span>
      <span
        aria-hidden="true"
        style={{
          display: 'inline-block',
          width: '2px',
          height: '1em',
          marginLeft: '2px',
          verticalAlign: '-2px',
          backgroundColor: green,
          animation: 'zen-caret 1s step-end infinite',
        }}
      />
    </span>
  );
};

const HomeSummary: React.FC<HomeSummaryProps> = ({
  imagesUri,
  periodLabel,
  tokens,
  requests,
  conversations,
  isLoading,
  onLoadConversation,
  onViewAll,
  providerFavicons,
  nav,
  children,
}) => {
  const { state, pending, error, kill, refresh } = useAIWeb2API();
  const running = state?.running;

  useEffect(() => {
    const timer = setInterval(refresh, 5000);
    return () => clearInterval(timer);
  }, [refresh]);

  const latestList = conversations
    .filter((item: any) => !!item.modelId)
    .sort((a, b) => getTime(b) - getTime(a))
    .slice(0, 3);

  return (
    <div style={{ width: '100%', textAlign: 'left' }}>
      <style>{`
        .zen-latest-card {
          display: flex; align-items: center; gap: 10px; width: calc(100% + 16px);
          margin: 0 -8px; padding: 8px; border: none; border-radius: 8px;
          background: transparent; font: inherit; color: inherit; text-align: left; cursor: pointer;
        }
        .zen-latest-card:hover, .zen-latest-card:focus-visible {
          background: var(--vscode-list-hoverBackground, rgba(128,128,128,.14));
        }
      `}</style>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <img
          src={`${imagesUri}/zen-logo.png`}
          alt="Zen Logo"
          style={{ width: '48px', height: '48px', objectFit: 'contain' }}
        />
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h1 style={{ fontSize: '22px', lineHeight: '24px', margin: 0 }}>Zen</h1>
            {(window as any).__zenVersion && (
              <span style={{ fontSize: '11px', fontWeight: 600, color: muted }}>
                v{String((window as any).__zenVersion).replace(/^v/, '')}
              </span>
            )}
          </div>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              columnGap: '10px',
              marginTop: '4px',
              fontSize: '12.5px',
              color: muted,
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span
                style={{
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  backgroundColor: running ? green : muted,
                }}
              />
              AIWeb2API{running ? `:${running.port}` : ' offline'}
            </span>
            {running && (
              <button
                type="button"
                disabled={!!pending}
                onClick={kill}
                style={{ ...linkStyle, textDecoration: 'underline', opacity: pending ? 0.4 : 1 }}
              >
                Click to turn off
              </button>
            )}
            {error && (
              <span style={{ color: 'var(--vscode-errorForeground, #f85149)' }}>{error}</span>
            )}
          </div>
        </div>
      </div>

      {nav && <div style={{ marginTop: '14px' }}>{nav}</div>}

      <div
        style={{
          borderTop: divider,
          marginTop: '14px',
          padding: '14px 0',
          fontSize: '24px',
          lineHeight: '32px',
          minHeight: '32px',
        }}
      >
        <TypingSlogan />
      </div>

      {!isLoading && (
        <div style={{ borderTop: divider, padding: '10px 0 14px' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '12.5px',
              color: muted,
              marginBottom: '10px',
            }}
          >
            <button type="button" title="View all" onClick={onViewAll} style={linkStyle}>
              Latest session
            </button>
            {latestList[0] && <span>{formatAgo(getTime(latestList[0]))}</span>}
          </div>
          {latestList.length === 0 && (
            <div style={{ fontSize: '12px', color: muted }}>No recent chats</div>
          )}
          {latestList.map((latest: any) => {
            const providerId = latest.providerId || latest.provider;
            const favicon = providerId ? providerFavicons?.[providerId] : undefined;
            return (
              <button
                key={latest.id}
                type="button"
                className="zen-latest-card"
                onClick={() =>
                  onLoadConversation(
                    latest.id,
                    latest.tabId,
                    latest.folderPath,
                    latest.connectionType,
                  )
                }
              >
                <span
                  style={{
                    flexShrink: 0,
                    width: '34px',
                    height: '34px',
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'rgba(128,128,128,.1)',
                    fontSize: '13px',
                    fontWeight: 700,
                    color: muted,
                  }}
                >
                  {favicon ? (
                    <img src={favicon} alt="" style={{ width: '18px', height: '18px' }} />
                  ) : (
                    (providerId || '?').charAt(0).toUpperCase()
                  )}
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: '14px', fontWeight: 600 }}>
                    {latest.title || latest.preview || 'Untitled'}
                  </span>
                  <span
                    style={{
                      display: 'block',
                      marginTop: '4px',
                      fontSize: '12px',
                      color: muted,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {[providerId, latest.modelId].filter(Boolean).join('/')} ·{' '}
                    {latest.messageCount ?? 0} msgs ·{' '}
                    {formatCompact(latest.totalTokenUsage ?? 0)} tokens
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div style={{ borderTop: divider, paddingTop: '10px', fontSize: '13px', color: muted }}>
        {periodLabel}: {requests.toLocaleString('en-US')} messages,{' '}
        {tokens.toLocaleString('en-US')} tokens
      </div>
      {children}
    </div>
  );
};

export default HomeSummary;