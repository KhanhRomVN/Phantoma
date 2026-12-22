import type { KitsuApp, Project } from '../../../shared/types/kitsu.types';
import { useState } from 'react';
import { FONTS } from '../../workspace';
import { Btn } from '../../../shared/components/buttons/btn';
import { Icon } from '../../../shared/components/icons/icon';
import { Fld } from '../../../shared/components/inputs/field';
import { Sel } from '../../../shared/components/inputs/select';
import { TagInput } from '../../../shared/components/inputs/tag-input';
import { ImageDrop } from '../../../shared/components/media/image-drop';
import { Pic } from '../../../shared/components/media/picture';
import { mkChar } from '../utils/character.util';

export function CharactersTab({ app, proj }: { app: KitsuApp; proj: Project }) {
  const cs = proj.characters || [],
    [sel, setSel] = useState(cs[0]?.id),
    [q, setQ] = useState('');
  const cur = cs.find((c: any) => c.id === sel) || cs[0];
  const save = (fn: any) => {
    app.patchProject(proj.id, (p: any) => ({ ...p, characters: fn(p.characters || []) }));
    app.commit(`${proj.folder}/characters.json`);
  };
  const up = (patch: any) =>
    save((l: any) => l.map((c: any) => (c.id === cur.id ? { ...c, ...patch } : c)));
  const add = () => {
    const c = mkChar({ name: 'New character', color: Math.floor(Math.random() * 360) });
    save((l: any) => [...l, c]);
    setSel(c.id);
  };
  const del = () => {
    save((l: any) => l.filter((c: any) => c.id !== cur.id));
    setSel('');
  };
  const name = (id: any) => cs.find((c: any) => c.id === id)?.name || '?';
  const ctx = cur
    ? [
        `${cur.name}${cur.tr && cur.tr !== cur.name ? ` (translate as “${cur.tr}”)` : ''} — ${cur.role}${cur.gender ? `, ${cur.gender}` : ''}${cur.age ? `, ${cur.age}` : ''}.`,
        cur.aliases.length && `Also called: ${cur.aliases.join(', ')}.`,
        cur.look && `Appearance: ${cur.look}`,
        cur.personality && `Personality: ${cur.personality}`,
        cur.speech && `Speech style: ${cur.speech}`,
        cur.pronouns && `Pronouns / address: ${cur.pronouns}`,
        cur.bio && `Background: ${cur.bio}`,
        cur.rels.length &&
          `Relationships: ${cur.rels.map((r: any) => `${name(r.with)} — ${r.rel}`).join('; ')}.`,
        cur.notes && `Notes: ${cur.notes}`,
      ]
        .filter(Boolean)
        .join('\n')
    : '';
  const shown = cs.filter((c: any) =>
    (c.name + c.tr + c.aliases.join(' ')).toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <div className="grid grid-cols-[270px_1fr] items-start gap-[22px]">
      <div>
        <div className="mb-2.5 flex items-center gap-2.5">
          <input
            className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none"
            placeholder="Search characters"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search characters"
          />
          <Btn cls="pri" icon="plus" onClick={add}>
            Add
          </Btn>
        </div>
        {shown.map((c: any) => (
          <button
            key={c.id}
            className={`mb-2 flex w-full items-center gap-[11px] rounded-r-[11px] border-0 px-3 py-2.5 text-left ${cur?.id === c.id ? "bg-primary/10 shadow-[inset_4px_0_0_rgb(var(--primary))]" : "bg-card-background"}`}
            onClick={() => setSel(c.id)}
          >
            <Pic
              src={c.avatar?.src}
              hue={c.color}
              letter={(c.name || '?')[0]}
              style={{ width: 38, height: 38, borderRadius: '50%', flex: 'none' }}
            />
            <div className="min-w-0 flex-1">
              <b>{c.name || 'Unnamed'}</b>
              <div className="text-xs text-text-secondary">
                {c.role}
                {c.tr && c.tr !== c.name ? ` · ${c.tr}` : ''}
              </div>
            </div>
          </button>
        ))}
        {cs.length === 0 && (
          <div className="rounded-xl border border-border bg-card-background grid place-items-center gap-2 px-5 py-[50px] text-center text-text-secondary">
            No characters yet. Add the main cast first — OCR, Translate and Typeset all use them.
          </div>
        )}
      </div>
      {cur ? (
        <div>
          <div className="mb-3 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-3">
              <Pic
                src={cur.avatar?.src}
                hue={cur.color}
                letter={(cur.name || '?')[0]}
                style={{ width: 48, height: 48, borderRadius: '50%', fontSize: 20 }}
              />
              <h2 className="m-0 text-2xl">{cur.name || 'Unnamed'}</h2>
            </div>
            <Btn cls="sm bad" icon="trash" onClick={del}>
              Delete
            </Btn>
          </div>
          <p className="m-0 mb-2 text-[11.5px] font-semibold tracking-wide text-text-secondary">Reference images</p>
          <div className="chimgs mb-4 grid grid-cols-[132px_132px_1fr] items-start gap-3">
            {(
              [
                ['avatar', 'Avatar', '1'],
                ['body', 'Full body', '3/5'],
              ] as const
            ).map(([k, t, r]) => (
              <div key={k}>
                {cur[k]?.src ? (
                  <div className="relative [&>button]:absolute [&>button]:right-1.5 [&>button]:top-1.5 [&>button]:grid [&>button]:h-6 [&>button]:w-6 [&>button]:place-items-center [&>button]:rounded-full [&>button]:border-0 [&>button]:bg-black/60 [&>button]:text-white">
                    <Pic
                      src={cur[k]!.src}
                      hue={cur.color}
                      style={{ width: '100%', aspectRatio: r, borderRadius: 12 }}
                    />
                    <button aria-label={`Remove ${t}`} onClick={() => up({ [k]: null })}>
                      <Icon n="x" s={13} />
                    </button>
                  </div>
                ) : (
                  <ImageDrop compact label={t} onAdd={(img) => up({ [k]: img })} />
                )}
                <div className="mt-1 text-xs text-text-secondary">{t}</div>
              </div>
            ))}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {(cur.refs || []).map((r: any, i: any) => (
                  <div key={i} className="relative [&>button]:absolute [&>button]:right-1.5 [&>button]:top-1.5 [&>button]:grid [&>button]:h-6 [&>button]:w-6 [&>button]:place-items-center [&>button]:rounded-full [&>button]:border-0 [&>button]:bg-black/60 [&>button]:text-white w-[70px]">
                    <Pic
                      src={r.src}
                      hue={cur.color}
                      style={{ width: 70, height: 98, borderRadius: 10 }}
                    />
                    <button
                      aria-label="Remove reference"
                      onClick={() =>
                        up({ refs: (cur.refs || []).filter((_: any, k: any) => k !== i) })
                      }
                    >
                      <Icon n="x" s={13} />
                    </button>
                  </div>
                ))}
              </div>
              <div className={(cur.refs || []).length ? "mt-2" : ""}>
                <ImageDrop
                  compact
                  label="Add outfit / expression sheets"
                  onAdd={(img) => up({ refs: [...(cur.refs || []), img] })}
                />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Fld label="Name (source)">
              <input
                className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none"
                value={cur.name}
                onChange={(e) => up({ name: e.target.value })}
              />
            </Fld>
            <Fld label="Localized name">
              <input
                className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none"
                placeholder="Name used in the translation"
                value={cur.tr}
                onChange={(e) => up({ tr: e.target.value })}
              />
            </Fld>
          </div>
          <Fld label="Aliases & nicknames">
            <TagInput v={cur.aliases} set={(v) => up({ aliases: v })} ph="Type and press Enter" />
          </Fld>
          <div className="grid grid-cols-[1fr_1fr_90px] gap-3">
            <Fld label="Role">
              <Sel
                v={cur.role}
                set={(v) => up({ role: v })}
                opts={[
                  'Protagonist',
                  'Deuteragonist',
                  'Rival',
                  'Antagonist',
                  'Mentor',
                  'Supporting',
                  'Minor',
                ]}
              />
            </Fld>
            <Fld label="Gender">
              <input
                className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none"
                value={cur.gender}
                onChange={(e) => up({ gender: e.target.value })}
              />
            </Fld>
            <Fld label="Age">
              <input
                className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none"
                value={cur.age}
                onChange={(e) => up({ age: e.target.value })}
              />
            </Fld>
          </div>
          <Fld label="Appearance">
            <textarea
              className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none min-h-[52px] resize-y"
              value={cur.look}
              onChange={(e) => up({ look: e.target.value })}
            />
          </Fld>
          <Fld label="Personality">
            <textarea
              className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none min-h-[64px] resize-y"
              value={cur.personality}
              onChange={(e) => up({ personality: e.target.value })}
            />
          </Fld>
          <Fld label="Speech style (how they talk)">
            <textarea
              className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none min-h-[64px] resize-y"
              value={cur.speech}
              onChange={(e) => up({ speech: e.target.value })}
              placeholder="Formal or casual, catchphrases, dialect, verbal habits…"
            />
          </Fld>
          <Fld label="Pronouns & forms of address">
            <input
              className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none"
              value={cur.pronouns}
              onChange={(e) => up({ pronouns: e.target.value })}
              placeholder="e.g. casual “I / you” with friends; formal address with elders"
            />
          </Fld>
          <Fld label="Background">
            <textarea
              className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none min-h-[64px] resize-y"
              value={cur.bio}
              onChange={(e) => up({ bio: e.target.value })}
            />
          </Fld>
          <p className="m-0 mb-2 text-[11.5px] font-semibold tracking-wide text-text-secondary">Relationships</p>
          {cur.rels.map((r: any, i: any) => (
            <div key={i} className="mb-2 flex items-center gap-2.5">
              <select className="rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none w-[190px]"
                value={r.with}
                onChange={(e) =>
                  up({
                    rels: cur.rels.map((x: any, k: any) =>
                      k === i ? { ...x, with: e.target.value } : x,
                    ),
                  })
                }
              >
                {cs
                  .filter((c: any) => c.id !== cur.id)
                  .map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
              <input
                className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none"
                value={r.rel}
                placeholder="e.g. childhood friend, rival"
                onChange={(e) =>
                  up({
                    rels: cur.rels.map((x: any, k: any) =>
                      k === i ? { ...x, rel: e.target.value } : x,
                    ),
                  })
                }
              />
              <button className="rounded-lg border-0 bg-transparent p-1 text-error hover:bg-primary/10"
                aria-label="Remove relationship"
                onClick={() => up({ rels: cur.rels.filter((_: any, k: any) => k !== i) })}
              >
                <Icon n="trash" />
              </button>
            </div>
          ))}
          <Btn
            cls="sm"
            icon="plus"
            disabled={cs.length < 2}
            onClick={() =>
              up({
                rels: [...cur.rels, { with: cs.find((c: any) => c.id !== cur.id)!.id, rel: '' }],
              })
            }
          >
            Add relationship
          </Btn>
          <div className="mt-[18px] grid grid-cols-2 gap-3">
            <Fld label="Typeset font">
              <Sel v={cur.font} set={(v) => up({ font: v })} opts={FONTS} />
            </Fld>
            <Fld label="Accent color (hue)">
              <input
                type="range"
                min={0}
                max={360}
                value={cur.color}
                onChange={(e) => up({ color: +e.target.value })}
                style={{ accentColor: `hsl(${cur.color} 55% 48%)` }}
              />
            </Fld>
          </div>
          <Fld label="Notes for the translator">
            <textarea
              className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none min-h-[52px] resize-y"
              value={cur.notes}
              onChange={(e) => up({ notes: e.target.value })}
            />
          </Fld>
          <p className="mx-0 mb-2 mt-1.5 text-[11.5px] font-semibold tracking-wide text-text-secondary">
            AI context preview — sent with every translation request when “Send character profiles”
            is on
          </p>
          <div className="max-h-[220px] overflow-auto whitespace-pre-wrap rounded-[9px] border border-border bg-background p-3 font-mono text-xs">
            {ctx}
          </div>
        </div>
      ) : (
        cs.length > 0 && <div className="grid place-items-center gap-2 px-5 py-[50px] text-center text-text-secondary">Select a character.</div>
      )}
    </div>
  );
}
