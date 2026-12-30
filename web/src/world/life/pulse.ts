import { approach } from '../math';

/** What happens once in a while. While the game is paused no time passes, and nothing of it happens again and again. */

/** While the beast rests a drum is tapped as often as this, in milliseconds. */
const SLOW_BEAT_MS = 2400;
const KINDLES_MS = 420;
const GOES_OUT_MS = 180;

/** The time a drum keeps. */
export class Pulse {
  #footfalls = 0;
  /** Milliseconds since the last stroke. */
  since = 0;

  /** True in the moment of a stroke: with every foot that lands, and slowly while the beast rests. */
  keep(footfalls: number, step: number): boolean {
    if (step === 0) return false;
    const struck = footfalls !== this.#footfalls || this.since > SLOW_BEAT_MS;
    this.#footfalls = footfalls;
    this.since = struck ? 0 : this.since + step;
    return struck;
  }
}

/** The flame of a lamp. */
export class Flame {
  /** 0..1 */
  lit = 0;

  /** True in the moment it is lit. */
  burn(on: boolean, step: number): boolean {
    const catches = on && this.lit === 0 && step > 0;
    this.lit = approach(this.lit, on ? 1 : 0, step / (on ? KINDLES_MS : GOES_OUT_MS));
    return catches;
  }
}
