import type { SVGProps } from "react";
type IconProps = SVGProps<SVGSVGElement> & { n: string; s?: number };
import { IC } from "./icon-paths";

export const Icon = ({ n, s = 16, ...r }: IconProps) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...r}><path d={IC[n as keyof typeof IC] || IC.file} /></svg>
);
