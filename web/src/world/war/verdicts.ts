import { Container, Sprite } from 'pixi.js';
import type { Scene } from '../scene';
import { Words } from '../words';

const LIFE_MS = 1300;
const RISE = 22;
/** Cream with a touch of rust: no good news. */
const COLOR = '#f2b89a';

interface Verdict {
  readonly sprite: Sprite;
  readonly x: number;
  readonly y: number;
  age: number;
}

/** A word that rises from the spot of a blow, e.g. when it has hit nobody. */
export class Verdicts {
  readonly #scene: Scene;
  readonly #words = new Words();
  readonly #box = new Container();
  #all: Verdict[] = [];

  constructor(scene: Scene) {
    this.#scene = scene;
    scene.layers.signs.addChild(this.#box);
  }

  say(word: string, x: number, y: number): void {
    const sprite = this.#box.addChild(new Sprite(this.#words.write(word, COLOR)));
    sprite.anchor.set(0.5, 1);
    this.#all.push({ sprite, x, y, age: 0 });
  }

  update(step: number): void {
    if (this.#all.length === 0) return;
    const { zoom } = this.#scene;
    this.#all = this.#all.filter((verdict) => {
      const { sprite, x, y } = verdict;
      verdict.age += step;
      const part = verdict.age / LIFE_MS;
      if (part >= 1) {
        sprite.destroy();
        return false;
      }
      const risen = 1 - (1 - part) ** 3;
      sprite.position.set(Math.round(x) - (sprite.width % 2) / 2, Math.round((y - risen * RISE) * zoom) / zoom);
      sprite.alpha = Math.min(1, (1 - part) * 3);
      return true;
    });
  }

  destroy(): void {
    this.#box.destroy({ children: true });
    this.#words.destroy();
  }
}
