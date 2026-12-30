import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

const GAP = 8;
// ASSUMED: chỗ chừa cho badge gộp, đủ cho "Other 99.9%"
const MORE_WIDTH = 100;

interface OneLineProps<T> {
  items: T[];
  render: (item: T, index: number) => ReactNode;
  renderMore: (hidden: T[]) => ReactNode;
}

export function OneLine<T>({ items, render, renderMore }: OneLineProps<T>) {
  const boxRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLUListElement>(null);
  const [count, setCount] = useState(items.length);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const measure = measureRef.current;
    if (!box || !measure) return;
    const fit = () => {
      const widths = Array.from(measure.children, (el) => (el as HTMLElement).offsetWidth);
      const total = widths.reduce((sum, w) => sum + w + GAP, -GAP);
      let next = widths.length;
      if (total > box.clientWidth) {
        let used = MORE_WIDTH;
        next = 0;
        while (next < widths.length && used + widths[next] + GAP <= box.clientWidth) {
          used += widths[next] + GAP;
          next++;
        }
      }
      setCount(next);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  });

  const list = (shown: T[]) =>
    shown.map((item, i) => <Fragment key={i}>{render(item, i)}</Fragment>);

  return (
    <div ref={boxRef} className="relative min-w-0 overflow-hidden">
      <ul ref={measureRef} aria-hidden="true" className="invisible absolute flex w-max gap-2">
        {list(items)}
      </ul>
      <ul className="flex gap-2 whitespace-nowrap">
        {list(items.slice(0, count))}
        {count < items.length && renderMore(items.slice(count))}
      </ul>
    </div>
  );
}