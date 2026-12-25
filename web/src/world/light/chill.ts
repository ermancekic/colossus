import type { Hud } from '../../generated/types';
import { approach, smoothstep } from '../math';

/** Seconds of lead at which the first breath of the frost is felt, and at which it could not be colder. */
const FELT_FROM = 64;
const WORST_AT = 14;
/** Milliseconds it takes to come over the picture and to leave it again. The lead can jump, the weather cannot. */
const COMES_MS = 5000;
const GOES_MS = 9000;

/** How strongly the frost behind us is felt with this lead, 0..1. */
export const chillOf = (seconds: number): number => 1 - smoothstep(WORST_AT, FELT_FROM, seconds);

/** The breath of the frost, long before its wall can be seen: 0 far away, 1 at the tail. */
export class Chill {
  value = 0;
  #fresh = true;

  /** Another journey is shown, which may already be in the middle of it. */
  reset(): void {
    this.value = 0;
    this.#fresh = true;
  }

  update(ms: number, { frost, outcome }: Hud, ticksPerSecond: number): void {
    const goal = outcome ? 0 : chillOf(frost.lead / ticksPerSecond);
    this.value = this.#fresh ? goal : approach(this.value, goal, ms / (goal > this.value ? COMES_MS : GOES_MS));
    this.#fresh = false;
  }
}
