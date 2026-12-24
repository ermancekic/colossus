import { Container, Sprite, Texture } from 'pixi.js';
import { fx } from '../../assets/manifest';
import { hash, lerp, smoothstep } from '../math';
import type { Point, TextureStore } from '../scene';

const PIECES = 150;
/** The first one falls after this time, the last one after the second. */
const FIRST_MS = 3200;
const LAST_MS = 26_000;
const FALL_MS = 4600;
const FALL_HEIGHT = 170;
/** Ends of the back on which things can lie, and of the ground around the body. */
const BACK = [-182, 186] as const;
const GROUND = [-250, 330] as const;
const SNOW = [0xffffff, 0xe4eef4, 0xcfdfea];

/** Leaves or snow that come down on the beast when it has died, and stay. */
export class Settling {
  readonly view = new Container();
  readonly #sprites: readonly Sprite[];
  readonly #leaves: readonly Texture[];
  #snow: boolean | null = null;

  constructor(textures: TextureStore) {
    this.#leaves = textures.tag(fx.leaf, 'turn');
    this.#sprites = Array.from({ length: PIECES }, () =>
      this.view.addChild(new Sprite({ texture: Texture.WHITE, visible: false })),
    );
    this.view.visible = false;
  }

  /** `age`: milliseconds since it lay down for good. `head`: spots on top of the head. */
  update(age: number, cold: boolean, surface: (x: number) => number, head: readonly Point[]): void {
    this.view.visible = age > 0;
    if (!this.view.visible) {
      this.#snow = null;
      return;
    }
    this.#snow ??= cold;
    // Snow covers more than leaves do.
    const count = this.#snow ? PIECES : PIECES / 4;
    for (let i = 0; i < PIECES; i++) {
      const sprite = this.#sprites[i]!;
      const fallen = (age - lerp(FIRST_MS, LAST_MS, hash(i, 81))) / FALL_MS;
      sprite.visible = i < count && fallen > 0;
      if (!sprite.visible) continue;
      const place = hash(i, 82);
      let x: number;
      let y: number;
      if (place < 0.6) {
        x = lerp(BACK[0], BACK[1], hash(i, 83));
        y = surface(x) + 1 + hash(i, 84) * 5;
      } else if (place < 0.78) {
        const spot = head[Math.floor(hash(i, 83) * head.length)]!;
        x = spot.x + 6 * (hash(i, 85) - 0.5);
        y = spot.y + 1;
      } else {
        x = lerp(GROUND[0], GROUND[1], hash(i, 83));
        y = 3 + hash(i, 84) * 7;
      }
      const left = 1 - Math.min(1, fallen);
      const sway = this.#snow ? 5 : 13;
      sprite.position.set(
        Math.round(x + left * (24 + sway * Math.sin(fallen * 9 + i))),
        Math.round(y - left * FALL_HEIGHT),
      );
      sprite.alpha = smoothstep(0, 0.2, fallen);
      if (this.#snow) {
        sprite.tint = SNOW[i % SNOW.length]!;
        sprite.setSize(left > 0 ? 1 : 3 + Math.floor(hash(i, 86) * 7), 1);
      } else {
        sprite.texture = this.#leaves[(left > 0 ? Math.floor(fallen * 12) + i : i) % this.#leaves.length]!;
        sprite.anchor.set(0.5);
      }
    }
  }
}
