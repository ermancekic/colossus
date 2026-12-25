import { Container, Sprite, type Texture } from 'pixi.js';
import { fx } from '../../assets/manifest';
import { onGround } from '../camera';
import type { TextureStore } from '../scene';

/** Puffs that can hang in the air at the same time. */
const POOL = 110;
const LIFE_MS = 900;

interface Puff {
  readonly sprite: Sprite;
  /** World position, height in screen direction and drift in units per second. */
  x: number;
  y: number;
  driftX: number;
  driftY: number;
  age: number;
  life: number;
}

/** Dust that rises where a foot comes down and stays behind on the way. */
export class Dust {
  readonly view = new Container();
  readonly #frames: readonly Texture[];
  readonly #puffs: Puff[];
  #next = 0;

  constructor(textures: TextureStore) {
    this.#frames = textures.tag(fx.puff, 'dust');
    this.#puffs = Array.from({ length: POOL }, () => {
      const sprite = new Sprite(this.#frames[0]);
      sprite.visible = false;
      this.view.addChild(sprite);
      return { sprite, x: 0, y: 0, driftX: 0, driftY: 0, age: 0, life: 0 };
    });
  }

  step(x: number, y: number, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? 1 : -1;
      this.#add(x + side * (13 + Math.random() * 9), y - 1, side * (8 + Math.random() * 18), 0.6 + speed / 60);
    }
  }

  /** The weight of a whole foot: a ring that rolls away along the ground and hangs in the air behind. */
  stomp(x: number, y: number, speed: number): void {
    const count = 6 + Math.round(speed / 5);
    this.step(x, y, count, speed);
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? 1 : -1;
      this.#add(
        x + side * (10 + Math.random() * 22),
        y + Math.random() * 3,
        side * (22 + Math.random() * 26),
        0.9 + speed / 40,
      );
    }
  }

  /** A whole cloud as the belly comes down. */
  belly(x: number): void {
    for (let i = 0; i < 9; i++) {
      const side = Math.random() * 2 - 1;
      this.#add(x + side * 80, 2 - Math.random() * 4, side * 26, 1.5);
    }
  }

  #add(x: number, y: number, driftX: number, strength: number): void {
    const puff = this.#puffs[this.#next]!;
    this.#next = (this.#next + 1) % POOL;
    puff.x = x;
    puff.y = y;
    puff.driftX = driftX;
    puff.driftY = -3 - 7 * Math.random() * strength;
    puff.age = 0;
    puff.life = LIFE_MS * (0.7 + 0.4 * strength);
    puff.sprite.visible = true;
  }

  update(beastX: number, ms: number, zoom: number): void {
    for (const puff of this.#puffs) {
      if (!puff.sprite.visible) continue;
      puff.age += ms;
      const part = puff.age / puff.life;
      if (part >= 1) {
        puff.sprite.visible = false;
        continue;
      }
      // Air brakes the puff: most of the way is made at the start.
      const travelled = ((puff.life / 1000) * (1 - (1 - part) ** 2)) / 2;
      puff.sprite.texture = this.#frames[Math.floor(part * this.#frames.length)]!;
      puff.sprite.alpha = 0.8 * (1 - part * part);
      puff.sprite.position.set(
        onGround(puff.x + puff.driftX * travelled * 2, beastX, zoom),
        Math.round((puff.y + puff.driftY * travelled * 2) * zoom) / zoom,
      );
    }
  }
}
