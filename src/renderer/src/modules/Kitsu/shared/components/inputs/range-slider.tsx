import type { ReactNode } from "react";
type RngProps = { label: ReactNode; v: number; set: (v: number) => void; min?: number; max?: number; step?: number; unit?: string };

export const Rng = ({ label, v, set, min = 0, max = 100, step = 1, unit = "" }: RngProps) => (<div className="mb-2 grid grid-cols-[78px_1fr_42px] items-center gap-2 text-[12.5px] text-text-secondary"><span>{label}</span><input className="w-full accent-primary" type="range" min={min} max={max} step={step} value={v} onChange={(e) => set(+e.target.value)} /><span className="text-right text-text-primary">{v}{unit}</span></div>);
