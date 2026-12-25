import type { Texture } from 'pixi.js';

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

  /** Whether something is drawn there, counted from the top left corner. */
  covers(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.#width || y >= this.#height) return false;
    return this.#picture[y * this.#width + x]! >>> 24 > 0;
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
    const middle = Math.floor(this.#width / 2) + across;
    let drawn = 0;
    for (let x = middle - REACH; x <= middle + REACH; x++) if (this.covers(x, y)) drawn++;
    return drawn >= ENOUGH;
  }
}

/** All pictures come from the one canvas they were packed into, see textures.ts. */
export function pixels({ source, frame }: Texture): Uint32Array {
  const canvas = source.resource as HTMLCanvasElement;
  const { data } = canvas.getContext('2d')!.getImageData(frame.x, frame.y, frame.width, frame.height);
  return new Uint32Array(data.buffer);
}
