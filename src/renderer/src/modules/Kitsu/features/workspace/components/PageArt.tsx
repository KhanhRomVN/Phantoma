import type { CSSProperties, ReactNode, Ref, SVGProps } from "react";
/* ───────────── page art ───────────── */
type PageArtProps = { page: any; showText?: boolean; showSfx?: boolean; filter?: string; uidp?: string; svgRef?: Ref<SVGSVGElement>; svgProps?: SVGProps<SVGSVGElement>; children?: ReactNode; style?: CSSProperties };

export function PageArt({ page, filter, svgRef, svgProps, children, style }: PageArtProps) {
  return (
    <svg ref={svgRef} viewBox="0 0 100 141" style={{ width: "100%", display: "block", background: "#fff", filter, ...style }} {...svgProps}>
      <image href={page.image} width="100" height="141" preserveAspectRatio="xMidYMid meet" />
      {children}
    </svg>
  );
}
