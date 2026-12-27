import { Container, Sprite, type Texture } from 'pixi.js';
import type { Place } from '../../generated/types';
import type { Effects } from '../life/effects';
import type { Town } from '../life/town';
import type { Moment, Scene } from '../scene';
import { put } from './turned';

/** Milliseconds a heap lies there: on the road, and up here, where the wind and our steps take it. */
const LASTS_MS = { road: 40_000, back: 7000 } as const;
const GOES_MS = 1600;
/** Milliseconds between two wisps of what the wind carries off. */
const WISPS_MS = 90;

interface Heap {
  readonly sprite: Sprite;
  /** World position on the road, otherwise from the beast's centre. */
  readonly x: number;
  readonly lane: number;
  readonly place: 'road' | 'back' | 'deck';
  left: number;
  due: number;
}

/** What is left of the Dry once the sun has got at them: a little sand, and a scarf on top. */
export class Heaps {
  readonly #scene: Scene;
  readonly #town: Town;
  readonly #effects: Effects;
  readonly #onRoad = new Container();
  readonly #onBack = new Container();
  readonly #heaps: Heap[] = [];

  constructor(scene: Scene, town: Town, effects: Effects) {
    this.#scene = scene;
    this.#town = town;
    this.#effects = effects;
    scene.layers.behind.addChild(this.#onRoad);
    scene.layers.town.addChild(this.#onBack);
  }

  /** `x` counts from the beast's centre. Whoever hung on a rope leaves nothing but dust. */
  leave(picture: Texture, place: Place, x: number, lane: number, direction: number, beastX: number): void {
    if (place !== 'ground' && place !== 'back' && place !== 'deck') return;
    const lies = place === 'ground' ? 'road' : place;
    const sprite = (lies === 'road' ? this.#onRoad : this.#onBack).addChild(new Sprite());
    put(sprite, picture);
    sprite.scale.x = direction;
    const left = LASTS_MS[lies === 'road' ? 'road' : 'back'];
    this.#heaps.push({ sprite, x: lies === 'road' ? x + beastX : x, lane, place: lies, left, due: 0 });
  }

  update({ beastX }: Moment, step: number): void {
    const { groundX, back, left } = this.#scene;
    for (let i = this.#heaps.length - 1; i >= 0; i--) {
      const heap = this.#heaps[i]!;
      const { sprite, x, lane, place } = heap;
      heap.left -= step;
      if (heap.left <= 0 || (place === 'road' && x - beastX < left - 30)) {
        sprite.destroy();
        this.#heaps.splice(i, 1);
        continue;
      }
      if (place === 'road') sprite.position.set(groundX(x), lane);
      else if (place === 'deck') sprite.position.set(x + this.#town.deckShift, this.#town.floor(x) + (lane >> 1));
      else sprite.position.set(Math.round(x), back.surface(x) + (lane >> 1));
      const goes = Math.min(1, heap.left / GOES_MS);
      sprite.alpha = goes;
      heap.due -= step;
      if (goes === 1 || heap.due > 0) continue;
      heap.due = WISPS_MS;
      this.#effects.sand(place === 'road' ? x - beastX : x, sprite.y - 3, 14, 2);
    }
  }

  destroy(): void {
    this.#onRoad.destroy({ children: true });
    this.#onBack.destroy({ children: true });
  }
}
