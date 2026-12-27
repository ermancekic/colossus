import { Container, Sprite, Texture } from 'pixi.js';
import { scatter } from '../life/rows';
import type { Scene } from '../scene';

const COLOR = 0xfff0b0;
/** Pixels from one eye to the other. */
const APART = 3;
/** Milliseconds from one blink to the next, and for how long they are shut. */
const BLINKS = { every: 3700, lasts: 130 } as const;

/** Eyes that give back what little light there is. Claimed anew for every picture. */
export class Eyes {
  readonly #box = new Container({ label: 'eyes' });
  readonly #pairs: Container[] = [];
  #used = 0;

  constructor(scene: Scene) {
    scene.layers.shine.addChild(this.#box);
  }

  /** `x` and `y`: the eye that is further to the left. `id`: no two blink together. */
  open(id: number, x: number, y: number, strength: number, clock: number): void {
    const { every, lasts } = BLINKS;
    if (strength < 0.02 || (clock + every * scatter(id, 8)) % every < lasts) return;
    const pair = (this.#pairs[this.#used++] ??= this.#add());
    pair.visible = true;
    pair.position.set(x, y);
    pair.alpha = strength;
  }

  /** Call after all of them are open. */
  settle(): void {
    for (let i = this.#used; i < this.#pairs.length; i++) this.#pairs[i]!.visible = false;
    this.#used = 0;
  }

  destroy(): void {
    this.#box.destroy({ children: true });
  }

  #add(): Container {
    const pair = this.#box.addChild(new Container());
    for (const x of [0, APART]) pair.addChild(new Sprite({ texture: Texture.WHITE, tint: COLOR, x })).setSize(1, 1);
    return pair;
  }
}
