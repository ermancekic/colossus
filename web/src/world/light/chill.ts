import { isFrozen } from '../../game/ending';
import type { Hud } from '../../generated/types';
import { approach, smoothstep } from '../math';

/** Seconds of lead at which the first breath of the frost is felt, and at which it could not be colder. */
const FELT_FROM = 64;
const WORST_AT = 14;
/** Milliseconds it takes to come over the picture and to leave it again. The lead can jump, the weather cannot. */
const COMES_MS = 5000;
const GOES_MS = 9000;
/** So much of the cold gives way to a fire on the road. */
const THAWS = 0.75;
/** What fills the whole picture is painted anew with every change, so it changes in steps that nobody sees. */
const STEPS = 90;

/** How strongly the frost behind us is felt with this lead, 0..1. */
export const chillOf = (seconds: number): number => 1 - smoothstep(WORST_AT, FELT_FROM, seconds);

/** The breath of the frost, long before its wall can be seen: 0 far away, 1 at the tail. */
export class Chill {
  value = 0;
  /** A great fire on the road drives the cold out of the picture, 0..1. */
  heat = 0;
  #exact = 0;
  #fresh = true;

  /** Another journey is shown, which may already be in the middle of it. */
  reset(): void {
    this.value = this.heat = this.#exact = 0;
    this.#fresh = true;
  }

  update(ms: number, { frost, outcome }: Hud, ticksPerSecond: number): void {
    const goal = isFrozen(outcome) ? 1 : outcome ? 0 : chillOf(frost.lead / ticksPerSecond);
    this.#exact = this.#fresh ? goal : approach(this.#exact, goal, ms / (goal > this.#exact ? COMES_MS : GOES_MS));
    this.value = Math.round(this.#exact * (1 - THAWS * this.heat) * STEPS) / STEPS;
    this.#fresh = false;
  }
}
