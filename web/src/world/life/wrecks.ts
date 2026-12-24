import { Container, Sprite, type Texture } from 'pixi.js';
import type { Scene } from '../scene';
import type { Effects } from './effects';
import type { Building } from './town';

const GRAVITY = 300;
const GROUND = 6;

interface Wreck {
  readonly sprite: Sprite;
  readonly width: number;
  readonly height: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  age: number;
}

/** Buildings on their way from the back to the ground. */
export class Wrecks {
  readonly #scene: Scene;
  readonly #effects: Effects;
  readonly #box = new Container();
  readonly #flying: Wreck[] = [];

  constructor(scene: Scene, effects: Effects) {
    this.#scene = scene;
    this.#effects = effects;
    scene.layers.aboveTown.addChild(this.#box);
  }

  /** Hurls the building off. Its own picture may be removed afterwards. */
  hurl(building: Building, texture: Texture): void {
    const { root, width, height } = building;
    const sprite = this.#box.addChild(new Sprite(texture));
    sprite.anchor.set(0.5);
    const x = root.x;
    const y = root.y - height / 2;
    const side = Math.sign(x) || 1;
    const outwards = side * (12 + Math.abs(x) * 0.2) + (Math.random() - 0.5) * 30;
    this.#flying.push({
      sprite,
      width: width * 16,
      height,
      x,
      y,
      vx: outwards,
      vy: -115 - Math.random() * 45 - building.level * 15,
      spin: (outwards < 0 ? -1 : 1) * (1.6 + Math.random() * 1.6),
      age: 0,
    });
    this.#effects.dust(x, root.y, width * 14, 6);
    this.#effects.debris(x, root.y - 6, width * 12, 3);
  }

  update(step: number): void {
    const seconds = step / 1000;
    for (let i = this.#flying.length - 1; i >= 0; i--) {
      const wreck = this.#flying[i]!;
      wreck.age += step;
      wreck.vy += GRAVITY * seconds;
      wreck.x += wreck.vx * seconds;
      wreck.y += wreck.vy * seconds;
      wreck.sprite.position.set(Math.round(wreck.x), Math.round(wreck.y));
      wreck.sprite.rotation = (wreck.spin * wreck.age) / 1000;
      if (wreck.y + wreck.height * 0.35 < GROUND) continue;
      this.#burst(wreck);
      wreck.sprite.destroy();
      this.#flying.splice(i, 1);
    }
  }

  destroy(): void {
    this.#box.destroy({ children: true });
  }

  #burst({ x, width }: Wreck): void {
    this.#effects.debris(x, GROUND - 8, width, 9);
    this.#effects.dust(x, GROUND, width * 1.4, 14);
    this.#effects.crumbs('wood', x, GROUND - 8, 0, 10);
    this.#scene.jolt(0.35);
  }
}
