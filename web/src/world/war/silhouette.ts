import type { Texture } from 'pixi.js';
import { pixels } from './turned';

/** Pixels to each side that have to be wood or straw too, and how many of them. */
const REACH = 3;
const ENOUGH = 5;

/** Where a picture is drawn and where one can see through it. */
export class Silhouette {
  readonly #picture: Uint32Array;
  readonly #width: number;
  readonly #height: number;

  constructor(texture: Texture) {
    this.#picture = pixels(texture);
    this.#width = texture.frame.width;
    this.#height = texture.frame.height;
  }

  /**
   * Pixels above the foot of the picture closest to `up` where something can
   * stand, `across` pixels from its middle. `up` itself if there is nothing.
   */
  support(across: number, up: number): number {
    for (let away = 0; away < this.#height; away++) {
      for (const at of [up - away, up + away]) if (this.#carries(across, at)) return at;
    }
    return up;
  }

  #carries(across: number, up: number): boolean {
    const y = this.#height - 1 - up;
    if (y < 0 || y >= this.#height) return false;
    const middle = Math.floor(this.#width / 2) + across;
    let drawn = 0;
    for (let x = Math.max(0, middle - REACH); x <= Math.min(this.#width - 1, middle + REACH); x++) {
      if (this.#picture[y * this.#width + x]! >>> 24 > 0) drawn++;
    }
    return drawn >= ENOUGH;
  }
}
