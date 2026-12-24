import { TAU } from '../math';

/** Longest step that is still stable and looks the same at any frame rate. */
const STEP_MS = 8;

/** A value that follows its target like a weight on a spring. */
export class Spring {
  value: number;
  velocity = 0;

  /** `hertz`: how fast it follows. `damping`: below 1 it overshoots. */
  constructor(
    value: number,
    readonly hertz: number,
    readonly damping: number,
  ) {
    this.value = value;
  }

  follow(target: number, ms: number, hertz = this.hertz): number {
    const omega = TAU * hertz;
    for (let left = ms; left > 0; left -= STEP_MS) {
      const dt = Math.min(left, STEP_MS) / 1000;
      this.velocity += (omega * omega * (target - this.value) - 2 * this.damping * omega * this.velocity) * dt;
      this.value += this.velocity * dt;
    }
    return this.value;
  }
}
