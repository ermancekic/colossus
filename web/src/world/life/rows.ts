/**
 * Offset of the row with this id in a table of the frame, -1 if it is gone.
 * Every table starts its rows with the id. Rows hardly ever change their
 * place, so looking at `guess` first is almost always enough.
 */
export function findRow(
  buffer: Int32Array,
  start: number,
  count: number,
  stride: number,
  id: number,
  guess: number,
): number {
  if (guess < count && buffer[start + guess * stride] === id) return start + guess * stride;
  for (let i = 0; i < count; i++) if (buffer[start + i * stride] === id) return start + i * stride;
  return -1;
}

export const mix = (from: number, to: number, part: number): number => from + (to - from) * part;

export const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

/** Moves `value` towards `goal` by at most `step`. */
export const approach = (value: number, goal: number, step: number): number =>
  value < goal ? Math.min(goal, value + step) : Math.max(goal, value - step);

/** Evenly spread value in 0..1 that always belongs to the same number. */
export function scatter(n: number, salt = 0): number {
  const x = Math.sin(n * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export const between = (low: number, high: number): number => low + Math.random() * (high - low);
