import { kitsuApi } from '@renderer/modules/Kitsu/kitsu.api';
import type { KitsuApp, Project } from '../../../shared/types/kitsu.types';
import { Icon } from '../../../shared/components/icons/Icon';
import { TabHeader } from '../../../shared/components/layout/TabHeader';
import { Cover } from './Cover';
import { reloadCovers, useCoverUpload } from './CoverUpload';

const iconButton =
  'cursor-pointer rounded-md border-0 bg-transparent p-1.5 hover:bg-text-secondary/10';

export function CoversTab({ app, proj }: { app: KitsuApp; proj: Project }) {
  const { pick, dialog } = useCoverUpload(app, proj);

  const change = async (request: () => Promise<unknown>) => {
    try {
      await request();
      await reloadCovers(app, proj);
    } catch (error) {
      console.error('[CoversTab] update cover failed', proj.id, error);
      app.toast(`Cannot update cover: ${(error as Error).message}`, 'bad');
    }
  };

  return (
    <div>
      <TabHeader
        title="Covers"
        desc="Pick the artwork for each volume."
        hint="The starred cover is shown in the library."
      />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-5">
        {proj.covers.map((cv) => (
          <div key={cv.id}>
            <div className="overflow-hidden rounded-lg">
              <Cover p={proj} cv={cv} />
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <b>Vol. {cv.vol}</b>
                <div className="truncate text-xs text-text-secondary">
                  {proj.volumes.find((v) => v.no === cv.vol)?.title || cv.file}
                </div>
              </div>
              <div className="flex gap-0.5">
                <button
                  type="button"
                  className={`${iconButton} ${cv.primary ? 'text-warn' : 'text-text-secondary'}`}
                  aria-label="Set as primary"
                  onClick={() => change(() => kitsuApi.covers.setPrimary(proj.id, cv.vol))}
                >
                  <Icon n="star" s={15} />
                </button>
                <button
                  type="button"
                  className={`${iconButton} text-error`}
                  aria-label="Remove cover"
                  onClick={() => change(() => kitsuApi.covers.remove(proj.id, cv.vol))}
                >
                  <Icon n="trash" s={15} />
                </button>
              </div>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={pick}
          className="flex aspect-[300/430] w-full cursor-pointer flex-col items-center justify-center gap-2 self-start rounded-lg border-2 border-dashed border-text-secondary/40 bg-text-secondary/5 p-3 text-text-secondary transition hover:border-primary hover:bg-primary/10 hover:text-primary"
        >
          <Icon n="image" s={30} />
          <b className="text-[13px]">Click to choose an image</b>
        </button>
      </div>
      {dialog}
    </div>
  );
}