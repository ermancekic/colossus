import { Container, Sprite } from 'pixi.js';
import { landExtras } from '../../assets/manifest';
import type { Camera } from '../camera';
import { hash } from '../math';
import type { TextureStore } from '../scene';

const KINDS = [
  { spec: landExtras['cloud-0'], drift: 2.6, low: 318, high: 268 },
  { spec: landExtras['cloud-1'], drift: 1.9, low: 290, high: 236 },
  { spec: landExtras['cloud-2'], drift: 1.3, low: 236, high: 200 },
  { spec: landExtras['cloud-3'], drift: 0.9, low: 214, high: 178 },
] as const;
const CLOUDS = 9;
/** The clouds repeat after this many units, wider than any screen shows. */
const SPAN = 1500;
/** Share of the walk that shows in clouds that far away. */
const PARALLAX = 0.02;

/** Clouds sail by themselves, also while the game is paused. */
export class Clouds {
  readonly view = new Container();
  readonly #clouds;
  #time = 0;

  constructor(textures: TextureStore) {
    this.#clouds = Array.from({ length: CLOUDS }, (_, i) => {
      const kind = KINDS[i % KINDS.length]!;
      const sprite = new Sprite(textures.one(kind.spec));
      sprite.y = -Math.round(kind.high + (kind.low - kind.high) * hash(i, 1));
      this.view.addChild(sprite);
      return { sprite, drift: kind.drift * (0.8 + 0.4 * hash(i, 2)), start: ((i + hash(i, 3) * 0.7) / CLOUDS) * SPAN };
    });
  }

  fit(camera: Camera): void {
    this.view.position.set(camera.centerX, camera.groundY);
    this.view.scale.set(camera.zoom);
  }

  update(beastX: number, ms: number, zoom: number): void {
    this.#time += ms / 1000;
    for (const { sprite, drift, start } of this.#clouds) {
      const x = start - drift * this.#time - beastX * PARALLAX;
      sprite.x = Math.round((x - Math.floor(x / SPAN) * SPAN - SPAN / 2) * zoom) / zoom;
    }
  }
}
