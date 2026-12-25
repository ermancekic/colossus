import { Container, Sprite } from 'pixi.js';
import { wayside } from '../../assets/manifest';
import { clipOf, frameAt, type Clip } from '../life/clips';
import type { Moment, Scene } from '../scene';

const RISES_MS = 500;
/** From the beast's centre: beside the road, where they come into sight. */
const AHEAD = 505;
const BEHIND = -330;

interface Pennant {
  readonly sprite: Sprite;
  /** World position. */
  readonly x: number;
  age: number;
}

/** The raven banner that is rammed into the ground where an attack begins. It stays behind. */
export class Pennants {
  readonly #scene: Scene;
  readonly #box = new Container();
  readonly #wave: Clip;
  #pennants: Pennant[] = [];
  #beastX = 0;

  constructor(scene: Scene) {
    this.#scene = scene;
    this.#wave = clipOf(scene.textures, wayside.marker, 'wave');
    scene.layers.behind.addChild(this.#box);
  }

  plant(ahead: boolean): void {
    const sprite = this.#box.addChild(new Sprite(this.#wave.frames[0]));
    this.#pennants.push({ sprite, x: this.#beastX + (ahead ? AHEAD : BEHIND), age: 0 });
  }

  update({ beastX, clock }: Moment, step: number): void {
    this.#beastX = beastX;
    const { left, right } = this.#scene;
    this.#pennants = this.#pennants.filter((pennant) => {
      const { sprite, x } = pennant;
      const at = x - beastX;
      if (at < Math.min(left, BEHIND) - 60) {
        sprite.destroy();
        return false;
      }
      pennant.age += step;
      sprite.visible = at < right + 40;
      sprite.texture = frameAt(this.#wave, clock + x);
      // Rammed in: overshoots downwards and springs back.
      const part = Math.min(1, pennant.age / RISES_MS);
      const drop = part < 1 ? (1 - part) ** 2 * -46 + Math.sin(part * 9) * 3 * (1 - part) : 0;
      sprite.position.set(this.#scene.groundX(x), Math.round(drop));
      sprite.alpha = Math.min(1, part * 3);
      return true;
    });
  }

  destroy(): void {
    this.#box.destroy({ children: true });
  }
}
