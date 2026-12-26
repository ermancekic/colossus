import { Particle, ParticleContainer, type BLEND_MODES, type Container, type Texture } from 'pixi.js';

/** Something small that is there for a while. */
export interface Speck {
  readonly quad: Particle;
  age: number;
  /** Milliseconds it lasts. Gone, and free to be used again, once `age` has reached it. */
  life: number;
}

/**
 * A fixed number of small pictures in one draw call. They are used in turn, so
 * when all are busy the oldest one makes room. Costs nothing while none is seen.
 * All pictures must come from the same atlas.
 */
export class Specks<T extends Speck> {
  readonly #view: ParticleContainer;
  readonly #all: readonly T[];
  #next = 0;

  constructor(parent: Container, capacity: number, texture: Texture, make: (quad: Particle) => T, blend?: BLEND_MODES) {
    this.#all = Array.from({ length: capacity }, () => make(new Particle({ texture, alpha: 0 })));
    this.#view = new ParticleContainer({
      particles: this.#all.map(({ quad }) => quad),
      dynamicProperties: { vertex: true, position: true, uvs: true, color: true },
      visible: false,
    });
    if (blend) this.#view.blendMode = blend;
    // What never changes about them is handed over only this once. Without it nothing is drawn at all.
    this.#view.update();
    parent.addChild(this.#view);
  }

  /** A fresh one, unseen until it is drawn. */
  take(): T {
    const speck = this.#all[this.#next]!;
    this.#next = (this.#next + 1) % this.#all.length;
    speck.age = 0;
    speck.quad.alpha = 0;
    this.#view.visible = true;
    return speck;
  }

  /** Lets time pass and draws everything that is still there. */
  update(step: number, draw: (speck: T, step: number) => void): void {
    if (!this.#view.visible) return;
    let busy = false;
    for (const speck of this.#all) {
      if (speck.age >= speck.life) continue;
      speck.age += step;
      if (speck.age < speck.life) {
        busy = true;
        draw(speck, step);
      } else {
        speck.quad.alpha = 0;
      }
    }
    this.#view.visible = busy;
  }

  destroy(): void {
    this.#view.destroy();
  }
}

/** Takes it out of the picture at once. */
export function end(speck: Speck): void {
  speck.age = speck.life;
  speck.quad.alpha = 0;
}
