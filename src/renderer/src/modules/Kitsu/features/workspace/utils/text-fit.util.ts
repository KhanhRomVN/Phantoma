import { clamp } from "../../../shared/utils/math";

export const fitSize = (t: string, w: number, h: number) => clamp(Math.sqrt((w * h * 0.55) / (Math.max(t.length, 1) * 0.62)), 1.6, 4.2);
