import { DAY, DAY_TICKS, Head } from '../../generated/layout';
import { smoothstep } from '../math';
import type { Tide } from '../red/tide';
import type { Moment } from '../scene';

const [MORNING, NOON, EVENING] = DAY;
/** Ticks before and after the morning begins between which the sky is red, and when it could not be redder. */
const SUNRISE = { from: -260, full: -90, fades: 40, until: MORNING } as const;
/** The same from the beginning of the evening on. A little of it stays behind in the night. */
const SUNSET = { from: 0, full: 110, fades: 170, until: EVENING + 90 } as const;

/**
 * What hour it is, and how dark. What darkens the picture meets here, so that
 * only one place decides which of it comes before which: the Sunvale, the Red
 * Colossus, the night. What the night leaves of all the others is in red/gloom.ts.
 */
export class Hours {
  /** Ticks since the beginning of the morning, up to `DAY_TICKS`. */
  time = 0;
  /** How much of the night has come, 0..1. The Red Colossus lets no other night come, and no stars. */
  night = 0;
  /** How dark it is for lamps and torches, 0..1: they burn in either night. */
  dark = 0;
  /** How red the sun paints everything from the horizon, 0..1. Never by day. */
  red = 0;
  /** It is about to rise, and has softer colors than in the evening. */
  rises = false;

  /** `valley`: how far the Sunvale lies open before us, 0..1. It has a sun of its own, and nobody arrives in the dark. */
  update({ frame: { current } }: Moment, { reign }: Tide, valley = 0): void {
    const night = (current[Head.Night]! / 1000) * (1 - valley);
    this.time = current[Head.DayTime]!;
    this.night = night * (1 - reign);
    this.dark = Math.max(night, reign);
    // Counted from the morning that is nearer, the one behind us or the one to come.
    this.rises = this.time < MORNING || this.time > DAY_TICKS + SUNRISE.from;
    const [time, sun] = this.rises
      ? [this.time < MORNING ? this.time : this.time - DAY_TICKS, SUNRISE]
      : [this.time - MORNING - NOON, SUNSET];
    this.red =
      smoothstep(sun.from, sun.full, time) * (1 - smoothstep(sun.fades, sun.until, time)) * (1 - valley) * (1 - reign);
  }
}
