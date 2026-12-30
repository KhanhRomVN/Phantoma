import { useState } from "react";

export function Cover({ p, cv, outline = false }: { p: any; cv: any; outline?: any }) {
  const h = cv?.hue ?? p.hue, [bad, setBad] = useState(false);
  if (cv?.src && !bad) return <img src={cv.src} alt={`${p.name} cover`} onError={() => setBad(true)} style={{ width: "100%", aspectRatio: "300/430", objectFit: "cover", display: "block" }} />;
  if (outline) return <div className="h-full w-full rounded-[4px] outline-dashed outline-1 -outline-offset-1 outline-text-secondary/50" role="img" aria-label={`${p.name} has no cover`} />;
  return (<svg viewBox="0 0 300 430" style={{ width: "100%", display: "block" }} role="img" aria-label={`${p.name} cover`}><rect width="300" height="430" fill={`hsl(${h} 42% 40%)`} /></svg>);
}
