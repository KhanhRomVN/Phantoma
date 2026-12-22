
export const BCOL = { speech: "#6366f1", thought: "#a855f7", narration: "#f59e0b" };

export function Boxes({ page, sel, onSel, masks = true, nums = true }: { page: any; sel: any; onSel: any; masks?: any; nums?: any }) {
  return (
    <g>
      {page.bubbles.map((b: any) => (
        <g key={b.id} onPointerDown={(e) => { e.stopPropagation(); onSel?.(b.id); }} style={{ cursor: "pointer" }}>
          <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="2" fill={BCOL[b.type as keyof typeof BCOL]} fillOpacity={sel === b.id ? 0.28 : 0.12} stroke={b.flag ? "#efb85c" : BCOL[b.type as keyof typeof BCOL]} strokeWidth={sel === b.id ? 0.9 : 0.5} strokeDasharray={b.flag ? "1.500 1" : undefined} />
          {nums && (<><circle cx={b.x} cy={b.y} r="2.600" fill={b.flag ? "#efb85c" : "#12141a"} stroke={BCOL[b.type as keyof typeof BCOL]} strokeWidth=".4" /><text x={b.x} y={b.y + 1} fontSize="3" textAnchor="middle" fill={b.flag ? "#201500" : "#fff"} fontWeight="700">{b.order}</text></>)}
        </g>
      ))}
      {masks && page.sfx.filter((s: any) => !s.cleaned).map((s: any) => (
        <g key={s.id}><rect x={s.x - 1} y={s.y - 1} width={s.w + 2} height={s.h + 2} fill="#ff6b6b" fillOpacity=".15" stroke="#ff8c8c" strokeWidth=".5" strokeDasharray="1.500 1" /><text x={s.x} y={s.y - 1.600} fontSize="2.600" fill="#ff9a9a">SFX · {s.kind}</text></g>
      ))}
    </g>
  );
}
