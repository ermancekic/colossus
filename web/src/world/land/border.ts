/** Where one landscape ends and the next begins. */
import { Head } from '../../generated/layout';
import { gateBefore, VALLEY_FLOOR } from './valley';

/** The grass of the valley begins so many units behind the middle of its gate, between the two pillars. */
const BEHIND_GATE = 25;

/** Where the land in front of this end of a leg really ends. In front of the goal that is its gate. */
export const landEnds = (end: number, goal: number | null): number =>
  end === goal ? gateBefore(goal) + BEHIND_GATE : end;

export interface Border {
  /** The landscapes before it and behind it, as positions in the list of all. The same twice while nobody knows what comes. */
  readonly here: number;
  readonly ahead: number;
  /** World position. */
  readonly at: number;
}

/**
 * The border that is nearest to the beast at `x`. No other can be in sight, legs
 * are much longer than the screen is wide. `goal`: where the journey ends or has
 * ended, see `Moment`.
 */
export function borderNear(head: Int32Array, x: number, goal: number | null): Border {
  const start = head[Head.LegStart]! / 1000;
  const end = head[Head.LegEnd]! / 1000;
  const [before, biome, next] = [head[Head.PrevBiome]!, head[Head.Biome]!, head[Head.NextBiome]!];
  const last = end === goal;
  const at = landEnds(end, goal);
  if (before >= 0 && x - start < at - x)
    return { here: start === goal ? VALLEY_FLOOR : before, ahead: biome, at: start };
  return { here: biome, ahead: last ? VALLEY_FLOOR : next < 0 ? biome : next, at };
}
