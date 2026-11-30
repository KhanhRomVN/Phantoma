import React from 'react';
import { $ } from '@renderer/utils/color';

export interface AccountSource {
  id: string;
  label: string;
}

// ASSUMED: tạm thời luôn có Chrome; sau này lấy danh sách source từ module Profile
export const DEFAULT_ACCOUNT_SOURCES: AccountSource[] = [{ id: 'chrome', label: 'Chrome' }];

interface AccountSourceTabsProps {
  sources?: AccountSource[];
  activeId: string;
  onChange: (id: string) => void;
}

const AccountSourceTabs: React.FC<AccountSourceTabsProps> = ({
  sources = DEFAULT_ACCOUNT_SOURCES,
  activeId,
  onChange,
}) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 12px 0' }}>
    <span style={{ fontSize: '12px', fontWeight: 500, color: $('--text-secondary') }}>Source:</span>
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '2px',
        padding: '2px',
        borderRadius: '6px',
        backgroundColor: `color-mix(in srgb, ${$('--text-secondary')} 10%, transparent)`,
        overflowX: 'auto',
      }}
    >
      {sources.map((s) => {
        const active = s.id === activeId;
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => onChange(s.id)}
            style={{
              height: '26px',
              padding: '0 10px',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 500,
              whiteSpace: 'nowrap',
              color: active ? $('--text-primary') : $('--text-secondary'),
              backgroundColor: active ? $('--bg-primary') : 'transparent',
            }}
          >
            {s.label}
          </button>
        );
      })}
    </div>
  </div>
);

export default AccountSourceTabs;