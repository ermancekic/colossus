import { Container, Sprite, Texture } from 'pixi.js';
import type { Point, Scene } from '../scene';

const GOLD = 0xf7b733;
const INK = 0x231a2b;
/** Beads around somebody, units from the middle, and how far out they begin. */
const BEADS = 20;
const RADIUS = 20;
const FROM = 64;
const CLOSES_MS = 300;
/** The middle of somebody who stands there. */
const MIDDLE = 9;

const square = (tint: number, size: number) => {
  const sprite = new Sprite({ texture: Texture.WHITE, tint, anchor: 0.5 });
  sprite.setSize(size);
  return sprite;
};

/** A ring of golden beads that closes in on somebody who has to be found in a full town. */
export class Ring {
  readonly #scene: Scene;
  readonly #box = new Container({ visible: false });
  #around: number | null = null;
  /** Milliseconds since it was drawn around them. */
  #age = 0;

  constructor(scene: Scene) {
    this.#scene = scene;
    for (let i = 0; i < BEADS; i++) this.#box.addChild(new Container()).addChild(square(INK, 5), square(GOLD, 3));
    scene.layers.aboveTown.addChild(this.#box);
  }

  /** Call with every picture, `null` for nobody. */
  show(who: (Point & { readonly id: number }) | null, realDt: number): void {
    this.#box.visible = who !== null;
    this.#age = who && who.id === this.#around ? this.#age + realDt : 0;
    this.#around = who?.id ?? null;
    if (!who) return;
    const open = this.#scene.calm ? 0 : Math.max(0, 1 - this.#age / CLOSES_MS);
    const radius = RADIUS + (FROM - RADIUS) * open * open;
    this.#box.position.set(Math.round(who.x), Math.round(who.y) - MIDDLE);
    this.#box.children.forEach((bead, i) => {
      const angle = (i / BEADS) * 2 * Math.PI;
      bead.position.set(Math.round(Math.cos(angle) * radius), Math.round(Math.sin(angle) * radius));
    });
  }

  destroy(): void {
    this.#box.destroy({ children: true });
  }
}
