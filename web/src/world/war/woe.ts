/** Looks of the people, also of those who fight, suffer and mourn. */
import { fighters, people, type SpriteSpec, woe } from '../../assets/manifest';
import { JOB } from '../../generated/types';

/** `job`: 0 none, 1 + `Job`, as in the frame. */
export function outfitOf(job: number, look: number): { daily: SpriteSpec; woe: SpriteSpec } {
  const key = `${job === 0 ? 'idle' : JOB[job - 1]!}-${look}`;
  const daily: Readonly<Record<string, SpriteSpec>> = { ...people, ...fighters };
  return { daily: daily[key]!, woe: woe[key]! };
}
