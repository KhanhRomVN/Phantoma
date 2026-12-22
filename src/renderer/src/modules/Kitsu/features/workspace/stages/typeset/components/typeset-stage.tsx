import { Tip } from '../../../../../shared/components/overlays/tip';
import { useRef, useState } from 'react';
import { Canvas, autoTypeset } from '../../..';
import { Btn } from '../../../../../shared/components/buttons/btn';
import { Icon } from '../../../../../shared/components/icons/icon';
import { Fld } from '../../../../../shared/components/inputs/field';
import { Rng } from '../../../../../shared/components/inputs/range-slider';
import { Seg } from '../../../../../shared/components/inputs/segmented';
import { Sel } from '../../../../../shared/components/inputs/select';
import { Tog } from '../../../../../shared/components/inputs/toggle';
import { uid } from '../../../../../shared/utils/ids';
import { Gate } from '../../../components/gate';
import { Foot } from '../../../components/stage-footer';
import { Sec } from '../../../components/stage-section';
import { StaleNote } from '../../../components/stale-note';
import { ViewBar } from '../../../components/view-bar';
import { FONTS, FONT_NOTE } from '../../../constants/stage-options.constants';

const EMPTY_CARD =
  'grid place-items-center gap-2 rounded-xl border border-border bg-card-background p-[30px] text-center text-text-secondary';
const CHIP =
  'inline-flex items-center gap-[5px] rounded-full border border-border bg-card-hover px-[9px] py-px text-xs text-text-secondary';

