import type { CSSProperties, ReactNode, Ref, SVGProps } from "react";
import { TEMPLATES } from "../constants/page-templates.constants";

/* ───────────── page art (fake manga page) ───────────── */
type PageArtProps = { page: any; showText?: boolean; showSfx?: boolean; filter?: string; uidp?: string; svgRef?: Ref<SVGSVGElement>; svgProps?: SVGProps<SVGSVGElement>; children?: ReactNode; style?: CSSProperties };

export function PageArt({ page, filter, svgRef, svgProps, children, style }: PageArtProps) {
  const T = TEMPLATES[page.tpl], hue = page.hue;
  return (
    <svg ref={svgRef} viewBox="0 0 100 141" style={{ width: "100%", display: "block", background: "#fff", filter, ...style }} {...svgProps}>
      {T.map((p, i) => (<rect key={i} x={p[0]} y={p[1]} width={p[2]} height={p[3]} fill={`hsl(${(hue + i * 38) % 360} 28% ${40 + ((i * 11 + page.seed * 7) % 22)}%)`} />))}
      {children}
    </svg>
  );
}
