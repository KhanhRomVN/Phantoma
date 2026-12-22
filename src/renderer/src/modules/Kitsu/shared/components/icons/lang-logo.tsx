import { CN, DE, ES, FR, GB, ID, JP, KR, PT, RU, TH, VN } from "country-flag-icons/react/3x2";

const FLAGS = { ja: JP, ko: KR, zh: CN, en: GB, vi: VN, es: ES, fr: FR, id: ID, th: TH, pt: PT, ru: RU, de: DE };

export const LangLogo = ({ code }: { code: string }) => {
  const Flag = FLAGS[code as keyof typeof FLAGS];
  return Flag ? <Flag aria-hidden className="h-3.5 w-[21px] flex-none rounded-[2px]" /> : <span aria-hidden>{code.toUpperCase()}</span>;
};
