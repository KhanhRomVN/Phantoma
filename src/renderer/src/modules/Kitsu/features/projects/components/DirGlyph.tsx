export const DirGlyph = ({ k }: { k: any }) => (
  <svg
    width="64"
    height="40"
    viewBox="0 0 64 40"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {k === 'ttb' ? (
      <>
        <rect x="22" y="2" width="20" height="36" rx="3" />
        <path d="M32 10v18M27 23l5 5 5-5" />
      </>
    ) : (
      <>
        <rect x="6" y="5" width="22" height="30" rx="3" />
        <rect x="36" y="5" width="22" height="30" rx="3" />
        <path d={k === 'rtl' ? 'M26 20h-12M18 15l-5 5 5 5' : 'M38 20h12M46 15l5 5-5 5'} />
      </>
    )}
  </svg>
);
