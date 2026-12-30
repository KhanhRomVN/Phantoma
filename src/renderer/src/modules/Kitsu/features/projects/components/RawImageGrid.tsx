import { useState, type Dispatch, type SetStateAction } from 'react';
import { Icon } from '../../../shared/components/icons/Icon';

export type RawImage = {
  id: string;
  name: string;
  ext: string;
  size: number;
  url: string;
  original?: { url: string; ext: string; size: number };
};

export const fileName = (i: RawImage) => `${i.name.trim()}.${i.ext}`;

const tool =
  'flex h-7 w-7 cursor-pointer items-center justify-center rounded border-0 bg-transparent p-0 text-text-secondary hover:bg-primary/10 hover:text-primary';
const square =
  'flex h-8 w-8 flex-none cursor-pointer items-center justify-center rounded-md border-0 bg-text-secondary/10 p-0 text-text-secondary hover:bg-primary/10 hover:text-primary';
const group = 'flex flex-none items-center rounded-md bg-text-secondary/10 p-0.5';
const SIZES = [
  ['Small', 120, 9],
  ['Medium', 160, 12],
  ['Large', 240, 16],
] as const;

export function RawImageGrid({
  images,
  setImages,
  selected,
  setSelected,
  busy,
  onBack,
  onAdd,
}: {
  images: RawImage[];
  setImages: Dispatch<SetStateAction<RawImage[]>>;
  selected: string[];
  setSelected: Dispatch<SetStateAction<string[]>>;
  busy: boolean;
  onBack: () => void;
  onAdd: () => void;
}) {
  const [tile, setTile] = useState<number>(160);
  const [search, setSearch] = useState('');

  const remove = (ids: string[]) => {
    images.filter((i) => ids.includes(i.id)).forEach((i) => URL.revokeObjectURL(i.url));
    setImages((list) => list.filter((i) => !ids.includes(i.id)));
    setSelected((list) => list.filter((id) => !ids.includes(id)));
  };
  const renumber = () =>
    setImages((list) => list.map((i, k) => ({ ...i, name: String(k + 1).padStart(3, '0') })));
  const sort = () =>
    setImages((list) =>
      [...list].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })),
    );

  const query = search.trim().toLowerCase();
  const visible = images.filter((i) => fileName(i).toLowerCase().includes(query));
  const allOn = visible.length > 0 && visible.every((i) => selected.includes(i.id));
  const toggle = (id: string) =>
    setSelected((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  const toggleAll = () => {
    const ids = visible.map((i) => i.id);
    setSelected((list) =>
      allOn ? list.filter((id) => !ids.includes(id)) : [...new Set([...list, ...ids])],
    );
  };

  return (
    <>
      <div className="sticky -top-3 z-10 -mt-3 flex items-center gap-2 bg-background pb-3 pt-3">
        <button type="button" className={square} title="Back to details" aria-label="Back to details" onClick={onBack} disabled={busy}>
          <Icon n="chevL" s={14} />
        </button>
        <label className="flex h-8 min-w-[160px] flex-1 items-center gap-2 rounded-md bg-text-secondary/10 px-2.5 text-text-secondary focus-within:text-primary">
          <Icon n="search" s={14} />
          <input
            className="min-w-0 flex-1 border-0 bg-transparent text-xs text-text-primary !outline-none"
            aria-label="Search pages"
            placeholder="Search by file name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <span className="text-[11px]">
            {visible.length}/{images.length}
          </span>
        </label>
        <button
          type="button"
          className={`${square} ${allOn ? '!bg-primary/10 !text-primary' : ''}`}
          title={allOn ? 'Clear selection' : 'Select all'}
          aria-label="Select all"
          aria-pressed={allOn}
          onClick={toggleAll}
          disabled={!visible.length}
        >
          <Icon n="check" s={14} />
        </button>
        <div className={group} role="radiogroup" aria-label="Thumbnail size">
          {SIZES.map(([label, width, glyph]) => (
            <button
              key={width}
              type="button"
              role="radio"
              aria-checked={tile === width}
              title={`${label} thumbnails`}
              aria-label={`${label} thumbnails`}
              className={`${tool} ${tile === width ? '!bg-primary/10 !text-primary' : ''}`}
              onClick={() => setTile(width)}
            >
              <Icon n="square" s={glyph} />
            </button>
          ))}
        </div>
        <div className={group}>
          <button type="button" className={tool} title="Sort by name" aria-label="Sort by name" onClick={sort}>
            <Icon n="down" s={14} />
          </button>
          <button type="button" className={tool} title="Reverse order" aria-label="Reverse order" onClick={() => setImages((list) => [...list].reverse())}>
            <Icon n="refresh" s={14} />
          </button>
          <button type="button" className={tool} title="Rename 001, 002…" aria-label="Rename in order" onClick={renumber}>
            <Icon n="list" s={14} />
          </button>
        </div>
        <button type="button" className={square} title="Add images" aria-label="Add images" onClick={onAdd}>
          <Icon n="plus" s={14} />
        </button>
        {selected.length > 0 && (
          <button
            type="button"
            className={`${square} !bg-error/10 !text-error`}
            title={`Delete ${selected.length}`}
            aria-label={`Delete ${selected.length}`}
            onClick={() => remove(selected)}
          >
            <Icon n="trash" s={14} />
          </button>
        )}
      </div>
      {!visible.length && (
        <p className="m-0 py-10 text-center text-xs text-text-secondary">No page matches “{search}”</p>
      )}
      <div
        className="grid gap-3"
        style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${tile}px, 1fr))` }}
      >
        {visible.map((image) => {
          const on = selected.includes(image.id);
          return (
            <button
              type="button"
              key={image.id}
              aria-pressed={on}
              onClick={() => toggle(image.id)}
              className={`block min-w-0 cursor-pointer rounded-lg border border-dashed p-1.5 transition ${on ? 'border-primary bg-primary/10' : 'border-border bg-transparent hover:border-primary/50'}`}
            >
              <img
                src={image.url}
                alt=""
                className="block aspect-[300/430] w-full rounded-md bg-card-background object-contain"
              />
              <span
                className={`mt-1.5 block truncate text-xs ${on ? 'text-primary' : 'text-text-secondary'}`}
                title={fileName(image)}
              >
                {fileName(image)}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}
