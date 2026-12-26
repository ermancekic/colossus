/**
 * The Sunvale, where the journey ends. It is none of the landscapes: no way leads
 * through it. But it begins at its gate, and beyond the gate grows the grass of the
 * meadow, whatever land has led there.
 */
import { Head } from '../../generated/layout';
import { BIOME } from '../../generated/types';

/**
 * Units from the gate to the end of the last leg, GATE_BEFORE_END in the
 * simulation. The beast lies down before that, but has walked through with its tail.
 */
const BEFORE_END = 590;

/** Its ground, as a position in the list of landscapes. */
export const VALLEY_FLOOR = BIOME.indexOf('meadow');

/** World position of the gate that belongs to a goal. */
export const gateBefore = (goal: number): number => goal - BEFORE_END;

/**
 * World position of the goal, `null` as long as another leg lies before it.
 * `before`: what it was in the last picture. Whoever arrives and travels on has
 * another goal at once, but still walks through the same valley.
 */
export function goalOf(head: Int32Array, before: number | null): number | null {
  const [end, goal] = [head[Head.LegEnd]!, head[Head.GoalX]!];
  return end < goal ? before : end / 1000;
}
