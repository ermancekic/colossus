import { Container, Sprite, type Texture } from 'pixi.js';
import { war } from '../../assets/manifest';
import { ON_TOP } from '../red/on-top';
import type { Scene } from '../scene';

/** Milliseconds until the moss has grown over it again, and how long that takes. */
const LASTS_MS = 150_000;
const HEALS_MS = 40_000;
/** The picture reaches this far down into the moss. */
const DEPTH = 14;

interface Scorch {
  readonly sprite: Sprite;
  readonly x: number;
  age: number;
}

/** Black moss on the back where a house has burnt to the ground. */
export class Ashes {
  readonly #scene: Scene;
  readonly #box = new Container();
  readonly #soot: readonly Texture[];
  readonly #marks: Scorch[] = [];

  constructor(scene: Scene) {
    this.#scene = scene;
    this.#soot = scene.textures.tag(war.burnt, 'kind');
    // Right on the fur, behind everything that is built there later.
    scene.layers.town.addChildAt(this.#box, 0);
  }

  leave(x: number, width: number): void {
    for (const side of width > 40 ? [-0.24, 0.24] : [0]) {
      const sprite = this.#box.addChild(new Sprite(this.#soot[this.#marks.length % this.#soot.length]));
      sprite.anchor.set(0.5, 1);
      sprite.blendMode = ON_TOP;
      this.#marks.push({ sprite, x: x + side * width, age: 0 });
    }
  }

  update(step: number): void {
    for (let i = this.#marks.length - 1; i >= 0; i--) {
      const mark = this.#marks[i]!;
      const { sprite, x } = mark;
      mark.age += step;
      const left = 1 - (mark.age - LASTS_MS) / HEALS_MS;
      if (left <= 0) {
        sprite.destroy();
        this.#marks.splice(i, 1);
        continue;
      }
      sprite.alpha = Math.min(1, left);
      sprite.position.set(Math.round(x), this.#scene.back.surface(x) + DEPTH);
    }
  }

  destroy(): void {
    this.#box.destroy({ children: true });
  }
}
