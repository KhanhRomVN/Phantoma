import { useState } from "react";

export function Desc({ text }: { text: any }) {
  const [open, setOpen] = useState(false);
  if (!text) return <p className="text-text-secondary">No description yet.</p>;
  return (<div className="my-3 max-w-[760px]"><p className={`m-0 whitespace-pre-line ${open ? "" : "line-clamp-4"}`}>{text}</p><button className="border-0 bg-transparent px-0 py-0.5 text-[12.5px] text-primary" onClick={() => setOpen(!open)}>{open ? "Show less" : `Show more · ${text.split(/\s+/).length} words`}</button></div>);
}
