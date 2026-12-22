import type { KitsuApp } from '../../shared/types/kitsu.types';
import { Icon } from "../../shared/components/icons/icon";
import { CrumbMenu } from "./crumb-menu";

export function BellMenu({ app }: { app: KitsuApp }) {
  const items = app.db.flatMap((p) => (p.inbox || []).filter((i) => i.status === "new").map((i) => ({ p, i }))), n = items.length;
  return (
    <CrumbMenu right trigger={<button className="relative grid h-8 w-8 place-items-center rounded-lg border-0 bg-transparent text-text-secondary hover:bg-primary/10 hover:text-primary" aria-label={`${n} new raw sets`}><Icon n="bell" s={18} />{n > 0 && <span className="absolute right-0 top-px rounded-[9px] bg-warn px-[5px] text-[10px] font-bold text-white">{n}</span>}</button>}>
      {(close) => (<>
        <p className="m-0 mb-2 px-1.5 pt-1 text-[11.5px] font-semibold tracking-wide text-text-secondary">New raws</p>
        {n === 0 && <div className="grid place-items-center gap-2 p-5 text-center text-text-secondary">No new raws. All sources are up to date.</div>}
        {items.map(({ p, i }) => (<button key={p.id + i.id} className="flex w-full items-center gap-2.5 rounded-lg border-0 bg-transparent px-[9px] py-[7px] text-left text-text-primary hover:bg-primary/10" onClick={() => { close(); app.go({ view: "project", pid: p.id, tab: "sources" }); }}><span className="inline-flex items-center rounded-full border border-warn/45 bg-card-hover px-[9px] py-px text-xs text-warn">new</span><div className="min-w-0 flex-1"><b className="block truncate font-semibold">{i.name}</b><small className="text-[11.5px] text-text-secondary">{p.name} · {i.files} files · {i.at}</small></div></button>))}
        <div className="mt-1.5 border-t border-border pt-1.5"><button className="flex w-full items-center gap-2.5 rounded-lg border-0 bg-transparent px-[9px] py-[7px] text-left text-text-primary hover:bg-primary/10" onClick={() => { app.scanAll(); }}><Icon n="refresh" s={15} />Scan all sources now</button></div>
      </>)}
    </CrumbMenu>
  );
}
