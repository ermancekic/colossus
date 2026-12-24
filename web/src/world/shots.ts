/** Camera moves that tell something: see `Shot` in game/view-state.ts. */
import type { Shot, ViewState } from '../game/view-state';
import { Spring } from './beast/spring';
import { clamp, TAU } from './math';

/** The descent from the clouds. */
const OPENING_MS = 7200;
const OPENING_HEIGHT = 560;
const OPENING_AHEAD = 150;

/** Where the camera stands in the other shots, in units ahead and up, and how fast it gets there. */
const PLACES: Readonly<Record<Exclude<Shot, 'opening'>, { x: number; y: number; hertz: number }>> = {
  title: { x: 0, y: 26, hertz: 0.25 },
  play: { x: 0, y: 0, hertz: 0.75 },
  arrival: { x: 130, y: 48, hertz: 0.06 },
};
/** Behind the title the camera drifts to and fro, so that the depth can be seen. */
const DRIFT = 26;
const DRIFT_MS = 46_000;

export class Shots {
  x = 0;
  y = 0;
  readonly #view: ViewState;
  readonly #across = new Spring(0, 1, 1);
  readonly #up = new Spring(0, 1, 1);
  #shot: Shot | null = null;
  #age = 0;

  constructor(view: ViewState) {
    this.#view = view;
  }

  /** 1 high in the clouds, 0 down at the beast. */
  get height(): number {
    return clamp(this.y / OPENING_HEIGHT, 0, 1);
  }

  /** Another journey is shown: no gliding over from the last one. */
  reset(): void {
    this.#shot = null;
  }

  update(ms: number): void {
    const shot = this.#view.shot.get();
    const calm = this.#view.calm.get();
    const cut = this.#shot === null;
    if (shot !== this.#shot) {
      this.#shot = shot;
      this.#age = 0;
    }
    this.#age += ms;
    if (shot === 'opening') {
      const part = calm ? 1 : Math.min(1, this.#age / OPENING_MS);
      this.#fly(part, ms);
      if (part === 1) this.#view.shot.set('play');
      return;
    }
    const { x, y, hertz } = PLACES[shot];
    const drift = shot === 'title' && !calm ? DRIFT * Math.sin((this.#age / DRIFT_MS) * TAU) : 0;
    if (calm || cut) {
      this.#across.value = this.x = x;
      this.#up.value = this.y = y;
      this.#across.velocity = this.#up.velocity = 0;
      return;
    }
    this.x = this.#across.follow(x, ms, hertz) + drift;
    this.y = this.#up.follow(y, ms, hertz);
  }

  /** Down from the clouds. The springs come along, so that skipping goes on from there. */
  #fly(part: number, ms: number): void {
    const left = 1 - descent(part);
    const x = OPENING_AHEAD * left;
    const y = OPENING_HEIGHT * left;
    if (ms > 0) {
      this.#across.velocity = ((x - this.x) / ms) * 1000;
      this.#up.velocity = ((y - this.y) / ms) * 1000;
    }
    if (this.#age <= ms) this.#across.velocity = this.#up.velocity = 0;
    this.#across.value = this.x = x;
    this.#up.value = this.y = y;
  }
}

/** Hangs in the air for a moment, falls, and comes to rest like a held breath. */
export function descent(part: number): number {
  const begun = part ** 2.2;
  return 1 - (1 - begun) ** 2.7;
}
