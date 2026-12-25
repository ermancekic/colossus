import { Container, Sprite, type Texture } from 'pixi.js';
import { fx } from '../../assets/manifest';
import type { Camera } from '../camera';
import { hash } from '../math';
import type { TextureStore } from '../scene';

const FLAKES = 300;
/** So many fly in the frost itself while no wind drives them. */
const USUAL = 170;

/** Snow that blows in ahead of the frost. Every flake follows a fixed path, nothing is simulated. */
export class Snow {
  readonly view = new Container();
  readonly #flakes: readonly { sprite: Sprite; seed: number }[];
  #time = 0;
  /** The same with the wind in it. */
  #blown = 0;

  constructor(textures: TextureStore) {
    const kinds: readonly Texture[] = textures.tag(fx.flake, 'kind');
    this.#flakes = Array.from({ length: FLAKES }, (_, seed) => {
      // Small flakes are more frequent than stars.
      const sprite = new Sprite(kinds[Math.floor(hash(seed, 9) ** 2 * kinds.length)]);
      this.view.addChild(sprite);
      return { sprite, seed };
    });
  }

  /** `amount` and `wind` 0..1. */
  update(amount: number, wind: number, beastX: number, ms: number, camera: Camera): void {
    this.view.visible = amount > 0.01;
    if (!this.view.visible) return;
    this.#time += ms / 1000;
    // It comes in gusts.
    const gust = wind * (1 + 0.45 * Math.sin(this.#time * 0.9) + 0.25 * Math.sin(this.#time * 2.3));
    this.#blown += (ms / 1000) * (1 + 3.4 * gust);
    const { zoom } = camera;
    this.view.scale.set(zoom);
    const width = camera.width / zoom + 20;
    const height = camera.height / zoom + 20;
    const wanted = amount * USUAL * (1 + 0.9 * wind);
    for (const { sprite, seed } of this.#flakes) {
      sprite.visible = seed < wanted;
      if (!sprite.visible) continue;
      const fall = 26 + 34 * hash(seed, 1);
      const near = 0.4 + 0.9 * hash(seed, 2);
      const x =
        hash(seed, 3) * width +
        this.#blown * (18 + 30 * near) -
        (beastX + camera.x) * near +
        7 * Math.sin(this.#time * 1.3 + seed);
      const y = hash(seed, 4) * height + this.#time * fall + camera.y * near;
      sprite.x = Math.round((x - Math.floor(x / width) * width - 10) * zoom) / zoom;
      sprite.y = Math.round((y - Math.floor(y / height) * height - 10) * zoom) / zoom;
    }
  }
}
