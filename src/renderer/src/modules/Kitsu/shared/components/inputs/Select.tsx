import type { SelectHTMLAttributes } from "react";
type SelProps = SelectHTMLAttributes<HTMLSelectElement> & { v: string | number; set: (v: string) => void; opts: readonly (string | number | readonly (string | number)[])[] };


export const Sel = ({ v, set, opts, className = "", ...r }: SelProps) => (<select className={`w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none ${className}`} value={v} onChange={(e) => set(e.target.value)} {...r}>{opts.map((o) => typeof o === "object" ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={String(o)}>{o as string}</option>)}</select>);
