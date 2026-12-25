/** A value over time: pairs of time and value, eased between them. Times rise. */
export type Keys = readonly (readonly [time: number, value: number])[];

/** `sharp` parts run faster and faster into their end, as a blow does; the others start and stop softly. */
export function at(keys: Keys, time: number, sharp = false): number {
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1]![0] <= time) i++;
  const [from, start] = keys[i]!;
  const next = keys[i + 1];
  if (!next || time <= from) return start;
  const part = (time - from) / (next[0] - from);
  const eased = sharp ? part * part : part * part * (3 - 2 * part);
  return start + (next[1] - start) * eased;
}
