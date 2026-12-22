import { useRef, useState, type ReactNode } from "react";
import { uid } from "../../../shared/utils/ids";
import { PageArt } from "./page-art";

export const STROKE_COL = { mask: "rgba(99,102,241,.5)", clone: "rgba(255,159,122,.55)", heal: "rgba(122,168,255,.55)" };

/* paint / select canvas */
type CanvasProps = {
  page: any; tool?: string; r?: number; zoom?: number; showText?: boolean; showSfx?: boolean; strokes?: boolean; filter?: string; uidp?: string;
  onStroke?: (stroke: any) => void; onRect?: (rect: any) => void; onPoint?: (point: any) => void; children?: (api: { toU: (e: any) => number[] }) => ReactNode;
};

export function Canvas({ page, tool = "select", r = 3, zoom = 100, showText = true, showSfx = true, strokes = true, filter, onStroke, onRect, onPoint, children, uidp }: CanvasProps) {
  const ref = useRef<SVGSVGElement>(null); const [cur, setCur] = useState<any>(null);
  const toU = (e: any) => { const b = ref.current!.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * 100, ((e.clientY - b.top) / b.height) * 141]; };
  const paint = ["brush", "erase", "clone", "heal"].includes(tool);
  const down = (e: any) => {
    if (paint) { e.currentTarget.setPointerCapture?.(e.pointerId); setCur({ mode: tool === "brush" ? "mask" : tool, pts: [toU(e)], r }); }
    else if (tool === "rect") { e.currentTarget.setPointerCapture?.(e.pointerId); setCur({ rect: true, a: toU(e), b: toU(e) }); }
    else onPoint?.(toU(e));
  };
  const move = (e: any) => { if (!cur) return; const p = toU(e); setCur((c: any) => (c.rect ? { ...c, b: p } : { ...c, pts: [...c.pts, p] })); };
  const up = () => {
    if (!cur) return;
    if (cur.rect) { const [x1, y1] = cur.a, [x2, y2] = cur.b; if (Math.abs(x2 - x1) > 2 && Math.abs(y2 - y1) > 2) onRect?.({ x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) }); }
    else onStroke?.({ id: uid("k"), mode: cur.mode, pts: cur.pts, r: cur.r });
    setCur(null);
  };
  const line = (s: any, i: any) => (<polyline key={i} points={s.pts.map((p: any) => p.join(",")).join(" ")} fill="none" stroke={s.mode === "erase" ? "rgba(255,255,255,.7)" : STROKE_COL[s.mode as keyof typeof STROKE_COL]} strokeWidth={s.r * 2} strokeLinecap="round" strokeLinejoin="round" />);
  return (
    <div className="aspect-[100/141] bg-white leading-[0] shadow-[0_8px_30px_rgba(0,0,0,.25)] [&_svg]:h-full" style={{ width: `calc((100vh - 176px) * 0.7092 * ${zoom / 100})` }}>
      <PageArt page={page} showText={showText} showSfx={showSfx} filter={filter} uidp={uidp || "m"} svgRef={ref} svgProps={{ onPointerDown: down, onPointerMove: move, onPointerUp: up, style: { cursor: paint ? "crosshair" : tool === "rect" || tool === "text" ? "crosshair" : "default", touchAction: "none" } }}>
        {strokes && page.strokes.filter((s: any) => !s.applied).map(line)}
        {cur && !cur.rect && line(cur, "cur")}
        {cur?.rect && <rect x={Math.min(cur.a[0], cur.b[0])} y={Math.min(cur.a[1], cur.b[1])} width={Math.abs(cur.b[0] - cur.a[0])} height={Math.abs(cur.b[1] - cur.a[1])} fill="rgba(240,164,214,.2)" stroke="#f0a4d6" strokeWidth=".5" strokeDasharray="1.500 1" />}
        {children?.({ toU })}
      </PageArt>
    </div>
  );
}
