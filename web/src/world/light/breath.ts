import { Head } from '../../generated/layout';
import { approach } from '../math';
import type { Moment } from '../scene';

/** Milliseconds until the world stands still, and until it goes on. */
const STOPS_MS = 700;
const GOES_ON_MS = 1200;
/** The dark at the edges is painted anew with every change, so it comes in steps. */
const STEPS = 16;

/**
 * While all of us hold our breath the world holds it, too: wind, smoke, dust
 * and clouds. Only those who listen for us go on moving. 0 as always, 1 still.
 */
export class Breath {
  value = 0;
  #exact = 0;
  #fresh = true;
  /** Milliseconds that a lull still lasts, and how still it is, 0..1. */
  #lasts = 0;
  #lull = 0;

  /** Another journey is shown, which may already be in the middle of it. */
  reset(): void {
    this.#fresh = true;
    this.#lasts = this.#lull = 0;
  }

  /** Something great is over, and for a moment nothing stirs, as if the world had to believe it first. */
  lull(milliseconds: number): void {
    this.#lasts = Math.max(this.#lasts, milliseconds);
  }

  update({ frame, dt }: Moment): void {
    const goal = frame.current[Head.Breath]!;
    this.#exact = this.#fresh ? goal : approach(this.#exact, goal, dt / (goal ? STOPS_MS : GOES_ON_MS));
    this.value = Math.round(this.#exact * STEPS) / STEPS;
    this.#fresh = false;
    this.#lasts = Math.max(0, this.#lasts - dt);
    this.#lull = approach(this.#lull, this.#lasts > 0 ? 1 : 0, dt / (this.#lasts > 0 ? STOPS_MS / 2 : GOES_ON_MS));
  }

  /** What is left of a stretch of time for everything that stops with us. */
  slows(milliseconds: number): number {
    return milliseconds * (1 - Math.max(this.value, this.#lull));
  }
}
