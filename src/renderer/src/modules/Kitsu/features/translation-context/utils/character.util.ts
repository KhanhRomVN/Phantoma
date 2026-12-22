import type { Character } from '../../../shared/types/kitsu.types';
import { uid } from "../../../shared/utils/ids";

export const mkChar = (o: Partial<Character>): Character => ({ id: uid("ch"), name: "", tr: "", aliases: [], role: "Supporting", gender: "", age: "", look: "", personality: "", speech: "", pronouns: "", bio: "", notes: "", rels: [], color: 210, font: "Comic Neue", ...o });
