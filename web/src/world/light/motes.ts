import { Container, Sprite, Texture } from 'pixi.js';
import type { Camera } from '../camera';
import { hash } from '../math';

/** Three depths: behind the beast, around it, and right before the eye. */
const DEPTHS = [
  { count: 34, share: 0.7, size: 1, tint: 0xfff3cf, alpha: 0.75 },
  { count: 26, share: 1.15, size: 1, tint: 0xfff7de, alpha: 1 },
  { count: 12, share: 1.9, size: 2, tint: 0xffefc2, alpha: 0.6 },
] as const;

/** Dust and seeds that drift in the light. Every one follows a fixed path, nothing is simulated. */
export class Motes {
  readonly far = new Container();
  readonly near = new Container();
  readonly #depths;
  #time = 0;

  constructor() {
    this.#depths = DEPTHS.map((depth, i) => {
      const box = i === 0 ? this.far : this.near.addChild(new Container());
      const sprites = Array.from({ length: depth.count }, (_, n) => {
        const sprite = new Sprite({ texture: Texture.WHITE, tint: depth.tint });
        // Some are seeds with a little tuft, wider than high.
        sprite.setSize(depth.size + (hash(n, 20 + i) < 0.25 ? 1 : 0), depth.size);
        box.addChild(sprite);
        return sprite;
      });
      return { ...depth, box, sprites, seed: 31 * (i + 1) };
    });
  }

  /** `amount` 0..1: there are none in the frost. */
  update(amount: number, beastX: number, ms: number, camera: Camera): void {
    this.far.visible = this.near.visible = amount > 0.02;
    if (!this.far.visible) return;
    this.#time += ms / 1000;
    const time = this.#time;
    const { zoom } = camera;
    const width = camera.width / zoom + 20;
    const height = camera.height / zoom + 20;
    for (const { box, sprites, seed, share, alpha } of this.#depths) {
      box.scale.set(zoom);
      const along = (beastX + camera.x) * share;
      for (let n = 0; n < sprites.length; n++) {
        const sprite = sprites[n]!;
        const drift = 3 + 7 * hash(n, seed + 1);
        const x = hash(n, seed) * width - along - time * drift + 9 * Math.sin(time * 0.4 + n);
        const y =
          hash(n, seed + 2) * height +
          time * (1.5 + 3 * hash(n, seed + 3)) +
          camera.y * share +
          6 * Math.sin(time * 0.7 + n * 1.9);
        const left = x - Math.floor(x / width) * width - 10;
        sprite.x = Math.round(left * zoom) / zoom;
        sprite.y = Math.round((y - Math.floor(y / height) * height - 10) * zoom) / zoom;
        // They light up as they turn, and more so towards the sun.
        const glint = 0.45 + 0.55 * Math.sin(time * (0.8 + hash(n, seed + 4)) + n * 2.4);
        sprite.alpha = amount * alpha * Math.max(0, glint) * (0.35 + (0.65 * left) / width);
      }
    }
  }
}
