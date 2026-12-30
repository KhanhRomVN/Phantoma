import type { ReactNode } from "react";
import { Tooltip } from "@renderer/components/ui/Tooltip";

export const Tip = ({ text, side = "top", children }: { text: ReactNode; side?: "top" | "bottom" | "left" | "right"; children: ReactNode }) => (
  <Tooltip content={text} side={side} className="flex-none [&>div]:flex">{children}</Tooltip>
);
