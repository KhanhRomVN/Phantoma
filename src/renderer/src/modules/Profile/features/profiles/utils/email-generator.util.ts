export type CountryCode = 'US' | 'GB' | 'CA' | 'AU' | 'DE' | 'FR' | 'VN' | 'IN' | 'JP' | 'BR';

interface CountryConfig {
  code: CountryCode;
  name: string;
  first: string[];
  last: string[];
  patterns: ((f: string, l: string) => string)[];
}

const rnd = (n: number): number => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const pick = <T,>(items: T[]): T => items[rnd(items.length)];
const digits = (n: number): string => Array.from({ length: n }, () => rnd(10)).join('');
const year = (): string => String(1975 + rnd(30));
const shortYear = (): string => String(75 + rnd(30)).slice(-2).padStart(2, '0');
const ddmm = (): string => `${String(1 + rnd(28)).padStart(2, '0')}${String(1 + rnd(12)).padStart(2, '0')}`;

export const COUNTRIES: CountryConfig[] = [
  {
    code: 'US',
    name: 'United States',
    first: ['james', 'michael', 'robert', 'emily', 'jessica', 'daniel', 'olivia', 'ethan', 'sophia', 'matthew', 'ashley', 'brandon'],
    last: ['smith', 'johnson', 'williams', 'brown', 'miller', 'davis', 'wilson', 'anderson', 'taylor', 'moore', 'clark', 'walker'],
    patterns: [
      (f, l) => `${f}.${l}${digits(2)}`,
      (f, l) => `${f}${l}${digits(3)}`,
      (f, l) => `${f[0]}${l}${year()}`,
    ],
  },
  {
    code: 'GB',
    name: 'United Kingdom',
    first: ['oliver', 'harry', 'george', 'amelia', 'charlotte', 'jack', 'isla', 'thomas', 'poppy', 'william', 'freya', 'archie'],
    last: ['jones', 'taylor', 'evans', 'thomas', 'roberts', 'walker', 'wright', 'robinson', 'thompson', 'white', 'hughes', 'edwards'],
    patterns: [
      (f, l) => `${f}.${l}${digits(2)}`,
      (f, l) => `${f[0]}.${l}${digits(3)}`,
      (f, l) => `${l}${f}${shortYear()}`,
    ],
  },
  {
    code: 'CA',
    name: 'Canada',
    first: ['liam', 'noah', 'emma', 'lucas', 'mia', 'benjamin', 'chloe', 'logan', 'ava', 'jacob', 'zoe', 'nathan'],
    last: ['tremblay', 'campbell', 'stewart', 'murphy', 'bouchard', 'gagnon', 'roy', 'macdonald', 'fraser', 'gauthier', 'morin', 'lavoie'],
    patterns: [
      (f, l) => `${f}${l}${digits(2)}`,
      (f, l) => `${f}.${l}.${digits(3)}`,
      (f, l) => `${f}${l[0]}${year()}`,
    ],
  },
  {
    code: 'AU',
    name: 'Australia',
    first: ['jack', 'mason', 'charlie', 'grace', 'lily', 'riley', 'hayden', 'mitchell', 'matilda', 'tyler', 'ruby', 'cooper'],
    last: ['kelly', 'ryan', 'mitchell', 'carter', 'bennett', 'hill', 'foster', 'reid', 'webb', 'powell', 'barnes', 'stone'],
    patterns: [
      (f, l) => `${f}.${l}${digits(2)}`,
      (f, l) => `${l}${f[0]}${digits(4)}`,
      (f, l) => `${f}${l}${shortYear()}`,
    ],
  },
  {
    code: 'DE',
    name: 'Germany',
    first: ['lukas', 'felix', 'jonas', 'leon', 'anna', 'lena', 'moritz', 'sophie', 'maximilian', 'hannah', 'tobias', 'julia'],
    last: ['mueller', 'schmidt', 'schneider', 'fischer', 'weber', 'meyer', 'wagner', 'becker', 'hoffmann', 'koch', 'richter', 'klein'],
    patterns: [
      (f, l) => `${f}.${l}${digits(2)}`,
      (f, l) => `${l}.${f}${shortYear()}`,
      (f, l) => `${f[0]}${l}${digits(3)}`,
    ],
  },
  {
    code: 'FR',
    name: 'France',
    first: ['lucas', 'hugo', 'louis', 'camille', 'manon', 'jules', 'chloe', 'arthur', 'lea', 'nathan', 'ines', 'gabriel'],
    last: ['martin', 'bernard', 'dubois', 'thomas', 'robert', 'petit', 'durand', 'leroy', 'moreau', 'simon', 'laurent', 'lefebvre'],
    patterns: [
      (f, l) => `${f}.${l}${digits(2)}`,
      (f, l) => `${f}${l}${ddmm()}`,
      (f, l) => `${l}.${f[0]}${digits(3)}`,
    ],
  },
  {
    code: 'VN',
    name: 'Vietnam',
    first: ['an', 'binh', 'cuong', 'dung', 'hai', 'hieu', 'huy', 'khanh', 'linh', 'minh', 'nam', 'trang'],
    last: ['nguyen', 'tran', 'le', 'pham', 'hoang', 'phan', 'vu', 'dang', 'bui', 'do', 'ngo', 'duong'],
    patterns: [
      (f, l) => `${l}${f}${ddmm()}`,
      (f, l) => `${f}${l}${digits(3)}`,
      (f, l) => `${l}.${f}${shortYear()}`,
    ],
  },
  {
    code: 'IN',
    name: 'India',
    first: ['aarav', 'rahul', 'priya', 'ananya', 'rohan', 'neha', 'arjun', 'kavya', 'vikram', 'sneha', 'aditya', 'pooja'],
    last: ['sharma', 'patel', 'singh', 'kumar', 'gupta', 'verma', 'reddy', 'nair', 'mehta', 'joshi', 'iyer', 'das'],
    patterns: [
      (f, l) => `${f}.${l}${digits(2)}`,
      (f, l) => `${f}${l[0]}${digits(4)}`,
      (f, l) => `${f}${l}${shortYear()}`,
    ],
  },
  {
    code: 'JP',
    name: 'Japan',
    first: ['haruto', 'yuki', 'sota', 'hina', 'ren', 'aoi', 'riku', 'yui', 'kaito', 'sakura', 'takumi', 'mio'],
    last: ['sato', 'suzuki', 'takahashi', 'tanaka', 'watanabe', 'ito', 'yamamoto', 'nakamura', 'kobayashi', 'kato', 'yoshida', 'yamada'],
    patterns: [
      (f, l) => `${l}${f}${digits(2)}`,
      (f, l) => `${l}.${f}${shortYear()}`,
      (f, l) => `${f}${l[0]}${digits(4)}`,
    ],
  },
  {
    code: 'BR',
    name: 'Brazil',
    first: ['gabriel', 'pedro', 'lucas', 'mariana', 'julia', 'rafael', 'beatriz', 'felipe', 'larissa', 'bruno', 'camila', 'thiago'],
    last: ['silva', 'santos', 'oliveira', 'souza', 'pereira', 'costa', 'rodrigues', 'almeida', 'nascimento', 'lima', 'araujo', 'ribeiro'],
    patterns: [
      (f, l) => `${f}.${l}${digits(2)}`,
      (f, l) => `${f}${l}${year()}`,
      (f, l) => `${f[0]}${l}${digits(3)}`,
    ],
  },
];

