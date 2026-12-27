export const TAU = Math.PI * 2;

export const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

export const lerp = (from: number, to: number, part: number): number => from + (to - from) * part;

export function smoothstep(from: number, to: number, value: number): number {
  const part = clamp((value - from) / (to - from), 0, 1);
  return part * part * (3 - 2 * part);
}

/** Moves a value towards a target by at most `step`. */
export const approach = (value: number, target: number, step: number): number =>
  value < target ? Math.min(target, value + step) : Math.max(target, value - step);

/** Part of the way to a target covered in `ms` when half of it takes `halfLife`. */
export const ease = (ms: number, halfLife: number): number => 1 - 2 ** (-ms / halfLife);

/** The same number between 0 and 1 for the same inputs. */
export function hash(a: number, b = 0): number {
  let h = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul((b | 0) + 0x7f4a7c15, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32;
}

/** As 0xrrggbb, from parts of 0..1. */
export const colorOf = ([red, green, blue]: readonly [number, number, number]): number =>
  (Math.round(255 * red) << 16) | (Math.round(255 * green) << 8) | Math.round(255 * blue);

/** Between two colors given as 0xrrggbb. */
export function mixColor(from: number, to: number, part: number): number {
  const channel = (shift: number) => Math.round(lerp((from >> shift) & 255, (to >> shift) & 255, part)) << shift;
  return channel(16) | channel(8) | channel(0);
}
