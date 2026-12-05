import React, { useEffect, useMemo, useState } from 'react';
import { $ } from '@renderer/utils/color';
import { getModuleService } from '../../chat/registries/module.registry';
import AccountSourceTabs from './AccountSourceTabs';

interface ProfileSource {
  id: string;
  name: string;
  browsers?: string[];
}

interface Profile {
  id: string;
  sourceId: string;
  email: string;
  displayName: string;
  chromeProfile: string | null;
  [key: string]: any;
}

interface ProfileAccountPickerProps {
  query: string;
  currentAccountId?: string;
  apiUrl?: string;
  onPick: (profile: Profile) => void | Promise<void>;
}

const textStyle = (size: string, color: string, weight = 400): React.CSSProperties => ({
  fontSize: size,
  color,
  fontWeight: weight,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

const ProfileAccountPicker: React.FC<ProfileAccountPickerProps> = ({
  query,
  currentAccountId,
  apiUrl,
  onPick,
}) => {
  const [sources, setSources] = useState<ProfileSource[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeSourceId, setActiveSourceId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [projectsByEmail, setProjectsByEmail] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (!apiUrl) return;
    let mounted = true;
    const load = (): void => {
      fetch(`${apiUrl}/v1/accounts?page=1&limit=50&provider_id=chatgpt-mcp`)
        .then((res) => res.json())
        .then((result) => {
          if (!mounted || !result?.success) return;
          const map: Record<string, string[]> = {};
          for (const acc of result.data?.accounts ?? []) {
            if (acc.email && acc.used_by_projects?.length) {
              map[String(acc.email).toLowerCase()] = acc.used_by_projects;
            }
          }
          setProjectsByEmail(map);
        })
        .catch(() => {});
    };
    load();
    const id = setInterval(load, 15000);
    return () => {
      mounted = false;
      clearInterval(id);
    };
  }, [apiUrl]);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      getModuleService('profile', 'listSources')() as Promise<ProfileSource[]>,
      getModuleService('profile', 'listProfiles')() as Promise<Profile[]>,
    ])
      .then(([loadedSources, loadedProfiles]) => {
        if (!mounted) return;
        setSources(loadedSources);
        setProfiles(loadedProfiles);
        setActiveSourceId(
          (loadedSources.find((s) => s.browsers?.includes('chrome')) ?? loadedSources[0])?.id ?? '',
        );
        setError(null);
      })
      .catch((err) => {
        if (mounted) setError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return profiles
      .filter((p) => p.sourceId === activeSourceId)
      .filter((p) => !q || `${p.email} ${p.displayName}`.toLowerCase().includes(q))
      .sort(
        (a, b) =>
          Number(b.id === currentAccountId) - Number(a.id === currentAccountId) ||
          a.email.localeCompare(b.email),
      );
  }, [profiles, activeSourceId, query, currentAccountId]);

  const tabs = sources.map((s) => ({ id: s.id, label: s.name }));

  if (loading) {
    return (
      <div
        style={{
          textAlign: 'center',
          padding: '20px',
          ...textStyle('12px', $('--text-secondary')),
        }}
      >
        Loading profiles...
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ textAlign: 'center', padding: '20px', ...textStyle('12px', $('--error')) }}>
        {error}
      </div>
    );
  }

  return (
    <div>
      <div style={{ margin: '-8px -12px 8px' }}>
        <AccountSourceTabs sources={tabs} activeId={activeSourceId} onChange={setActiveSourceId} />
      </div>
      {filtered.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '20px',
            ...textStyle('12px', $('--text-secondary')),
          }}
        >
          No profiles in this source.
        </div>
      ) : (
        filtered.map((p) => (
          <div
            key={p.id}
            onClick={() => {
              onPick(p);
            }}
            style={{
              padding: '8px 12px',
              cursor: 'pointer',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = `color-mix(in srgb, ${$('--text-secondary')} 15%, transparent)`;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            <div
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '7px',
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '13px',
                fontWeight: 600,
                color: $('--text-secondary'),
                backgroundColor: `hsl(${p.avatarHue} 45% 45% / 0.25)`,
              }}
            >
              {(p.displayName?.[0] || p.email?.[0] || '?').toUpperCase()}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                <span style={textStyle('13px', $('--text-primary'), 500)}>{p.email}</span>
                {p.status !== 'active' && (
                  <span
                    style={{
                      ...textStyle('10px', $('--warn'), 600),
                      padding: '1px 6px',
                      borderRadius: '4px',
                      flexShrink: 0,
                      textTransform: 'capitalize',
                      backgroundColor: `color-mix(in srgb, ${$('--warn')} 14%, transparent)`,
                    }}
                  >
                    {p.status.replace('_', ' ')}
                  </span>
                )}
                {p.id === currentAccountId && (
                  <span
                    style={{
                      ...textStyle('9px', $('--success'), 600),
                      padding: '1px 6px',
                      borderRadius: '4px',
                      flexShrink: 0,
                      textTransform: 'uppercase',
                      backgroundColor: `color-mix(in srgb, ${$('--success')} 16%, transparent)`,
                    }}
                  >
                    In use
                  </span>
                )}
                {(projectsByEmail[p.email.toLowerCase()]?.length ?? 0) > 0 && (
                  <span
                    title={`In use by: ${projectsByEmail[p.email.toLowerCase()].join(', ')}`}
                    style={{
                      ...textStyle('10px', $('--warn'), 500),
                      padding: '2px 7px',
                      borderRadius: '4px',
                      minWidth: 0,
                      flexShrink: 1,
                      backgroundColor: `color-mix(in srgb, ${$('--text-secondary')} 10%, transparent)`,
                    }}
                  >
                    {projectsByEmail[p.email.toLowerCase()].join(', ')}
                  </span>
                )}
              </div>
              <div style={textStyle('10px', $('--text-secondary'))}>
                {[p.displayName, p.group, p.chromeProfile].filter(Boolean).join(' · ')}
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
};

export default ProfileAccountPicker;
