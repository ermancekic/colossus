import { Head } from '../../generated/layout';
import { approach } from '../math';
import type { Moment } from '../scene';

/** Milliseconds of game time until a stage shows in full, and until it has gone again. */
const RISE_MS = [9_000, 26_000, 30_000] as const;

/**
 * How far the red has crept into the picture. The game steps from stage to
 * stage; what is seen of it grows slowly and goes back just as slowly. Each
 * value runs from 0 to 1.
 */
export class Tide {
  /** Stage 1: crows. */
  stained = 0;
  /** Stage 2: red head, matted fur, painted signs, bones in the town, rust in the light. */
  crimson = 0;
  /** Stage 3: black sky, red moon, red fire. */
  reign = 0;
  #clock = -1;

  /** Another journey is shown: it starts as red as it is. */
  reset(): void {
    this.#clock = -1;
  }

  update({ frame, clock }: Moment): void {
    const stage = frame.current[Head.Stage]!;
    const ms = this.#clock < 0 ? Infinity : clock - this.#clock;
    this.#clock = clock;
    const [first, second, third] = RISE_MS;
    this.stained = approach(this.stained, stage >= 1 ? 1 : 0, ms / first);
    this.crimson = approach(this.crimson, stage >= 2 ? 1 : 0, ms / second);
    this.reign = approach(this.reign, stage >= 3 ? 1 : 0, ms / third);
  }
}
