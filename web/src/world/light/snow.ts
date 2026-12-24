import { Container, Sprite, type Texture } from 'pixi.js';
import { fx } from '../../assets/manifest';
import type { Camera } from '../camera';
import { hash } from '../math';
import type { TextureStore } from '../scene';

const FLAKES = 170;

/** Snow that blows in ahead of the frost. Every flake follows a fixed path, nothing is simulated. */
export class Snow {
  readonly view = new Container();
  readonly #flakes: readonly { sprite: Sprite; seed: number }[];
  #time = 0;

  constructor(textures: TextureStore) {
    const kinds: readonly Texture[] = textures.tag(fx.flake, 'kind');
    this.#flakes = Array.from({ length: FLAKES }, (_, seed) => {
      // Small flakes are more frequent than stars.
      const sprite = new Sprite(kinds[Math.floor(hash(seed, 9) ** 2 * kinds.length)]);
      this.view.addChild(sprite);
      return { sprite, seed };
    });
  }

  fit(camera: Camera): void {
    this.view.position.set(camera.centerX, camera.groundY);
    this.view.scale.set(camera.zoom);
  }

  /** `amount` 0..1. */
  update(amount: number, beastX: number, ms: number, camera: Camera): void {
    this.view.visible = amount > 0.01;
    if (!this.view.visible) return;
    this.#time += ms / 1000;
    const width = camera.right - camera.left + 20;
    const height = 40 - camera.top;
    const wanted = amount * FLAKES;
    for (const { sprite, seed } of this.#flakes) {
      sprite.visible = seed < wanted;
      if (!sprite.visible) continue;
      const fall = 26 + 34 * hash(seed, 1);
      const near = 0.4 + 0.9 * hash(seed, 2);
      const x =
        hash(seed, 3) * width + this.#time * (18 + 30 * near) - beastX * near + 7 * Math.sin(this.#time * 1.3 + seed);
      const y = hash(seed, 4) * height + this.#time * fall;
      sprite.x = Math.round((camera.left - 10 + (x - Math.floor(x / width) * width)) * camera.zoom) / camera.zoom;
      sprite.y = Math.round((camera.top - 5 + (y - Math.floor(y / height) * height)) * camera.zoom) / camera.zoom;
    }
  }
}
