export const uid = (p = "id") => p + Math.random().toString(36).slice(2, 8);
