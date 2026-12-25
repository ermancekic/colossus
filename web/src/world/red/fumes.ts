import type { Particle } from 'pixi.js';
import { fx } from '../../assets/manifest';
import { between } from '../life/rows';
import { ease } from '../math';
import type { Scene } from '../scene';
import { Specks, type Speck } from './specks';

/** Warm blood steams pale, the breath of the Red Colossus is black, the altar smokes red. */
const TINTS = { steam: 0xf0dcd8, breath: 0x33202c, smoke: 0x7a3a40 } as const;
export type Fume = keyof typeof TINTS;

interface Puff extends Speck {
  /** Units from the beast's centre: fumes rise in its lee and go along with it for a while. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  thick: number;
}

/** What rises from blood, fire and the nostrils of the beast. */
export class Fumes {
  readonly #puffs: Specks<Puff>;
  readonly #frames;
  readonly #scene: Scene;

  constructor(scene: Scene) {
    this.#scene = scene;
    this.#frames = scene.textures.tag(fx.puff, 'smoke');
    const make = (quad: Particle): Puff => {
      quad.anchorX = quad.anchorY = 0.5;
      return { quad, age: 0, life: 0, x: 0, y: 0, vx: 0, vy: 0, thick: 1 };
    };
    this.#puffs = new Specks(scene.layers.air, 70, this.#frames[0]!, make);
  }

  /** Speeds in units per second. `thick` 0..1 is how much one can see through it. */
  rise(kind: Fume, x: number, y: number, vx: number, vy: number, thick = 0.8): void {
    const puff = this.#puffs.take();
    puff.life = 1700 * between(0.7, 1.3);
    puff.x = x + between(-3, 3);
    puff.y = y;
    puff.vx = vx * between(0.7, 1.2);
    puff.vy = vy * between(0.7, 1.2);
    puff.thick = thick;
    puff.quad.tint = TINTS[kind];
    puff.quad.scaleX = Math.random() < 0.5 ? -1 : 1;
  }

  update(step: number): void {
    this.#puffs.update(step, this.#drift);
  }

  destroy(): void {
    this.#puffs.destroy();
  }

  readonly #drift = (puff: Puff, step: number): void => {
    const { zoom } = this.#scene;
    const { quad } = puff;
    const part = puff.age / puff.life;
    // The first push is soon spent, then it only rises and falls behind.
    puff.vx += (-9 - puff.vx) * ease(step, 380);
    puff.vy += (-11 - puff.vy) * ease(step, 520);
    puff.x += (puff.vx * step) / 1000;
    puff.y += (puff.vy * step) / 1000;
    quad.texture = this.#frames[Math.floor(part * this.#frames.length)]!;
    quad.x = Math.round(puff.x * zoom) / zoom;
    quad.y = Math.round(puff.y * zoom) / zoom;
    quad.alpha = puff.thick * (1 - part * part);
  };
}
