import type { ReactNode } from "react";
import { Dropdown, DropdownContent, DropdownItem, DropdownTrigger } from "@renderer/components/ui/Dropdown";
import { Icon } from "../icons/icon";

type DdProps<V extends string> = { icon?: string; label: ReactNode; value: V; options: readonly (readonly [V, ReactNode, ReactNode?])[]; onChange: (v: V) => void; right?: boolean };

export function Dd<V extends string>({ icon, label, value, options, onChange, right }: DdProps<V>) {
  const cur = options.find(([v]) => v === value);
  return (
    <Dropdown align={right ? "end" : "start"}>
      <DropdownTrigger>
        <button type="button" className="inline-flex h-[34px] items-center gap-[7px] whitespace-nowrap rounded-lg border border-transparent bg-card-background px-[9px] py-[3px] text-[12.5px] transition hover:text-primary [.wz_&]:w-full [.wz_&]:justify-between [.wz_&]:bg-input-background">{icon && <Icon n={icon} s={14} />}<span className="text-text-secondary empty:hidden">{label}</span><b className="font-semibold [.wz_&]:mr-auto">{cur?.[1]}</b><Icon n="caret" s={12} /></button>
      </DropdownTrigger>
      <DropdownContent className="max-h-[260px] overflow-y-auto">
        {options.map(([v, t, s]) => (
          <DropdownItem key={v} onClick={() => onChange(v)} className={`justify-between ${s ? "h-auto py-1.5" : ""} ${v === value ? "text-primary font-semibold" : ""}`}>
            <span>{t}{s && <small className="block text-text-secondary">{s}</small>}</span>{v === value && <Icon n="check" s={14} />}
          </DropdownItem>
        ))}
      </DropdownContent>
    </Dropdown>
  );
}
