/** Looks of the people, also of those who fight, suffer and mourn. */
import { fighters, people, type SpriteSpec, woe, zealots } from '../../assets/manifest';
import { JOB } from '../../generated/types';

interface Outfit {
  readonly daily: SpriteSpec;
  readonly woe: SpriteSpec;
}

const DAILY: Readonly<Record<string, SpriteSpec>> = { ...people, ...fighters, ...zealots };
const outfit = (name: string, look: number): Outfit => ({
  daily: DAILY[`${name}-${look}`]!,
  woe: woe[`${name}-${look}`]!,
});

/** `job`: 0 none, 1 + `Job`, as in the frame. */
export const outfitOf = (job: number, look: number): Outfit => outfit(job === 0 ? 'idle' : JOB[job - 1]!, look);
export const zealotOf = (look: number): Outfit => outfit('zealot', look);
