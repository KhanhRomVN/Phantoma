import { kitsuApi } from '@renderer/api/kitsu.api';
import type { Chapter, Page, Project } from '../../../shared/types/kitsu.types';

const imageSize = (src: string) =>
  new Promise<number[]>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve([img.naturalWidth, img.naturalHeight]);
    img.onerror = () => reject(new Error('Cannot decode page image'));
    img.src = src;
  });

export async function loadPages(ch: Chapter, proj: Project): Promise<Page[]> {
  let list = await kitsuApi.pages.list(proj.id, ch.id);
  if (!list.length) list = await kitsuApi.pages.importRaw(proj.id, ch.id);
  return Promise.all(
    list.map(async (p, i): Promise<Page> => {
      const { dataUrl } = await kitsuApi.pages.image(proj.id, ch.id, p.id);
      // ASSUMED: server region coordinates use the same 0-100 x 0-141 space as the canvas
      return {
        id: p.id,
        no: i + 1,
        image: dataUrl,
        src: await imageSize(dataUrl),
        issues: [],
        bubbles: p.regions.map((r) => ({ id: r.id, order: r.order, type: r.type, x: r.x, y: r.y, w: r.width, h: r.height, si: 0, src: r.sourceText, tr: r.translatedText, conf: r.confidence, flag: r.flag, panel: 0, spk: r.speakerId || '' })),
        sfx: p.soundEffects.map((s) => ({ id: s.id, x: s.x, y: s.y, w: s.width, h: s.height, si: 0, kind: s.kind, cleaned: s.cleaned })),
        strokes: [],
        layers: [],
        reviewed: p.reviewed,
        clean: 'none',
        versions: [],
        seed: 0,
        hue: proj.hue,
        tpl: 0,
        lang: proj.lang,
      };
    }),
  );
}