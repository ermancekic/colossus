/**
 * What the light of the Dune Sea does where its edge arrives: when the beast walks
 * out of a shade, and on every morning. Sand trickles from the planks, and once it
 * has got the last of the Dry it is quite still for a moment.
 */
import type { Moment, Scene } from '../scene';
import type { Effects } from './effects';
import type { Town } from './town';

/** Units to both ends of the back, and its usual height. */
const END = 165;
const HIGH = 165;
/** Sand comes loose at every so manieth unit, and dust on the road. */
const PLANKS = 5;
const DUNES = 26;
/** Milliseconds in which nothing stirs. */
const STILL_MS = 1700;
/** It has just come in: from one picture to the next no edge moves this far by itself. */
const LEAPS = 260;

export class Daybreak {
  readonly #scene: Scene;
  readonly #effects: Effects;
  readonly #town: Town;
  /** Where the edges were in the picture before: that of the shade on the back, and that of the morning. */
  #shade: number | null = null;
  #dawn = Infinity;
  /** So many of the Dry have turned to dust since it was still the last time. */
  #dust = 0;

  constructor(scene: Scene, effects: Effects, town: Town) {
    this.#scene = scene;
    this.#effects = effects;
    this.#town = town;
  }

  /** The sun has got so many of them. */
  hear(count: number): void {
    this.#dust += count;
  }

  update(moment: Moment): void {
    const { shade, dawn } = this.#scene;
    const edge = shade.edge(HIGH);
    if (edge !== null && this.#shade !== null) this.#shake(this.#shade, edge);
    if (moment.speed > 0 && edge !== null && this.#shade !== null && this.#shade > -END && edge <= -END) this.#rest();
    this.#shade = edge;
    this.#shake(this.#dawn, dawn.edge);
    this.#raise(this.#dawn, dawn.edge);
    if (this.#dawn > -END && dawn.edge <= -END) this.#rest();
    this.#dawn = dawn.edge;
  }

  #rest(): void {
    if (this.#dust > 0) this.#scene.breath.lull(STILL_MS);
    this.#dust = 0;
  }

  /** From the edge of the back and from every deck. */
  #shake(from: number, to: number): void {
    for (const x of between(from, to, PLANKS)) {
      if (Math.abs(x) > END) continue;
      const back = this.#scene.back.surface(x);
      this.#effects.sand(x, back + 3, PLANKS, 2);
      const floor = this.#town.floor(x);
      if (floor < back) this.#effects.sand(x, floor + 5, PLANKS, 3);
    }
  }

  #raise(from: number, to: number): void {
    const { left, right } = this.#scene;
    for (const x of between(from, to, DUNES)) if (x > left && x < right) this.#effects.dust(x, 3, DUNES, 3);
  }
}

/** The marks on the ground that an edge has passed on its way back, so many units apart. */
function* between(from: number, to: number, apart: number): Generator<number> {
  if (!(from > to) || from - to > LEAPS) return;
  for (let i = Math.floor(from / apart); i > to / apart; i--) yield i * apart;
}
