export const SRC = {
  ja: ["そんなはずはない", "行くぞ！", "…誰だ？", "待ってくれ", "灯りが消える前に", "信じてくれ", "まだ終わっていない"],
  ko: ["그럴 리가 없어", "가자!", "…누구야?", "잠깐만", "불이 꺼지기 전에", "나를 믿어줘", "아직 끝나지 않았어"],
  zh: ["不可能", "走吧！", "…是谁？", "等等", "灯灭之前", "相信我", "还没结束"],
  en: ["That can't be right", "Let's go!", "...Who's there?", "Wait for me", "Before the lamps die", "Trust me", "It isn't over"],
};

export const TR = {
  vi: ["Không thể nào.", "Đi thôi!", "...Ai đó?", "Đợi tôi với.", "Trước khi đèn tắt.", "Hãy tin tôi.", "Vẫn chưa kết thúc."],
  en: ["That can't be.", "Let's go!", "...Who's there?", "Wait for me.", "Before the lamps go out.", "Trust me.", "It's not over yet."],
};

export const trTable = (l: string) => TR[l as keyof typeof TR] || TR.en, sfxTable = (l: string) => SFXT[l as keyof typeof SFXT] || SFXT.en;

export const SFXS = { ja: ["ゴゴゴ", "ドン"], ko: ["쿵", "두근"], zh: ["轰", "咚"], en: ["BOOM", "THUD"] };

export const SFXT = { vi: ["RẦM", "BỊCH"], en: ["RUMBLE", "THUD"] };
