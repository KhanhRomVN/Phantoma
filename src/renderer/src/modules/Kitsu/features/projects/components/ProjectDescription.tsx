import { useState } from "react";

export function Desc({ text, onAdd }: { text: any; onAdd?: () => void }) {
  const [open, setOpen] = useState(false);
  if (!text) return (<button type="button" onClick={onAdd} className="my-3 w-full max-w-[760px] cursor-pointer rounded-lg border border-dashed border-text-secondary/40 bg-transparent px-3 py-3 text-left text-[13px] text-text-secondary transition hover:border-primary hover:bg-primary/10 hover:text-primary">No description yet. Click to add one.</button>);
  return (<div className="my-3 max-w-[760px]"><p className={`m-0 whitespace-pre-line ${open ? "" : "line-clamp-4"}`}>{text}</p><button className="border-0 bg-transparent px-0 py-0.5 text-[12.5px] text-primary" onClick={() => setOpen(!open)}>{open ? "Show less" : `Show more · ${text.split(/\s+/).length} words`}</button></div>);
}
