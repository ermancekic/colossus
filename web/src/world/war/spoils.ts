import { Container, Sprite, type Texture } from 'pixi.js';
import { foes } from '../../assets/manifest';
import { GOOD, type Good } from '../../generated/types';
import type { Arrivals } from '../life/arrivals';
import { clamp } from '../life/rows';
import type { Scene } from '../scene';

/** It lies there for a moment, then somebody pulls it up on a rope. */
const LIES_MS = 700;
const RISES_MS = 1100;
const EDGE = 150;

interface Spoil {
  readonly sprite: Sprite;
  readonly goods: { readonly good: Good; readonly amount: number }[];
  /** World position. */
  readonly x: number;
  age: number;
}

/** What the slain had on them, on its way up to the stores. */
export class Spoils {
  readonly #scene: Scene;
  readonly #arrivals: Arrivals;
  readonly #box = new Container();
  readonly #kinds: readonly Texture[];
  readonly #spoils: Spoil[] = [];
  #next = 0;

  constructor(scene: Scene, arrivals: Arrivals) {
    this.#scene = scene;
    this.#arrivals = arrivals;
    this.#kinds = scene.textures.tag(foes.loot, 'kind');
    scene.layers.signs.addChild(this.#box);
  }

  win(amounts: readonly number[], worldX: number): void {
    const goods = GOOD.map((good, i) => ({ good, amount: amounts[i]! })).filter(({ amount }) => amount > 0);
    const sprite = this.#box.addChild(new Sprite(this.#kinds[this.#next++ % this.#kinds.length]));
    this.#spoils.push({ sprite, goods, x: worldX, age: 0 });
  }

  update(beastX: number, step: number): void {
    for (let i = this.#spoils.length - 1; i >= 0; i--) {
      const spoil = this.#spoils[i]!;
      spoil.age += step;
      const { sprite, goods, x, age } = spoil;
      const at = x - beastX;
      const goal = clamp(at, -EDGE, EDGE);
      const top = this.#scene.back.surface(goal);
      const part = clamp((age - LIES_MS) / RISES_MS, 0, 1);
      const pulled = part * part * (3 - 2 * part);
      const hop = age < 260 ? 9 * Math.sin((age / 260) * Math.PI) : 0;
      const { zoom } = this.#scene;
      sprite.position.set(
        Math.round((at + (goal - at) * pulled) * zoom) / zoom,
        Math.round((5 - hop + (top - 5) * pulled) * zoom) / zoom,
      );
      if (part < 1) continue;
      goods.forEach(({ good, amount }) => this.#arrivals.show(good, amount, goal, top - 26));
      sprite.destroy();
      this.#spoils.splice(i, 1);
    }
  }

  destroy(): void {
    this.#box.destroy({ children: true });
  }
}
