import type { ReactNode } from "react";

export const Fld = ({ label, children }: { label: ReactNode; children?: ReactNode }) => (<div className="mb-3 flex flex-col gap-[5px]"><label className="text-[12.5px] text-text-secondary">{label}</label>{children}</div>);
