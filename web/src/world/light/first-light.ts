import { Head } from '../../generated/layout';
import { approach, lerp } from '../math';
import type { Moment } from '../scene';
import type { Hours } from './hours';

/** Until it comes a night in the dunes stays at least this dark, or there would be nothing left for it to do. */
const HELD = 0.82;
/** Milliseconds for which everything that it has shaken awake hangs in the air. */
const HANGS_MS = 16_000;

/**
 * The first light of the morning in the Dune Sea: one white edge that runs over
 * dunes and town at once, from the sun to the end of the picture. In every other
 * land it only grows light by and by.
 */
export class FirstLight {
  /** Units from the beast's centre from which on it is day: `Infinity` before it comes, `-Infinity` once it has been everywhere. */
  edge = Infinity;
  /** How dark the night still is where it has not been yet, 0..1. */
  dark = 0;
  /** How much dust it has left in the air, 0..1. */
  dust = 0;

  /** Another journey is shown. */
  reset(): void {
    this.dust = 0;
  }

  update({ frame, beastX, dt }: Moment, { night, rises }: Hours): void {
    const { previous, current, alpha } = frame;
    const to = current[Head.Dawn]!;
    const from = previous[Head.Dawn]! || to;
    const comes = rises && night > 0 && current[Head.Heat]! >= 0;
    this.dust = to !== 0 ? 1 : approach(this.dust, 0, dt / HANGS_MS);
    if (to !== 0) this.edge = lerp(from, to, alpha) / 1000 - beastX;
    // Whoever looks later finds it done.
    else this.edge = comes && night < 0.5 ? -Infinity : Infinity;
    this.dark = comes ? Math.max(night, HELD) : night;
  }
}
