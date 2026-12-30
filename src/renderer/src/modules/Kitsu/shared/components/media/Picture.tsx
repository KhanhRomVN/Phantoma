import { useState, type CSSProperties, type ReactNode } from "react";

export function Pic({ src, hue = 210, letter = "", style }: { src?: string | null; hue?: number; letter?: ReactNode; style?: CSSProperties }) {
  const [bad, setBad] = useState(false);
  return <div className="grid place-items-center overflow-hidden bg-cover bg-center font-['Bricolage_Grotesque'] text-lg font-bold text-white" style={{ background: `hsl(${hue} 45% 42%)`, ...style }}>{src && !bad ? <img className="block h-full w-full object-cover" src={src} alt="" onError={() => setBad(true)} /> : letter}</div>;
}
