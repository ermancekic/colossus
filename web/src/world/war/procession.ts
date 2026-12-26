import { Container, Sprite } from 'pixi.js';
import { foes } from '../../assets/manifest';
import { clipOf, type Clip } from '../life/clips';
import { scatter } from '../life/rows';
import type { Scene } from '../scene';
import { FOE_LOOKS } from './foe-looks';

/** Rows of two, as they have been taught, and units from one row to the next. */
const ROWS = 20;
const APART = 23;
/** Units per second. Nobody is in a hurry. */
const PACE = 31;
/** Behind the legs of the beast, the second of each row a little farther away. */
const LANES = [-2, -7] as const;

interface Walker {
  readonly sprite: Sprite;
  readonly walk: Clip;
  /** Units behind the first of them. */
  readonly behind: number;
}

/** The whole city has got up, forms rows and walks past us to the north. */
export class Procession {
  readonly #scene: Scene;
  readonly #box = new Container({ visible: false });
  readonly #walkers: readonly Walker[];
  /** World position of the first of them, and the way they have come. */
  #from = 0;
  #way = 0;

  constructor(scene: Scene) {
    this.#scene = scene;
    const looks = [foes['hushed-0'], foes['hushed-1']].map((spec) => clipOf(scene.textures, spec, 'walk'));
    this.#walkers = Array.from({ length: 2 * ROWS }, (_, i) => {
      const sprite = this.#box.addChildAt(new Sprite(), i % 2 ? 0 : this.#box.children.length);
      sprite.scale.x = -1;
      sprite.y = LANES[i % 2]!;
      const walk = looks[scatter(i, 3) < 0.5 ? 0 : 1]!;
      return { sprite, walk, behind: APART * Math.floor(i / 2) + 6 * scatter(i, 4) };
    });
    scene.layers.behind.addChild(this.#box);
  }

  /** They come from where we are going, from beyond the edge of the picture. */
  start(beastX: number): void {
    this.#from = beastX + this.#scene.right + 20;
    this.#way = 0;
    this.#show(true);
  }

  #show(there: boolean): void {
    this.#box.visible = there;
    this.#scene.view.parade.set(there);
  }

  update(beastX: number, step: number): void {
    if (!this.#box.visible) return;
    this.#way += (PACE * step) / 1000;
    const { left, right, groundX } = this.#scene;
    const { stride } = FOE_LOOKS.hushed;
    for (const { sprite, walk, behind } of this.#walkers) {
      const x = this.#from + behind - this.#way;
      sprite.visible = x - beastX > left - 20 && x - beastX < right + 20;
      sprite.x = groundX(x);
      const texture = walk.frames[Math.floor((this.#way + 9 * behind) / stride) % walk.frames.length]!;
      sprite.texture = texture;
      sprite.anchor.copyFrom(texture.defaultAnchor!);
    }
    this.#show(this.#from + APART * ROWS - this.#way > beastX + left - 20);
  }

  destroy(): void {
    this.#show(false);
    this.#box.destroy({ children: true });
  }
}
