export const readAttr = (raw: string, name: string): string | undefined =>
  raw.match(new RegExp(`${name}="([^"]*)"`))?.[1];