/* ───────────── stage 6 · typeset ───────────── */
export function TypesetStage({ S }: { S: any }) {
  const { page, setPage, cfg, setCfg, proj, ch, pages } = S,
    c = cfg.typeset;
  const [tool, setTool] = useState('move'),
    [sel, setSel] = useState<string | null>(null),
    [zoom, setZoom] = useState(100),
    [tab, setTab] = useState('char'),
    [aiNote, setAiNote] = useState('');
  const drag = useRef<any>(null),
    L = page.layers,
    cur = L.find((l: any) => l.id === sel);
  const P = '05_typeset/typeset.json';
  const upL = (id: any, p: any) =>
    setPage(
      (pg: any) => ({
        ...pg,
        layers: pg.layers.map((l: any) => (l.id === id ? { ...l, ...p } : l)),
      }),
      P,
    );
  const onPoint = ([x, y]: any[]) => {
    if (tool === 'text') {
      const id = uid('t');
      setPage(
        (pg: any) => ({
          ...pg,
          layers: [
            ...pg.layers,
            {
              id,
              text: 'New text',
              x: x - 9,
              y: y - 4,
              w: 20,
              h: 9,
              font: 'Comic Neue',
              size: 3,
              lead: 1.1,
              track: 0,
              align: 'center',
              color: '#141414',
              stroke: 0,
              strokeColor: '#ffffff',
              bold: false,
              italic: false,
              rot: 0,
              vis: true,
              kind: 'text',
            },
          ],
        }),
        P,
      );
      setSel(id);
      setTool('move');
      setTab('char');
    } else if (tool === 'eyedrop') {
      S.toast('Sampled #1b1b1d');
      cur && upL(cur.id, { color: '#1b1b1d' });
    } else setSel(null);
  };
  const auto = (ai: any) => {
    setPage(
      (pg: any) => ({
        ...pg,
        layers: autoTypeset(pg, proj, { ai, byChar: c.byChar }).map((l) =>
          ai ? { ...l, lead: l.w < 14 ? 1.0 : 1.12, track: l.kind === 'sfx' ? 0.06 : 0 } : l,
        ),
      }),
      P,
    );
    if (ai)
      setAiNote(
        'Matched font to bubble type, tightened leading in narrow bubbles, and gave SFX an outline.',
      );
    S.toast(ai ? 'AI typeset applied' : 'Auto-fit applied to bubbles');
  };
  const hasTr = page.bubbles.some((b: any) => b.tr);
  return (
    <Gate>
      <div className="flex min-h-0 min-w-0 flex-col bg-background">
        <ViewBar S={S} zoom={zoom} setZoom={setZoom} label={`${L.length} text layers`}>
          {!hasTr && (
            <span className="inline-flex items-center rounded-full border border-warn/45 bg-card-hover px-[9px] py-px text-xs text-warn">
              No translation on this page yet
            </span>
          )}
        </ViewBar>
        <div className="flex min-h-0 flex-1">
          <div className="flex w-[52px] flex-none flex-col items-center gap-1.5 border-r border-border bg-panel-background p-2">
            {[
              ['move', 'move', 'Move / select (V)'],
              ['text', 'type', 'Text (T)'],
              ['rect', 'square', 'Marquee (M)'],
              ['eyedrop', 'drop', 'Eyedropper (I)'],
              ['hand', 'hand', 'Hand (H)'],
            ].map(([k, i, t]) => (
              <Tip key={k} text={t} side="right">
                <button
                  key={k}
                  aria-label={t}
                  className={`grid h-9 w-9 place-items-center rounded-lg border ${tool === k ? "border-primary bg-primary text-white" : "border-border bg-card-background text-text-secondary"}`}
                  onClick={() => setTool(k)}
                >
                  <Icon n={i} />
                </button>
              </Tip>
            ))}
          </div>
          <div className="grid min-w-0 flex-1 place-items-start justify-center overflow-auto p-4">
            <Canvas
              page={page}
              zoom={zoom}
              tool={tool}
              showText={false}
              strokes={false}
              onPoint={onPoint}
              uidp="y"
            >
              {({ toU }) =>
                L.filter((l: any) => l.vis).map((l: any) => (
                  <g key={l.id} transform={`rotate(${l.rot} ${l.x + l.w / 2} ${l.y + l.h / 2})`}>
                    <foreignObject
                      x={l.x}
                      y={l.y}
                      width={l.w}
                      height={l.h}
                      style={{ pointerEvents: 'none', overflow: 'visible' }}
                    >
                      <div
                        style={{
                          width: '100%',
                          height: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent:
                            l.align === 'left'
                              ? 'flex-start'
                              : l.align === 'right'
                                ? 'flex-end'
                                : 'center',
                          textAlign: l.align === 'justify' ? 'justify' : l.align,
                          fontFamily: `'${l.font}',sans-serif`,
                          fontSize: l.size,
                          lineHeight: l.lead,
                          letterSpacing: `${l.track}em`,
                          color: l.color,
                          fontWeight: l.bold ? 700 : 400,
                          fontStyle: l.italic ? 'italic' : 'normal',
                          WebkitTextStroke: l.stroke ? `${l.stroke}px ${l.strokeColor}` : undefined,
                          paintOrder: 'stroke fill',
                          wordBreak: 'break-word',
                        }}
                      >
                        {l.text}
                      </div>
                    </foreignObject>
                    <rect
                      x={l.x}
                      y={l.y}
                      width={l.w}
                      height={l.h}
                      fill="transparent"
                      style={{ stroke: sel === l.id ? 'rgb(var(--primary))' : 'none' }}
                      strokeWidth=".4"
                      strokeDasharray="1.200 .8"
                      onPointerDown={(e) => {
                        if (tool !== 'move') return;
                        e.stopPropagation();
                        e.currentTarget.setPointerCapture(e.pointerId);
                        const u = toU(e);
                        setSel(l.id);
                        drag.current = { id: l.id, ox: u[0] - l.x, oy: u[1] - l.y };
                      }}
                      onPointerMove={(e) => {
                        const d = drag.current;
                        if (!d || d.id !== l.id) return;
                        const u = toU(e);
                        if (d.rs)
                          upL(l.id, { w: Math.max(5, u[0] - l.x), h: Math.max(3, u[1] - l.y) });
                        else upL(l.id, { x: u[0] - d.ox, y: u[1] - d.oy });
                      }}
                      onPointerUp={() => (drag.current = null)}
                    />
                    {sel === l.id && (
                      <rect
                        x={l.x + l.w - 1.5}
                        y={l.y + l.h - 1.5}
                        width="3"
                        height="3"
                        style={{ fill: 'rgb(var(--primary))', cursor: 'nwse-resize' }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          e.currentTarget.setPointerCapture(e.pointerId);
                          drag.current = { id: l.id, rs: 1 };
                        }}
                        onPointerMove={(e) => {
                          const d = drag.current;
                          if (!d?.rs) return;
                          const u = toU(e);
                          upL(l.id, { w: Math.max(5, u[0] - l.x), h: Math.max(3, u[1] - l.y) });
                        }}
                        onPointerUp={() => (drag.current = null)}
                      />
                    )}
                  </g>
                ))
              }
            </Canvas>
          </div>
        </div>
      </div>
      <aside className="min-w-0 overflow-auto border-l border-border bg-panel-background p-3.5">
        <StaleNote S={S} k="typeset" />
        <div className="mb-3">
          <Seg
            v={tab}
            set={setTab}
            opts={[
              ['char', 'Text'],
              ['layers', `Layers · ${L.length}`],
              ['auto', 'Auto & AI'],
            ]}
          />
        </div>
        {tab === 'char' &&
          (cur ? (
            <>
              <Sec icon="type" title="Content" right={cur.kind === 'sfx' ? 'SFX' : 'Text'}>
                <textarea
                  className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none min-h-[64px] resize-y"
                  value={cur.text}
                  onChange={(e) => upL(cur.id, { text: e.target.value })}
                  aria-label="Layer text"
                />
              </Sec>
              <Sec icon="file" title="Typeface" right={`${cur.font} · ${cur.size}`}>
                <Fld label="Font">
                  <Sel
                    v={cur.font}
                    set={(v) => upL(cur.id, { font: v })}
                    opts={FONTS.map((f) => [
                      f,
                      FONT_NOTE[f as keyof typeof FONT_NOTE]
                        ? `${f} — ${FONT_NOTE[f as keyof typeof FONT_NOTE]}`
                        : f,
                    ])}
                  />
                </Fld>
                <div
                  className="mb-3 rounded-[9px] border border-border bg-background px-3 py-2 text-[22px]"
                  style={{
                    fontFamily: `'${cur.font}',sans-serif`,
                    fontWeight: cur.bold ? 700 : 400,
                    fontStyle: cur.italic ? 'italic' : 'normal',
                  }}
                >
                  Aa Bb 123
                </div>
                <Rng
                  label="Size"
                  v={cur.size}
                  set={(v) => upL(cur.id, { size: v })}
                  min={1}
                  max={12}
                  step={0.1}
                />
                <Rng
                  label="Leading"
                  v={cur.lead}
                  set={(v) => upL(cur.id, { lead: v })}
                  min={0.8}
                  max={2}
                  step={0.05}
                />
                <Rng
                  label="Tracking"
                  v={cur.track}
                  set={(v) => upL(cur.id, { track: v })}
                  min={-0.05}
                  max={0.4}
                  step={0.01}
                />
                <div className="flex items-center gap-1.5">
                  <Btn
                    cls={cur.bold ? 'sm on' : 'sm'}
                    onClick={() => upL(cur.id, { bold: !cur.bold })}
                  >
                    <b>B</b> Bold
                  </Btn>
                  <Btn
                    cls={cur.italic ? 'sm on' : 'sm'}
                    onClick={() => upL(cur.id, { italic: !cur.italic })}
                  >
                    <i>I</i> Italic
                  </Btn>
                </div>
              </Sec>
              <Sec icon="list" title="Paragraph" right={cur.align}>
                <Seg
                  v={cur.align}
                  set={(v) => upL(cur.id, { align: v })}
                  opts={['left', 'center', 'right', 'justify'].map((a) => [
                    a,
                    a[0].toUpperCase() + a.slice(1, 4),
                  ])}
                />
              </Sec>
              <Sec icon="drop" title="Fill & stroke" right={cur.color}>
                <div className="grid grid-cols-2 gap-3">
                  <Fld label="Fill">
                    <input
                      type="color"
                      className="w-full rounded-lg border border-transparent bg-card-background !outline-none h-[34px] p-0.5"
                      value={cur.color}
                      onChange={(e) => upL(cur.id, { color: e.target.value })}
                    />
                  </Fld>
                  <Fld label="Stroke color">
                    <input
                      type="color"
                      className="w-full rounded-lg border border-transparent bg-card-background !outline-none h-[34px] p-0.5"
                      value={cur.strokeColor}
                      onChange={(e) => upL(cur.id, { strokeColor: e.target.value })}
                    />
                  </Fld>
                </div>
                <Rng
                  label="Stroke"
                  v={cur.stroke}
                  set={(v) => upL(cur.id, { stroke: v })}
                  min={0}
                  max={1.5}
                  step={0.05}
                />
              </Sec>
              <Sec
                icon="move"
                title="Transform"
                open={false}
                right={`${cur.rot}° · ${cur.warp || 'No warp'}`}
              >
                <Rng
                  label="Rotate"
                  v={cur.rot}
                  set={(v) => upL(cur.id, { rot: v })}
                  min={-45}
                  max={45}
                  unit="°"
                />
                <Fld label="Warp (applied at export)">
                  <Sel
                    v={cur.warp || 'None'}
                    set={(v) => upL(cur.id, { warp: v })}
                    opts={['None', 'Arc', 'Bulge', 'Flag', 'Fish']}
                  />
                </Fld>
              </Sec>
            </>
          ) : (
            <div className={EMPTY_CARD}>
              <Icon n="type" s={26} />
              Select a text layer, or pick the Text tool and click the page.
            </div>
          ))}
        {tab === 'layers' && (
          <>
            {L.length === 0 && <div className={EMPTY_CARD}>No layers yet. Try Auto-fit.</div>}
            {[...L].reverse().map((l) => (
              <div
                key={l.id}
                className={`mb-1.5 flex items-center gap-2 border px-2 py-[7px] ${sel === l.id ? 'rounded-r-lg border-transparent bg-primary/10 shadow-[inset_3px_0_0_rgb(var(--primary))]' : 'rounded-lg border-border bg-card-background'}`}
                onClick={() => setSel(l.id)}
              >
                <button
                  className={`rounded-lg border-0 bg-transparent p-0.5 text-text-secondary hover:bg-primary/10 ${l.vis ? '' : 'opacity-40'}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    upL(l.id, { vis: !l.vis });
                  }}
                  aria-label="Toggle visibility"
                >
                  <Icon n="eye" s={14} />
                </button>
                <span className={CHIP}>{l.kind === 'sfx' ? 'SFX' : 'T'}</span>
                {l.spk && (
                  <span className={CHIP}>
                    <i
                      className="inline-block h-2 w-2 rounded-full"
                      style={{
                        background: `hsl(${(proj.characters || []).find((x: any) => x.id === l.spk)?.color ?? 0} 55% 48%)`,
                      }}
                    />
                    {(proj.characters || []).find((x: any) => x.id === l.spk)?.name}
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate">{l.text}</span>
                {l.ai && (
                  <span className="inline-flex items-center rounded-full bg-primary/10 px-[9px] py-px text-xs text-primary">
                    AI
                  </span>
                )}
                <button
                  className="rounded-lg border-0 bg-transparent p-0.5 text-error hover:bg-primary/10"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPage(
                      (pg: any) => ({ ...pg, layers: pg.layers.filter((x: any) => x.id !== l.id) }),
                      P,
                    );
                  }}
                  aria-label="Delete layer"
                >
                  <Icon n="trash" s={14} />
                </button>
              </div>
            ))}
          </>
        )}
        {tab === 'auto' && (
          <>
            <Sec icon="wand" title="Style" right={c.preset}>
              {[
                ['Standard', 'Round, centered, black on white'],
                ['Loud (bold + outline)', 'Heavy weight for shouting'],
                ['Soft (thin, airy)', 'Whispers and inner thoughts'],
                ['Narration box', 'Compact caption style'],
              ].map(([k, d]) => (
                <button
                  key={k}
                  className={`mb-1.5 flex w-full flex-col gap-px border px-2.5 py-2 text-left ${c.preset === k ? 'rounded-r-[9px] border-transparent bg-primary/10 shadow-[inset_3px_0_0_rgb(var(--primary))] [&>b]:text-primary' : 'rounded-[9px] border-border bg-background hover:border-primary'}`}
                  onClick={() => setCfg('typeset', { preset: k })}
                >
                  <b>{k}</b>
                  <small className="text-[11.5px] text-text-secondary">{d}</small>
                </button>
              ))}
              <Tog
                label="Fit size to bubble"
                on={c.autoFit}
                set={(v) => setCfg('typeset', { autoFit: v })}
              />
              <Tog
                label="Use each character’s font"
                on={c.byChar}
                set={(v) => setCfg('typeset', { byChar: v })}
              />
            </Sec>
            {aiNote && (
              <div className="mb-2.5 flex gap-2.5 rounded-r-[9px] border-l-[3px] border-success bg-success/10 px-3 py-2.5 text-[13px]">
                <Icon n="spark" />
                {aiNote}
              </div>
            )}
            <Foot>
              <Btn icon="wand" className="flex-1 justify-center" onClick={() => auto(false)}>
                Auto page
              </Btn>
              <Btn
                cls="ai"
                icon="spark"
                className="flex-1 justify-center"
                onClick={() => auto(true)}
              >
                AI page
              </Btn>
              <Btn
                icon="layers"
                className="w-full justify-center"
                onClick={() =>
                  S.run('typeset', `Auto-typeset ${ch.folder}`, 3000, (ps: any) =>
                    ps.map((p: any) => ({
                      ...p,
                      layers: autoTypeset(p, proj, { byChar: c.byChar }),
                    })),
                  )
                }
              >
                Auto-typeset all {pages.length} pages
              </Btn>
            </Foot>
          </>
        )}
      </aside>
    </Gate>
  );
}
