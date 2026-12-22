import type { Project } from '../../../shared/types/kitsu.types';
export const rawNew = (p: Project) => (p.inbox || []).filter((i) => i.status === "new").length;
