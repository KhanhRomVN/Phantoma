import type { Project } from '../../../shared/types/kitsu.types';
import { chProg } from "..";

export const projProg = (p: Project) => (p.chapters.length ? Math.round(p.chapters.reduce((a, c) => a + chProg(c), 0) / p.chapters.length) : 0);
