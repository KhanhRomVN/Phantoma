export const countLines = (text: string | undefined): number =>
  text ? text.split('\n').length : 0;
