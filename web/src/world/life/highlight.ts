// The renderer is created without Pixi's extras, so the one needed here registers itself.
import 'pixi.js/filters';
import { ColorMatrixFilter, Container, Sprite, type Texture } from 'pixi.js';

const SIDES = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const;

/** A bright edge of one pixel around a sprite, drawn right behind it. */
export class Highlight {
  #box = new Container();
  readonly #filter = new ColorMatrixFilter();
  #texture: Texture | null = null;

  /** `color`: red, green and blue in 0..1. */
  constructor([red, green, blue]: readonly [number, number, number]) {
    // Keeps only the shape and gives it one flat color.
    this.#filter.matrix = [0, 0, 0, 0, red, 0, 0, 0, 0, green, 0, 0, 0, 0, blue, 0, 0, 0, 1, 0];
    this.#build();
  }

  /** Call with every picture, the sprite may have moved on. `null` takes the edge away. */
  follow(body: Sprite | null): void {
    if (!body || body.destroyed || !body.parent) {
      if (!this.#box.destroyed) this.#box.removeFromParent();
      return;
    }
    // It hangs in the same container as the sprite and is destroyed along with it.
    if (this.#box.destroyed) this.#build();
    if (this.#box.parent !== body.parent) body.parent.addChildAt(this.#box, 0);
    this.#box.position.copyFrom(body.position);
    this.#box.rotation = body.rotation;
    this.#box.scale.copyFrom(body.scale);
    this.#box.skew.copyFrom(body.skew);
    if (body.texture === this.#texture) return;
    this.#texture = body.texture;
    for (const copy of this.#box.children as Sprite[]) {
      copy.texture = body.texture;
      copy.anchor.copyFrom(body.anchor);
    }
  }

  destroy(): void {
    if (!this.#box.destroyed) this.#box.destroy({ children: true });
    this.#filter.destroy();
  }

  #build(): void {
    this.#texture = null;
    this.#box = new Container({ filters: [this.#filter] });
    for (const [x, y] of SIDES) this.#box.addChild(new Sprite()).position.set(x, y);
  }
}
