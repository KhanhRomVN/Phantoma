import type { ButtonHTMLAttributes } from "react";
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { icon?: string; cls?: string };
import { Button } from "@renderer/components/ui/Button";
import { Icon } from "../icons/icon";

const look = (has: (k: string) => boolean) => {
  if (has("pri")) return "bg-primary border-primary text-text-foreground font-semibold hover:opacity-90";
  if (has("ai")) return "bg-primary/10 border-primary text-primary";
  if (has("on")) return "bg-primary/10 border-transparent text-primary";
  if (has("soft")) return "bg-text-secondary/10 border-transparent text-text-secondary hover:bg-text-secondary/20";
  const color = has("bad") ? "text-error" : has("ghost") ? "text-text-secondary" : "text-text-primary";
  return has("ghost")
    ? `${color} border-transparent bg-transparent hover:bg-primary/10 hover:text-primary`
    : `${color} border-border bg-card-background hover:border-primary hover:text-primary`;
};

export const Btn = ({ icon, children, cls = "", className = "", ...r }: BtnProps) => {
  const names = cls.split(" ");
  const has = (k: string) => names.includes(k);
  const size = has("sm") ? "px-[9px] py-[3px] text-[12.5px]" : "px-3 py-1.5";
  return (<Button className={`whitespace-nowrap border ${size} ${look(has)} ${cls} ${className}`} {...r}>{icon && <Icon n={icon} s={15} />}{children}</Button>);
};
