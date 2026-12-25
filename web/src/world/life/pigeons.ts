import { Sprite, type Container } from 'pixi.js';
import { hash } from '../math';
import { frameAt, type Clip } from './clips';
import { approach } from './rows';

const FLIGHT_MS = 2300;
/** The first takes off at so many permille of noise, the last at the second. */
const NERVES = [230, 390] as const;
/** They come back when it is as quiet as this, after so many milliseconds. */
const CALM = 120;
const STAYS_AWAY_MS = 5000;
/** Milliseconds after a bang until the last of them is in the air. */
const STARTS_MS = 320;

/** A grey pigeon on a cornice: the first to leave when it gets loud, and the last to come back. */
export class Pigeon {
  readonly #sprite = new Sprite();
  readonly #sits: Clip;
  readonly #flies: Clip;
  readonly #x: number;
  readonly #y: number;
  /** Belongs to this one alone and never changes. */
  readonly #seed: number;
  #leaves = false;
  /** Milliseconds of its flight so far, 0 while it sits. */
  #flown = 0;
  /** Milliseconds until it does what it has made up its mind to. */
  #wait = 0;

  /** `x` and `y`: where it sits in `box`. */
  constructor(box: Container, clips: { sits: Clip; flies: Clip }, x: number, y: number, seed: number) {
    this.#sits = clips.sits;
    this.#flies = clips.flies;
    [this.#x, this.#y, this.#seed] = [x, y, seed];
    box.addChild(this.#sprite);
  }

  /** It is as loud as this already when we first see it: it has long gone. */
  begin(stir: number): void {
    this.#leaves = stir >= this.#nerve;
    this.#flown = this.#leaves ? FLIGHT_MS : 0;
  }

  /** `startled`: something has just made a great noise. */
  update(stir: number, startled: boolean, step: number, clock: number): void {
    this.#wait -= step;
    if (!this.#leaves && (startled || stir >= this.#nerve)) {
      this.#leaves = true;
      this.#wait = STARTS_MS * hash(this.#seed, 5);
    } else if (this.#leaves && this.#flown === FLIGHT_MS) {
      if (stir > CALM) this.#wait = STAYS_AWAY_MS * (0.4 + hash(this.#seed, 6));
      else if (this.#wait <= 0) this.#leaves = false;
    }
    if (this.#wait <= 0) this.#flown = approach(this.#flown, this.#leaves ? FLIGHT_MS : 0, step);

    const part = this.#flown / FLIGHT_MS;
    const sprite = this.#sprite;
    sprite.visible = part < 1;
    const side = hash(this.#seed, 7) < 0.5 ? -1 : 1;
    const time = clock + this.#seed * 170;
    sprite.texture = frameAt(part > 0 ? this.#flies : this.#sits, time);
    sprite.scale.x = part > 0 && !this.#leaves ? -side : side;
    // Up with a clatter, then away over the roofs. It comes back the same way.
    const away = side * (26 * part + (170 + 120 * hash(this.#seed, 8)) * part * part);
    const up = 190 * part - 50 * part * part + 4 * part * Math.sin(time * 0.012);
    sprite.position.set(Math.round(this.#x + away), Math.round(this.#y - up));
  }

  get #nerve(): number {
    return NERVES[0] + (NERVES[1] - NERVES[0]) * hash(this.#seed, 9);
  }
}
