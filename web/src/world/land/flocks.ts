import { Container, Sprite } from 'pixi.js';
import { fx } from '../../assets/manifest';
import type { Camera } from '../camera';
import { hash } from '../math';
import type { TextureStore } from '../scene';

const COUNT = 3;
const PARALLAX = 0.03;
const SINK = 0.36;
/** Milliseconds between the wing beats. */
const BEAT = 170;
/** Seconds between two crossings of the same flock, at least. */
const PERIOD = 74;

/** Birds so far away that a whole flock is smaller than one of our tents. They follow fixed ways through the sky. */
export class Flocks {
  readonly view = new Container();
  readonly #frames;
  readonly #sprites: Sprite[];
  #time = 0;

  constructor(textures: TextureStore) {
    this.#frames = textures.has(fx.flock) ? textures.tag(fx.flock, 'fly') : [];
    this.#sprites = this.#frames.length
      ? Array.from({ length: COUNT }, () => this.view.addChild(new Sprite(this.#frames[0])))
      : [];
  }

  update(ms: number, camera: Camera): void {
    this.#time += ms / 1000;
    const { zoom, homeX } = camera;
    const left = -homeX / zoom - 30;
    const width = camera.width / zoom + 60;
    this.view.scale.set(zoom);
    this.view.position.set(homeX - camera.slide(PARALLAX), camera.homeY + camera.sink(SINK, PARALLAX));
    for (let i = 0; i < this.#sprites.length; i++) {
      const sprite = this.#sprites[i]!;
      const period = PERIOD + 23 * i;
      const turn = Math.floor(this.#time / period + i * 0.4);
      const speed = 13 + 9 * hash(turn, i + 11);
      const part = ((this.#time / period + i * 0.4) % 1) * period * speed;
      sprite.visible = part < width;
      if (!sprite.visible) continue;
      // Most fly the way we walk, towards the warmth.
      const ahead = hash(turn, i + 12) < 0.75;
      const x = ahead ? left + part : left + width - part;
      const y = -190 - 210 * hash(turn, i + 13) - 12 * Math.sin(part / 90);
      sprite.scale.x = ahead ? 1 : -1;
      sprite.texture = this.#frames[Math.floor((this.#time * 1000) / BEAT + i) % this.#frames.length]!;
      sprite.position.set(Math.round(x * zoom) / zoom, Math.round(y * zoom) / zoom);
    }
  }
}
