import { useRef, useState, type ClipboardEvent, type DragEvent } from "react";
import { Btn } from "../buttons/btn";
import { Icon } from "../icons/icon";

type ImageDropProps = { onAdd: (img: { src: string; name: string; remote?: boolean }) => void; label?: string; compact?: boolean };

export function ImageDrop({ onAdd, label = "Drop an image", compact }: ImageDropProps) {
  const [url, setUrl] = useState(""), [over, setOver] = useState(false), [busy, setBusy] = useState(false), inp = useRef<HTMLInputElement>(null);
  const fromFile = (f: File) => { if (f && f.type.startsWith("image/")) onAdd({ src: URL.createObjectURL(f), name: f.name }); };
  const fromUrl = (u: string) => { u = (u || "").trim(); if (!/^https?:\/\//i.test(u)) return; setBusy(true); setTimeout(() => { onAdd({ src: u, name: decodeURIComponent(u.split("/").pop()!.split("?")[0]) || "image.png", remote: true }); setBusy(false); setUrl(""); }, 700); };
  const paste = (e: ClipboardEvent) => { const fs = [...(e.clipboardData?.files || [])]; if (fs.length) { e.preventDefault(); fs.forEach(fromFile); return; } const t = e.clipboardData?.getData("text"); if (t && /^https?:/i.test(t)) { e.preventDefault(); fromUrl(t); } };
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); [...e.dataTransfer.files].forEach(fromFile); const u = e.dataTransfer.getData("text/uri-list"); u && fromUrl(u); };
  return (
    <div className={`flex cursor-pointer items-center justify-center rounded-[14px] border-2 border-dashed outline-none transition hover:border-primary hover:bg-primary/10 hover:text-primary focus-visible:border-primary ${over ? "border-primary bg-primary/10 text-primary" : "border-border bg-transparent text-text-secondary"} ${compact ? "min-h-0 flex-row gap-2.5 p-3 text-left" : "min-h-[210px] flex-col gap-2 p-[18px] text-center"} [.chimgs_&]:min-h-0 [.chimgs_&]:p-2.5`} tabIndex={0} role="button" aria-label={label} onPaste={paste} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop} onClick={() => inp.current?.click()} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inp.current?.click()}>
      <Icon n="image" s={compact ? 20 : 26} /><div><b className="font-semibold text-text-primary">{label}</b><br /><span className="text-xs">Drag & drop · click to browse · Ctrl+V to paste</span></div>
      <div className={`w-full items-center gap-2.5 ${compact ? "hidden" : "flex"}`} onClick={(e) => e.stopPropagation()}><input className="w-full rounded-lg border border-transparent bg-card-background px-2.5 py-1.5 !outline-none" placeholder="…or paste an image URL" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === "Enter" && fromUrl(url)} aria-label="Image URL" /><Btn cls="sm" onClick={() => fromUrl(url)} disabled={busy || !url}>{busy ? "Saving…" : "Fetch"}</Btn></div>
      <input ref={inp} type="file" accept="image/*" multiple hidden onChange={(e) => { [...(e.target.files || [])].forEach(fromFile); e.target.value = ""; }} />
    </div>
  );
}
