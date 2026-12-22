export const pad = (n: number | string, l = 3) => String(n).padStart(l, "0");

export const now = () => new Date().toLocaleTimeString("en-GB");
