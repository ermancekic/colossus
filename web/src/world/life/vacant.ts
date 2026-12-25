import { Container, Sprite, type Texture } from 'pixi.js';
import { uiWar } from '../../assets/manifest';
import type { Scene } from '../scene';
import { LACKS } from './building';
import { approach } from './rows';
import type { Town } from './town';

/** A post may be empty for so long before it shows: people change places all the time. */
const PATIENCE_MS = 3500;
const APPEARS_MS = 200;
/** Pixels above the roof. */
const ABOVE = 9;

interface Sign {
  readonly sprite: Sprite;
  waited: number;
  shown: number;
}

/** A small sign above every house that waits for somebody to work in it. */
export class Vacant {
  readonly #scene: Scene;
  readonly #town: Town;
  readonly #nobody: Texture;
  readonly #box = new Container();
  readonly #signs = new Map<number, Sign>();

  constructor(scene: Scene, town: Town) {
    this.#scene = scene;
    this.#town = town;
    this.#nobody = scene.textures.tag(uiWar.iconsWar, 'people_minus')[0]!;
    scene.layers.air.addChild(this.#box);
  }

  update(clock: number, step: number): void {
    const { zoom, back } = this.#scene;
    this.#box.x = back.thrust;
    for (const { id, flags, root, height } of this.#town.all()) {
      const empty = (flags & LACKS) !== 0;
      let sign = this.#signs.get(id);
      if (!empty && !sign) continue;
      if (!sign) {
        const sprite = this.#box.addChild(new Sprite({ texture: this.#nobody, visible: false }));
        sprite.anchor.set(0.5, 1);
        sign = { sprite, waited: 0, shown: 0 };
        this.#signs.set(id, sign);
      }
      sign.waited = empty ? sign.waited + step : 0;
      sign.shown = approach(sign.shown, sign.waited > PATIENCE_MS ? 1 : 0, step / APPEARS_MS);
      const { sprite, shown } = sign;
      sprite.visible = shown > 0;
      if (!sprite.visible) continue;
      const bob = Math.round(Math.sin(clock * 0.0025 + id) * 1.2);
      sprite.position.set(root.x, Math.round((root.y - height - ABOVE * shown) * zoom) / zoom + bob);
      sprite.alpha = shown;
    }
    if (this.#signs.size === 0) return;
    for (const [id, { sprite }] of this.#signs) {
      if (this.#town.get(id)) continue;
      sprite.destroy();
      this.#signs.delete(id);
    }
  }

  destroy(): void {
    this.#box.destroy({ children: true });
  }
}
