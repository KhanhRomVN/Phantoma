import { Btn } from "../../../shared/components/buttons/btn";
import { Icon } from "../../../shared/components/icons/icon";
import { stageOf } from "../utils/stage-progress.util";

export const StaleNote = ({ S, k }: { S: any; k: any }) => S.ch.stages[k].s === "stale" ? (
  <div className="mb-3 flex gap-2.5 rounded-r-[9px] border-l-[3px] border-warn bg-warn/10 px-3 py-2.5 text-[13px]"><Icon n="alert" /><div className="flex-1">An earlier stage was re-run after {stageOf(k).n} finished. Its output may no longer line up.</div><Btn cls="sm" onClick={() => S.patchStage(k, { s: "done", p: 100 })}>Mark up to date</Btn></div>
) : null;
