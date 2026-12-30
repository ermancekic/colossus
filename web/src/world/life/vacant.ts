import { Container, Sprite, type Texture } from 'pixi.js';
import { peopleExtras } from '../../assets/manifest';
import type { Scene } from '../scene';
import { bubbleAround } from './bubble';
import { LACKS, type Building } from './building';
import { iconOf } from './clips';
import { approach } from '../math';
import type { Town } from './town';

/** A post may be empty for so long before it shows: people change places all the time. */
const PATIENCE_MS = 3500;
const APPEARS_MS = 200;
/** Pixels between the roof and the tail of the bubble, and beside the middle of the house. */
const ABOVE = 1;
const ASIDE = -3;

interface Sign {
  readonly sprite: Sprite;
  /** Pixels from the foot of the house to its roof in the middle. */
  readonly roof: number;
  waited: number;
  shown: number;
}

/** Between masts and flags the roof itself is lower. */
function roofOf({ silhouette, width, height }: Building): number {
  const middle = Math.floor(width / 2) + ASIDE;
  for (let y = 0; y < height; y++) {
    for (let x = middle - 1; x <= middle + 1; x++) if (silhouette.covers(x, y)) return height - y;
  }
  return height;
}

/** A speech bubble right above every house that waits for somebody to work in it. */
export class Vacant {
  readonly #scene: Scene;
  readonly #town: Town;
  readonly #nobody: Texture;
  readonly #box = new Container();
  readonly #signs = new Map<number, Sign>();

  constructor(scene: Scene, town: Town) {
    this.#scene = scene;
    this.#town = town;
    this.#nobody = bubbleAround(
      scene.textures.tag(peopleExtras.thought, 'tired')[0]!,
      iconOf(scene.textures, 'people_minus'),
    );
    scene.layers.signs.addChild(this.#box);
  }

  update(clock: number, step: number): void {
    const { zoom, back } = this.#scene;
    this.#box.x = back.thrust;
    for (const building of this.#town.all()) {
      const { id, flags, root } = building;
      const empty = (flags & LACKS) !== 0;
      let sign = this.#signs.get(id);
      if (!empty && !sign) continue;
      if (!sign) {
        const sprite = this.#box.addChild(new Sprite({ texture: this.#nobody, visible: false }));
        sprite.anchor.copyFrom(this.#nobody.defaultAnchor!);
        sign = { sprite, roof: roofOf(building), waited: 0, shown: 0 };
        this.#signs.set(id, sign);
      }
      sign.waited = empty ? sign.waited + step : 0;
      sign.shown = approach(sign.shown, sign.waited > PATIENCE_MS ? 1 : 0, step / APPEARS_MS);
      const { sprite, shown } = sign;
      sprite.visible = shown > 0;
      if (!sprite.visible) continue;
      const bob = Math.round(Math.sin(clock * 0.0025 + id) * 1.2);
      const y = root.y - sign.roof - ABOVE - 4 * (shown - 1);
      sprite.position.set(root.x + ASIDE, Math.round(y * zoom) / zoom + bob);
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
    this.#nobody.destroy(true);
  }
}
