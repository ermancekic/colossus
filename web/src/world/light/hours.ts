import { Head } from '../../generated/layout';
import type { Tide } from '../red/tide';
import type { Moment } from '../scene';

/**
 * What hour it is, and how dark. What darkens the picture meets here, so that
 * only one place decides which of it comes before which.
 */
export class Hours {
  /** Ticks since the beginning of the morning, up to `DAY_TICKS`. */
  time = 0;
  /** How much of the night has come, 0..1. The Red Colossus lets no other night come, and no stars. */
  night = 0;
  /** How dark it is for lamps and torches, 0..1: they burn in either night. */
  dark = 0;

  /** Another journey is shown, at an hour of its own. */
  reset(): void {}

  update({ frame: { current } }: Moment, { reign }: Tide): void {
    const night = current[Head.Night]! / 1000;
    this.time = current[Head.DayTime]!;
    this.night = night * (1 - reign);
    this.dark = Math.max(night, reign);
  }
}
