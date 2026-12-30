import { useRef, useState, type ReactNode } from 'react';

type CrumbMenuProps = {
  trigger: ReactNode;
  children: (close: () => void) => ReactNode;
  right?: boolean;
};

export function CrumbMenu({ trigger, children, right }: CrumbMenuProps) {
  const [open, setOpen] = useState(false),
    t = useRef<ReturnType<typeof setTimeout>>(undefined);
  const enter = () => {
      clearTimeout(t.current);
      setOpen(true);
    },
    leave = () => {
      t.current = setTimeout(() => setOpen(false), 180);
    };
  return (
    <div
      className="relative flex items-center"
      onMouseEnter={enter}
      onMouseLeave={leave}
      onFocus={enter}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) leave();
      }}
    >
      {trigger}
      {open && (
        <div className={`absolute top-full z-[60] pt-1.5 ${right ? 'right-0' : 'left-0'}`}>
          <div className="max-h-[62vh] w-[350px] overflow-auto rounded-xl border border-border bg-card-background p-2 shadow-[0_12px_32px_rgba(0,0,0,.35)]">
            {children(() => setOpen(false))}
          </div>
        </div>
      )}
    </div>
  );
}
