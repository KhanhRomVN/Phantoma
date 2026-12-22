export const baseName = (p: string) => p.replace(/[\\/]+$/, "").split(/[\\/]/).pop();

export const slug = (s: string) => s.trim().replace(/[<>:"/\\|?*]+/g, "").replace(/\s+/g, "_");
