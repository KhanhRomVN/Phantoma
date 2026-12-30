import type { KitsuApp, Project } from '../../../shared/types/kitsu.types';
import { useState } from 'react';
import { FONTS } from '../../workspace';
import { Btn } from '../../../shared/components/buttons/Btn';
import { Fld } from '../../../shared/components/inputs/Field';
import { Sel } from '../../../shared/components/inputs/Select';
import { TagInput } from '../../../shared/components/inputs/TagInput';
import { ImageDrop } from '../../../shared/components/media/ImageDrop';
import { Pic } from '../../../shared/components/media/Picture';
import { mkChar } from '../utils/character.util';

const INPUT = 'w-full rounded-lg border border-border bg-background px-3 py-2 !outline-none focus:border-primary';
const ROLES = ['Protagonist', 'Deuteragonist', 'Rival', 'Antagonist', 'Mentor', 'Supporting', 'Minor'];
const TABS = ['Profile', 'Voice', 'Relations', 'Images'] as const;
const SCORED = ['name', 'tr', 'gender', 'age', 'look', 'personality', 'speech', 'pronouns', 'bio'];
const score = (c: any) => Math.round((SCORED.filter((k) => c[k]).length / SCORED.length) * 100);

export function CharactersTab({ app, proj }: { app: KitsuApp; proj: Project }) {
  const list: any[] = proj.characters || [];
  const [sel, setSel] = useState(list[0]?.id);
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('All');
  const [tab, setTab] = useState<(typeof TABS)[number]>('Profile');
  const [armed, setArmed] = useState('');
  const cur = list.find((c) => c.id === sel) || list[0];
  const save = (fn: (l: any[]) => any[]) => {
    app.patchProject(proj.id, (p: any) => ({ ...p, characters: fn(p.characters || []) }));
    app.commit(`${proj.folder}/characters.json`);
  };
  const up = (patch: any) => save((l) => l.map((c) => (c.id === cur.id ? { ...c, ...patch } : c)));
  const upRel = (i: number, patch: any) => up({ rels: cur.rels.map((r: any, k: number) => (k === i ? { ...r, ...patch } : r)) });
  const add = () => {
    const c = mkChar({ name: 'New character', color: Math.floor(Math.random() * 360) });
    save((l) => [...l, c]);
    setSel(c.id);
    setQuery('');
    setRole('All');
    setTab('Profile');
  };
  const remove = () => {
    if (armed !== cur.id) return setArmed(cur.id);
    save((l) => l.filter((c) => c.id !== cur.id).map((c) => ({ ...c, rels: c.rels.filter((r: any) => r.with !== cur.id) })));
    setSel('');
    setArmed('');
  };
  const shown = list.filter((c) => (role === 'All' || c.role === role) && [c.name, c.tr, ...c.aliases].join(' ').toLowerCase().includes(query.toLowerCase()));
  const context = cur
    ? [
        `${cur.name}${cur.tr && cur.tr !== cur.name ? ` (translate as “${cur.tr}”)` : ''} — ${cur.role}${cur.gender ? `, ${cur.gender}` : ''}${cur.age ? `, ${cur.age}` : ''}.`,
        cur.aliases.length && `Also called: ${cur.aliases.join(', ')}.`,
        cur.look && `Appearance: ${cur.look}`,
        cur.personality && `Personality: ${cur.personality}`,
        cur.speech && `Speech style: ${cur.speech}`,
        cur.pronouns && `Pronouns / address: ${cur.pronouns}`,
        cur.bio && `Background: ${cur.bio}`,
        cur.rels.length && `Relationships: ${cur.rels.map((r: any) => `${list.find((c) => c.id === r.with)?.name || '?'} — ${r.rel}`).join('; ')}.`,
        cur.notes && `Notes: ${cur.notes}`,
      ].filter(Boolean).join('\n')
    : '';
  const field = (label: string, key: string, multi = false) => (
    <Fld label={label}>
      {multi ? (
        <textarea className={`${INPUT} min-h-[84px] resize-y`} value={cur[key]} onChange={(e) => up({ [key]: e.target.value })} />
      ) : (
        <input className={INPUT} value={cur[key]} onChange={(e) => up({ [key]: e.target.value })} />
      )}
    </Fld>
  );

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input className={`${INPUT} !w-64`} placeholder="Search characters…" aria-label="Search characters" value={query} onChange={(e) => setQuery(e.target.value)} />
        {['All', ...ROLES.filter((r) => list.some((c) => c.role === r))].map((r) => (
          <button key={r} className={`rounded-full border px-3 py-1 text-xs ${role === r ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-transparent text-text-secondary'}`} onClick={() => setRole(r)}>{r}</button>
        ))}
        <span className="ml-auto"><Btn cls="pri" icon="plus" onClick={add}>Add character</Btn></span>
      </div>
      <div className="mb-4 flex gap-2.5 overflow-x-auto pb-1">
        {shown.map((c) => (
          <button key={c.id} className={`w-[132px] flex-none rounded-2xl border p-3 text-center ${cur?.id === c.id ? 'border-primary bg-primary/10' : 'border-border bg-card-background'}`} onClick={() => setSel(c.id)}>
            <Pic src={c.avatar?.src} hue={c.color} letter={(c.name || '?')[0]} style={{ width: 64, height: 64, borderRadius: '50%', margin: '0 auto' }} />
            <b className="mt-2 block truncate">{c.name || 'Unnamed'}</b>
            <span className="block truncate text-xs text-text-secondary">{c.role}</span>
            <span className="mt-2 block h-1 overflow-hidden rounded-full bg-border"><i className="block h-full bg-primary" style={{ width: `${score(c)}%` }} /></span>
          </button>
        ))}
        {shown.length === 0 && <p className="text-text-secondary">{list.length ? 'No matching characters.' : 'No characters yet. Add the main cast first.'}</p>}
      </div>
      {cur && (
        <div className="grid grid-cols-[minmax(0,1fr)_320px] items-start gap-4">
          <section className="rounded-2xl border border-border bg-card-background p-4">
            <div className="mb-4 flex items-center gap-1">
              {TABS.map((t) => <button key={t} className={`rounded-full border-0 px-3 py-1 ${tab === t ? 'bg-primary/10 text-primary' : 'bg-transparent text-text-secondary'}`} onClick={() => setTab(t)}>{t}</button>)}
              <span className="ml-auto"><Btn cls="sm bad" icon="trash" onClick={remove}>{armed === cur.id ? 'Confirm delete' : 'Delete'}</Btn></span>
            </div>
            {tab === 'Profile' && (
              <>
                <div className="grid grid-cols-2 gap-3">{field('Name (source)', 'name')}{field('Localized name', 'tr')}</div>
                <Fld label="Aliases & nicknames"><TagInput v={cur.aliases} set={(v) => up({ aliases: v })} ph="Type and press Enter" /></Fld>
                <div className="grid grid-cols-3 gap-3">
                  <Fld label="Role"><Sel v={cur.role} set={(v) => up({ role: v })} opts={ROLES} /></Fld>
                  {field('Gender', 'gender')}{field('Age', 'age')}
                </div>
                {field('Appearance', 'look', true)}{field('Background', 'bio', true)}
              </>
            )}
            {tab === 'Voice' && (
              <>
                {field('Personality', 'personality', true)}{field('Speech style', 'speech', true)}{field('Pronouns & forms of address', 'pronouns')}{field('Notes for the translator', 'notes', true)}
                <Fld label="Typeset font"><Sel v={cur.font} set={(v) => up({ font: v })} opts={FONTS} /></Fld>
              </>
            )}
            {tab === 'Relations' && (
              <>
                {cur.rels.map((r: any, i: number) => (
                  <div key={i} className="mb-2 flex items-center gap-2">
                    <select className={`${INPUT} !w-48`} value={r.with} onChange={(e) => upRel(i, { with: e.target.value })}>
                      {list.filter((c) => c.id !== cur.id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <input className={INPUT} placeholder="e.g. childhood friend" value={r.rel} onChange={(e) => upRel(i, { rel: e.target.value })} />
                    <Btn cls="sm bad" icon="trash" onClick={() => up({ rels: cur.rels.filter((_: any, k: number) => k !== i) })}>Remove</Btn>
                  </div>
                ))}
                <Btn cls="sm" icon="plus" disabled={list.length < 2} onClick={() => up({ rels: [...cur.rels, { with: list.find((c) => c.id !== cur.id).id, rel: '' }] })}>Add relationship</Btn>
              </>
            )}
            {tab === 'Images' && (
              <div className="flex flex-wrap items-start gap-3">
                {(['avatar', 'body'] as const).map((key) => (
                  <div key={key} className="w-[132px]">
                    {cur[key]?.src ? <Pic src={cur[key].src} hue={cur.color} style={{ width: 132, height: 132, borderRadius: 12 }} /> : <ImageDrop compact label={key} onAdd={(img) => up({ [key]: img })} />}
                    {cur[key]?.src && <Btn cls="sm" onClick={() => up({ [key]: null })}>Remove {key}</Btn>}
                  </div>
                ))}
                {(cur.refs || []).map((r: any, i: number) => (
                  <div key={i} className="w-[90px]">
                    <Pic src={r.src} hue={cur.color} style={{ width: 90, height: 126, borderRadius: 10 }} />
                    <Btn cls="sm" onClick={() => up({ refs: cur.refs.filter((_: any, k: number) => k !== i) })}>Remove</Btn>
                  </div>
                ))}
                <ImageDrop compact label="Add reference sheet" onAdd={(img) => up({ refs: [...(cur.refs || []), img] })} />
                <Fld label="Accent color"><input type="range" min={0} max={360} value={cur.color} onChange={(e) => up({ color: +e.target.value })} /></Fld>
              </div>
            )}
          </section>
          <aside className="sticky top-0 rounded-2xl border border-border bg-card-background p-4">
            <div className="mb-2 flex items-center justify-between">
              <b>AI context · {score(cur)}%</b>
              <Btn cls="sm" onClick={() => navigator.clipboard.writeText(context)}>Copy</Btn>
            </div>
            <div className="max-h-[420px] overflow-auto whitespace-pre-wrap font-mono text-xs text-text-secondary">{context}</div>
          </aside>
        </div>
      )}
    </div>
  );
}