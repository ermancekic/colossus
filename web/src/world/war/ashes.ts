import { Container, Sprite, Texture } from 'pixi.js';
import { between } from '../life/rows';
import { ON_TOP } from '../red/on-top';
import type { Scene } from '../scene';

/** Milliseconds until the moss has grown over it again, and how long that takes. */
const LASTS_MS = 150_000;
const HEALS_MS = 40_000;
const SOOT = [0x231a2b, 0x231a2b, 0x3b2b36] as const;
/** Streaks of soot per pixel of the house. */
const DENSITY = 1.1;
/** Pixels below the edge of the back at which it begins, in front of everybody's feet, and how far down it goes. */
const EDGE = 2;
const DEPTH = 11;

interface Streak {
  readonly sprite: Sprite;
  readonly x: number;
  readonly y: number;
}

interface Scorch {
  readonly box: Container;
  readonly streaks: readonly Streak[];
  age: number;
}

/** Black moss on the back where a house has burnt to the ground. */
export class Ashes {
  readonly #scene: Scene;
  readonly #box = new Container();
  readonly #marks: Scorch[] = [];

  constructor(scene: Scene) {
    this.#scene = scene;
    // Over the grass at the edge, which would hide most of it.
    scene.layers.aboveTown.addChildAt(this.#box, 0);
  }

  leave(x: number, width: number): void {
    const box = this.#box.addChild(new Container());
    const streaks = Array.from({ length: Math.round(width * DENSITY) }, (_, i): Streak => {
      const sprite = box.addChild(new Sprite({ texture: Texture.WHITE, tint: SOOT[i % SOOT.length]! }));
      sprite.blendMode = ON_TOP;
      sprite.setSize(Math.round(between(3, 9)), i % 4 ? 1 : 2);
      // Deepest in the middle, where it burnt longest.
      const side = between(-0.5, 0.5);
      const reach = DEPTH * (1 - (2 * side) ** 2);
      return { sprite, x: Math.round(x + side * width - 3), y: EDGE + Math.floor(between(0, 1) * reach) };
    });
    this.#marks.push({ box, streaks, age: 0 });
  }

  update(step: number): void {
    for (let i = this.#marks.length - 1; i >= 0; i--) {
      const mark = this.#marks[i]!;
      mark.age += step;
      const left = 1 - (mark.age - LASTS_MS) / HEALS_MS;
      if (left <= 0) {
        mark.box.destroy({ children: true });
        this.#marks.splice(i, 1);
        continue;
      }
      mark.box.alpha = 0.85 * Math.min(1, left);
      for (const { sprite, x, y } of mark.streaks) sprite.position.set(x, this.#scene.back.surface(x) + y);
    }
  }

  destroy(): void {
    this.#box.destroy({ children: true });
  }
}
