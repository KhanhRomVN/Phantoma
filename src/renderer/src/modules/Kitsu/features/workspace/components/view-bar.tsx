import { Btn } from "../../../shared/components/buttons/btn";

type ViewBarProps = { S: any; zoom?: number; setZoom?: (zoom: number) => void; children?: import("react").ReactNode; label: import("react").ReactNode };

export function ViewBar({ S, zoom = 100, setZoom, children, label }: ViewBarProps) {
  const { pages, pi, setPi } = S;
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-border bg-panel-background px-3 py-1.5">
      <Btn cls="sm ghost" icon="chevL" onClick={() => setPi(Math.max(0, pi - 1))} disabled={pi === 0} aria-label="Previous page" />
      <span className="min-w-[86px] text-center">Page {pi + 1} / {pages.length}</span>
      <Btn cls="sm ghost" icon="chev" onClick={() => setPi(Math.min(pages.length - 1, pi + 1))} disabled={pi === pages.length - 1} aria-label="Next page" />
      <span className="inline-flex items-center gap-[5px] rounded-full border border-border bg-card-hover px-[9px] py-px text-xs text-text-secondary">{label}</span><div className="flex-1" />{children}
      {setZoom && (<><Btn cls="sm ghost" onClick={() => setZoom(Math.max(50, zoom - 15))}>−</Btn><span className="w-[42px] text-center text-text-secondary">{zoom}%</span><Btn cls="sm ghost" onClick={() => setZoom(Math.min(220, zoom + 15))}>+</Btn></>)}
    </div>
  );
}
