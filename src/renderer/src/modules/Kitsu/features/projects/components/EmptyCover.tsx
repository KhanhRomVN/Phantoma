import type { KitsuApp, Project } from '../../../shared/types/kitsu.types';
import { Icon } from '../../../shared/components/icons/Icon';
import { useCoverUpload } from './CoverUpload';

export function EmptyCover({ app, proj }: { app: KitsuApp; proj: Project }) {
  const { pick, dialog } = useCoverUpload(app, proj);
  return (
    <>
      <button
        type="button"
        aria-label={`Choose a cover for ${proj.name}`}
        onClick={pick}
        className="group relative flex h-full w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-0 bg-text-secondary/5 p-3 text-center text-text-secondary transition hover:bg-primary/10 hover:text-primary focus-visible:text-primary"
      >
        <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
          <rect
            x="1.5"
            y="1.5"
            rx="8"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeDasharray="10 9"
            className="opacity-60 group-hover:opacity-100"
            style={{ width: 'calc(100% - 3px)', height: 'calc(100% - 3px)' }}
          />
        </svg>
        <Icon n="image" s={28} />
        <b className="text-[13px]">Click to choose an image</b>
      </button>
      {dialog}
    </>
  );
}