export const DEFAULT_COUNTRY: CountryCode = 'US';

export function countryFlag(code: string): string {
  return String.fromCodePoint(...Array.from(code.toUpperCase(), (c) => 127397 + c.charCodeAt(0)));
}

function normalizeLocal(raw: string): string {
  let s = raw.toLowerCase().replace(/[^a-z0-9.]/g, '').replace(/\.{2,}/g, '.').replace(/^\.+|\.+$/g, '');
  while (s.length < 6) s += rnd(10);
  return s.slice(0, 30).replace(/\.+$/, '');
}

export function emailKey(email: string): string {
  const [local = '', domain = ''] = email.trim().toLowerCase().split('@');
  return domain === 'gmail.com' || domain === 'googlemail.com' ? `${local.replace(/\./g, '')}@gmail.com` : `${local}@${domain}`;
}

export interface EmailIdentity {
  first?: string;
  last?: string;
  /** ISO date: YYYY-MM-DD */
  birth?: string;
}

const cleanName = (s?: string): string =>
  (s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]/g, '');

function birthStamp(birth?: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birth ?? '');
  return m ? `${m[3]}${m[2]}${m[1].slice(2)}` : '';
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export function generateIdentity(code: CountryCode): Required<EmailIdentity> {
  const country = COUNTRIES.find((c) => c.code === code) ?? COUNTRIES[0];
  const mm = String(1 + rnd(12)).padStart(2, '0');
  const dd = String(1 + rnd(28)).padStart(2, '0');
  return { first: cap(pick(country.first)), last: cap(pick(country.last)), birth: `${year()}-${mm}-${dd}` };
}

export function generateEmail(code: CountryCode, taken: Set<string>, identity: EmailIdentity = {}): string {
  const country = COUNTRIES.find((c) => c.code === code) ?? COUNTRIES[0];
  const fixedFirst = cleanName(identity.first);
  const fixedLast = cleanName(identity.last);
  const stamp = birthStamp(identity.birth);
  const personalized = Boolean(fixedFirst || fixedLast || stamp);
  for (let i = 0; i < 100; i++) {
    const f = fixedFirst || pick(country.first);
    const l = fixedLast || pick(country.last);
    const extra = pick(country.first)[0] + pick(country.last);
    const joined = personalized ? `${f}.${l}${stamp}` : `${pick(country.patterns)(f, l)}${rnd(2) ? '.' : ''}${extra}`;
    const head = normalizeLocal(joined).slice(0, 22).replace(/\.+$/, '');
    const email = `${head}${digits(4 + Math.min(rnd(3) + Math.floor(i / 20), 2))}@gmail.com`;
    if (!taken.has(emailKey(email))) return email;
  }
  // ASSUMED: after 100 collisions fall back to a time-based suffix, which is unique in practice
  const f = pick(country.first);
  const l = pick(country.last);
  return `${normalizeLocal(`${f}${l}${Date.now().toString(36)}${digits(4)}`)}@gmail.com`;
}