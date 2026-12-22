import { useState } from "react";

const ACCENTS = ["#8b6cff", "#f472b6", "#34d399", "#fbbf24", "#38bdf8", "#fb7185", "#a3e635", "#fb923c", "#2dd4bf", "#e879f9"];
const tagColors = new Map<string, string>();

export function TagInput({ v, set, ph, sugg = [], below = false }: { v: string[]; set: (v: string[]) => void; ph?: string; sugg?: readonly string[]; below?: boolean }) {
  const [t, setT] = useState("");
  const add = (x: string) => { x = x.trim(); if (x && !v.includes(x)) set([...v, x]); setT(""); };
  const q = t.trim().toLowerCase();
  const matches = q ? sugg.filter((s) => !v.includes(s) && s.toLowerCase().includes(q)).slice(0, 8) : [];
  const remove = (x: string) => set(v.filter((y) => y !== x));
  const colorOf = (x: string) => {
    let color = tagColors.get(x);
    if (!color) {
      const used = v.map((y) => tagColors.get(y));
      const free = ACCENTS.filter((a) => !used.includes(a));
      const pool = free.length ? free : ACCENTS;
      color = pool[Math.floor(Math.random() * pool.length)];
      tagColors.set(x, color);
    }
    return color;
  };
  return (
    <div>
      <div className="relative"><div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border bg-card-background px-2 py-[5px] focus-within:border-primary [.wz_&]:border-transparent [.wz_&]:bg-input-background">{!below && v.map((x) => <span key={x} className="inline-flex items-center gap-[5px] rounded-full border border-transparent bg-primary/10 px-[9px] py-px text-xs text-primary">{x}<button className="border-0 bg-transparent p-0 pl-0.5 text-sm leading-none" aria-label={`Remove ${x}`} onClick={() => remove(x)}>×</button></span>)}
        <input className="min-w-[140px] flex-1 border-0 bg-transparent px-0.5 py-[3px] !outline-none" value={t} placeholder={v.length && !below ? "" : ph} aria-label={ph} onChange={(e) => setT(e.target.value)} onBlur={() => add(t)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(t); } else if (e.key === "Backspace" && !t && v.length) set(v.slice(0, -1)); }} /></div>
        {matches.length > 0 && <div role="listbox" className="absolute left-0 right-0 top-full z-50 mt-1 max-h-48 overflow-auto rounded-lg border border-border bg-dropdown-background p-1 shadow-xl">{matches.map((s) => <button key={s} type="button" role="option" aria-selected={false} className="block w-full rounded-md border-0 bg-transparent px-2.5 py-1.5 text-left hover:bg-dropdown-item-hover" onMouseDown={(e) => e.preventDefault()} onClick={() => add(s)}>{s}</button>)}</div>}</div>
      {below && v.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{v.map((x) => { const color = colorOf(x); return (
        <span key={x} className="group inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium" style={{ color, backgroundColor: color + "26" }}>{x}
          <button type="button" aria-label={`Remove ${x}`} onClick={() => remove(x)} className="border-0 bg-transparent p-0 leading-none opacity-0 focus-visible:opacity-100 group-hover:opacity-100" style={{ color }}>×</button>
        </span>); })}</div>}
    </div>
  );
}
