import type { Project, GlossaryItem } from '../../../../shared/types/kitsu.types';
import { mkChapters } from "../..";
import { seedChars } from "../../../translation-context";
import { uid } from "../../../../shared/utils/ids";
import { seedExtras } from "./mock-project-extras.data";

export function seedProjects(): Project[] {
  const mk = (o: Project) => {
    const p = { ...o }; p.volumes = o.volumes; p.chapters = o.chapters; return p;
  };
  const g = (src: string, tgt: string, type: string, note = ""): GlossaryItem => ({ id: uid("g"), src, tgt, type, note });
  const out = [
    mk({ id: "p1", folder: "Lanterns_of_the_Lower_Sky", root: "D:/Manga", name: "Lanterns of the Lower Sky", authors: ["Haruka Mizuno"], links: [{ l: "Author on X", u: "https://x.com/example_mizuno" }, { l: "Publisher page", u: "https://example.jp/lanterns" }], desc: "A lamplighter's apprentice discovers that every lantern in the drowned city keeps a memory — and someone is putting them out.", tags: ["Fantasy", "Mystery", "Seinen"], lang: "ja", target: "vi", dir: "rtl", status: "Ongoing", hue: 188, locked: false,
      volumes: [{ id: "v1", no: 1, title: "The First Flame" }, { id: "v2", no: 2, title: "Tidewater" }],
      covers: [{ id: "cv1", vol: 1, file: "vol01_front.png", hue: 188, primary: true }, { id: "cv2", vol: 2, file: "vol02_front.png", hue: 210, primary: false }, { id: "cv3", vol: 2, file: "vol02_alt.png", hue: 160, primary: false }],
      glossary: [g("灯守", "Người thắp đèn", "term", "Lamplighter"), g("ミオ", "Mio", "character", "Protagonist, 16"), g("下空", "Hạ Không", "place")],
      chapters: mkChapters("p1", 6, 3, [7, 7, 6, 5, 3, 1], 10, ["Ember", "The Wick", "Salt Glass", "Low Tide", "Whisper Oil", "New Moon Market"]) }),
    mk({ id: "p2", folder: "Salt and Rail [KR]", root: "D:/Manga", name: "Salt & Rail", authors: ["Seo Jiwoo", "Han Doyun"], links: [{ l: "Webtoon page", u: "https://example.kr/salt-rail" }], desc: "Two strangers share one night train across a frozen coast, each carrying a parcel they cannot open.", tags: ["Drama", "Slice of life"], lang: "ko", target: "en", dir: "ttb", status: "Completed", hue: 24, locked: true,
      volumes: [{ id: "v1", no: 1, title: "Season 1" }],
      covers: [{ id: "cv1", vol: 1, file: "s1_cover.png", hue: 24, primary: true }],
      glossary: [g("소금길", "Salt Road", "place")],
      chapters: mkChapters("p2", 5, 5, [7, 7, 7, 4, 0], 40, ["Platform 9", "The Parcel", "Frostline", "Night Conductor", "Terminus"]) }),
    mk({ id: "p3", folder: "Mist_Over_Qingshan", root: "E:/Scans", name: "Mist Over Qingshan", authors: ["Lin Wanqing"], links: [], desc: "A retired sword saint trades blades for tea — until the mountain mist begins to whisper names.", tags: ["Wuxia", "Comedy"], lang: "zh", target: "vi", dir: "ltr", status: "Ongoing", hue: 140, locked: false,
      volumes: [{ id: "v1", no: 1, title: "Tea & Steel" }],
      covers: [{ id: "cv1", vol: 1, file: "cover_a.png", hue: 140, primary: true }],
      glossary: [], chapters: mkChapters("p3", 3, 3, [3, 1, 0], 70, ["Morning Brew", "The Whispering Mist", ""]) }),
    mk({ id: "p4", folder: "Stray_Clockwork", root: "D:/Manga", name: "Stray Clockwork", authors: ["M. Okonkwo"], links: [{ l: "Author site", u: "https://example.com/stray" }], desc: "An automaton repair shop in a city that forgot how to build new ones.", tags: ["Sci-fi", "Slice of life"], lang: "en", target: "vi", dir: "ltr", status: "Hiatus", hue: 268, locked: false,
      volumes: [{ id: "v1", no: 1, title: "Gears" }],
      covers: [{ id: "cv1", vol: 1, file: "front.png", hue: 268, primary: true }],
      glossary: [], chapters: mkChapters("p4", 2, 2, [2, 0], 90, ["Spring Tension", "Overtime"]) }),
  ];
  const C = seedChars(); out.forEach((p, i) => (p.characters = C[i])); seedExtras(out);
  return out;
}
