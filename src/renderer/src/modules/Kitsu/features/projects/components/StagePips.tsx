import type { Chapter } from "../../../shared/types/kitsu.types";
import { Tip } from "../../../shared/components/overlays/Tip";
import { STAGES } from "../../workspace";
import { firstOpen } from "../utils/chapter-progress.util";

export function PipPips({ ch, onOpen, onLocked }: { ch: Chapter; onOpen: any; onLocked: any }) {
  const lim = firstOpen(ch);
  return (<div className="flex items-center gap-1">{STAGES.map((s, i) => { const st = ch.stages[s.k], lock = i > lim; return (
    <Tip key={s.k} text={lock ? `Finish ${STAGES[lim].n} first` : `${s.n}: ${st.s === "wip" ? st.p + "%" : st.s}`} side="top"><button key={s.k} className={`relative h-[22px] w-7 overflow-hidden rounded-[5px] border bg-background bg-[repeating-linear-gradient(45deg,currentColor_0_1px,transparent_1px_5px)] text-text-secondary/30 p-0 hover:outline hover:outline-2 hover:outline-border ${st.s === "stale" ? "border-dashed border-warn" : st.s === "wip" ? "border-[color:var(--c)]" : "border-border"} ${lock ? "cursor-not-allowed opacity-40" : ""}`} style={{ "--c": s.c } as React.CSSProperties} aria-label={`${s.n}: ${st.s}`} onClick={(e) => { e.stopPropagation(); if (lock) onLocked(STAGES[lim].n); else onOpen(s.k); }}><i className={`absolute inset-y-0 left-0 ${st.s === "stale" ? "bg-[repeating-linear-gradient(45deg,rgb(var(--warn))_0_3px,transparent_3px_6px)] opacity-55" : "bg-[var(--c)]"}`} style={{ width: st.s === "todo" ? 0 : st.s === "wip" ? st.p + "%" : "100%" }} /></button></Tip>); })}</div>);
}
