
export function CharCard({ c }: { c: any }) {
  const L = ([t, v]: any[]) => v && <div key={t}><b className="text-[11.5px] text-text-secondary">{t}</b><div className="text-[12.5px]">{v}</div></div>;
  return (
    <div className="mb-3 flex flex-col gap-2 rounded-[9px] border border-border bg-card-hover px-3 py-2.5 text-[13px]">
      <div className="flex items-center gap-2.5"><span className="grid h-8 w-8 flex-none place-items-center rounded-full font-['Bricolage_Grotesque'] text-sm font-bold text-white" style={{ background: `hsl(${c.color} 55% 48%)` }}>{c.name[0]}</span><div><b>{c.name}</b>{c.tr && c.tr !== c.name && <span className="text-text-secondary"> → {c.tr}</span>}<div className="text-xs text-text-secondary">{c.role}{c.age ? ` · ${c.age}` : ""}{c.gender ? ` · ${c.gender}` : ""}</div></div></div>
      {[["Personality", c.personality], ["Speech style", c.speech], ["Pronouns / address", c.pronouns]].map(L)}
    </div>
  );
}
