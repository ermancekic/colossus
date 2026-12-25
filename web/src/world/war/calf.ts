import { Rectangle, Sprite, Texture, type Container } from 'pixi.js';
import { wayside } from '../../assets/manifest';
import type { CompanionAct } from '../../generated/types';
import { clipOf, frameAt, type Clip } from '../life/clips';
import type { TextureStore } from '../scene';

/** Units it covers while one frame of its walk is shown. */
const STRIDE = 7.5;
/** Rows at the foot of the picture that are hidden once it lies on its belly. */
const LEGS = 26;

/** The calf of a colossus, as it stands by the wayside and as it trots along with us. */
export class Calf {
  readonly sprite: Sprite;
  readonly #stand: Clip;
  readonly #walk: Clip;
  readonly #eat: Clip;
  readonly #lying: Texture;
  #way = 0;
  #x = NaN;

  constructor(textures: TextureStore, parent: Container) {
    const clip = (tag: string) => clipOf(textures, wayside.calf, tag);
    this.#stand = clip('stand');
    this.#walk = clip('walk');
    this.#eat = clip('eat');
    // Eyes closed, legs folded under the fur.
    const { source, frame } = this.#stand.frames[1]!;
    this.#lying = new Texture({ source, frame: new Rectangle(frame.x, frame.y, frame.width, frame.height - LEGS) });
    this.sprite = parent.addChild(new Sprite({ texture: this.#stand.frames[0]!, visible: false }));
    this.sprite.anchor.set(0.5, 1);
  }

  /** `x`: world position, so that its hooves do not slide. */
  pose(act: CompanionAct, x: number, clock: number): void {
    if (Math.abs(x - this.#x) < 40) this.#way += Math.abs(x - this.#x);
    this.#x = x;
    const { frames } = this.#walk;
    this.sprite.texture =
      act === 'lie'
        ? this.#lying
        : act === 'walk'
          ? frames[Math.floor(this.#way / STRIDE) % frames.length]!
          : frameAt(act === 'eat' ? this.#eat : this.#stand, clock);
  }

  destroy(): void {
    this.#lying.destroy();
  }
}
