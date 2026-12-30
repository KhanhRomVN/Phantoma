import { useEffect, useState, type ReactNode, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { Btn } from '../../../shared/components/buttons/Btn';
import { Seg } from '../../../shared/components/inputs/Segmented';
import { convertImage, loadImage, type ConvertOptions } from '../utils/image-process.util';
import { fileName, type RawImage } from './RawImageGrid';

type Props = {
  no: number;
  vol: number;
  images: RawImage[];
  selected: string[];
  setImages: Dispatch<SetStateAction<RawImage[]>>;
  setSelected: Dispatch<SetStateAction<string[]>>;
  broken: string[];
  setBroken: (ids: string[]) => void;
  urls: MutableRefObject<string[]>;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  onError: (message: string) => void;
  footer: ReactNode;
};

const tile = 'rounded-md border-0 bg-text-secondary/10 p-2';
const title = 'm-0 mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-text-secondary';
const input =
  'h-8 w-full min-w-0 rounded-md border border-transparent bg-text-secondary/10 px-2 text-xs !outline-none focus:border-primary';
const link = 'cursor-pointer border-0 bg-transparent p-0 text-xs text-primary hover:underline';
const PRESETS = [
  ['Number', '{n}'],
  ['Chapter', 'c{ch}_{n}'],
  ['Keep', '{name}'],
] as const;
const TOKENS = [
  ['{n}', 'Number'],
  ['{ch}', 'Chapter'],
  ['{vol}', 'Volume'],
  ['{name}', 'Name'],
] as const;

export function ImageProcessPanel(props: Props) {
  const { no, vol, images, selected, setImages, setSelected, broken, setBroken, urls, busy } = props;
  const [widths, setWidths] = useState<Record<string, number>>({});
  const [pattern, setPattern] = useState('{n}');
  const [start, setStart] = useState(1);
  const [digits, setDigits] = useState(3);
  const [format, setFormat] = useState<ConvertOptions['format']>('keep');
  const [maxWidth, setMaxWidth] = useState(0);
  const targets = selected.length ? images.filter((i) => selected.includes(i.id)) : images;
  const scanKey = images.map((i) => i.url).join('|');

  useEffect(() => {
    let stale = false;
    Promise.all(
      images.map(async (i) => {
        try {
          return [i.id, (await loadImage(i.url)).naturalWidth] as const;
        } catch {
          return [i.id, 0] as const;
        }
      }),
    ).then((found) => {
      if (stale) return;
      setWidths(Object.fromEntries(found));
      setBroken(found.filter(([, width]) => !width).map(([id]) => id));
    });
    return () => {
      stale = true;
    };
  }, [scanKey]);

  const extensions = Object.entries(
    images.reduce<Record<string, string[]>>((all, i) => {
      (all[i.ext] ??= []).push(i.id);
      return all;
    }, {}),
  ).sort((a, b) => b[1].length - a[1].length);
  const sizes = new Set(Object.values(widths).filter(Boolean));
  const unreadable = images.filter((i) => broken.includes(i.id));

  const nameFor = (image: RawImage, index: number) =>
    pattern
      .replaceAll('{n}', String(start + index).padStart(digits, '0'))
      .replaceAll('{ch}', String(no))
      .replaceAll('{vol}', String(vol))
      .replaceAll('{name}', image.name)
      .replace(/[\\/:*?"<>|]/g, '');
  const rename = () => {
    const next = new Map(targets.map((i, k) => [i.id, nameFor(i, k)]));
    setImages((list) => list.map((i) => ({ ...i, name: next.get(i.id) ?? i.name })));
  };

  const pending = targets.filter(
    (i) =>
      !broken.includes(i.id) &&
      ((format !== 'keep' && i.ext !== format) || (maxWidth > 0 && widths[i.id] > maxWidth)),
  );
  const convert = async () => {
    props.setBusy(true);
    let failed = 0;
    for (const image of pending) {
      const base = image.original ?? { url: image.url, ext: image.ext, size: image.size };
      try {
        const result = await convertImage(base.url, image.ext, { format, maxWidth });
        const url = URL.createObjectURL(result.blob);
        urls.current.push(url);
        setImages((list) =>
          list.map((i) =>
            i.id === image.id
              ? { ...i, url, ext: result.ext, size: result.blob.size, original: base }
              : i,
          ),
        );
      } catch (error) {
        failed++;
        console.error('[ImageProcess] convert failed', image.id, error);
      }
    }
    props.setBusy(false);
    if (failed) props.onError(`${failed} files could not be converted`);
  };

  const changed = targets.filter((i) => i.original);
  const restore = () =>
    setImages((list) =>
      list.map((i) =>
        i.original && changed.some((c) => c.id === i.id)
          ? { ...i, ...i.original, original: undefined }
          : i,
      ),
    );
  const removeBroken = () => {
    setImages((list) => list.filter((i) => !broken.includes(i.id)));
    setSelected((list) => list.filter((id) => !broken.includes(id)));
    setBroken([]);
  };

  const healthy = !unreadable.length && extensions.length <= 1 && sizes.size <= 1;
  const stats = [
    ['Formats', extensions.length, extensions.length > 1],
    ['Widths', sizes.size, sizes.size > 1],
    ['Broken', unreadable.length, unreadable.length > 0],
  ] as const;

  const card = 'flex flex-col gap-2.5 rounded-xl border border-dashed border-border p-3';

  return (
    <aside className="flex h-full min-h-0 w-[360px] flex-none flex-col border-0 border-l border-dashed border-border text-xs">
      <div className="flex flex-none items-center justify-between px-4 py-3">
        <b className="text-[13px]">File tools</b>
        {selected.length ? (
          <button type="button" className={link} onClick={() => setSelected([])}>
            {targets.length} selected · clear
          </button>
        ) : (
          <span className="text-text-secondary">Applies to all {targets.length}</span>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-3">
        <section className={card}>
          <b className={healthy ? 'text-success' : 'text-warn'}>{healthy ? '● Files look consistent' : '● Needs a look'}</b>
          <div className="grid grid-cols-3 gap-2">
            {stats.map(([label, value, bad]) => (
              <div key={label} className={`${tile} text-center`}>
                <b className={`block text-base ${bad ? 'text-warn' : 'text-text-primary'}`}>{value}</b>
                <span className="text-text-secondary">{label}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {extensions.map(([ext, ids]) => (
              <button key={ext} type="button" onClick={() => setSelected(ids)} className="cursor-pointer rounded-full border-0 bg-primary/10 px-2.5 py-1 text-xs text-primary">
                .{ext} · {ids.length}
              </button>
            ))}
          </div>
          {unreadable.length > 0 && (
            <button type="button" className={`${link} !text-error`} onClick={removeBroken}>
              Remove {unreadable.length} unreadable files
            </button>
          )}
        </section>
        <section className={card}>
          <p className={`${title} !mb-0`}>Rename</p>
          <div className="grid grid-cols-3 gap-2">
            {PRESETS.map(([label, value]) => (
              <button key={label} type="button" onClick={() => setPattern(value)} className={`${tile} cursor-pointer text-xs ${pattern === value ? '!bg-primary/10 !text-primary' : 'text-text-secondary'}`}>
                {label}
              </button>
            ))}
          </div>
          <input className={input} aria-label="Name pattern" value={pattern} onChange={(e) => setPattern(e.target.value)} />
          <div className="flex flex-wrap gap-1.5">
            {TOKENS.map(([token, label]) => (
              <button key={token} type="button" className={link} onClick={() => setPattern((p) => p + token)}>
                + {label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 text-text-secondary">
            <label>
              Start at
              <input className={input} inputMode="numeric" value={start} onChange={(e) => setStart(+e.target.value.replace(/\D/g, ''))} />
            </label>
            <label>
              Digits
              <input className={input} inputMode="numeric" value={digits} onChange={(e) => setDigits(Math.min(6, Math.max(1, +e.target.value.slice(-1) || 1)))} />
            </label>
          </div>
          {targets[0] && (
            <span className="truncate text-text-secondary">
              {fileName(targets[0])} → <b className="text-primary">{`${nameFor(targets[0], 0)}.${targets[0].ext}`}</b>
            </span>
          )}
          <Btn cls="on" className="justify-center" onClick={rename} disabled={busy || !targets.length || !pattern.trim()}>
            Rename {targets.length} files
          </Btn>
        </section>
        <section className={card}>
          <p className={`${title} !mb-0`}>Convert</p>
          <Seg v={format} set={setFormat} opts={[['keep', 'Keep'], ['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']]} />
          <span className="text-text-secondary">Max width</span>
          <Seg v={maxWidth} set={setMaxWidth} opts={[[0, 'Full'], [1600, '1600'], [1200, '1200'], [800, '800']]} />
          {changed.length > 0 && (
            <button type="button" className={link} onClick={restore} disabled={busy}>
              Restore {changed.length} originals
            </button>
          )}
          <Btn cls="on" className="justify-center" onClick={convert} disabled={busy || !pending.length}>
            {busy ? 'Converting…' : `Convert ${pending.length} files`}
          </Btn>
        </section>
      </div>
      {props.footer}
    </aside>
  );
}
