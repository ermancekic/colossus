import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { war } from '../../assets/manifest';
import { JOB } from '../../generated/types';
import type { Building } from '../life/building';
import type { Town } from '../life/town';
import type { Scene } from '../scene';

const BOWMAN = JOB.indexOf('bowman') + 1;
/** Row of the picture at which the rim of the basket begins. */
const RIM = 19;
/** Feet of the archers above the foot of the nest. */
const FLOOR = 24;
const ROOM = 13;

interface Rim {
  readonly sprite: Sprite;
  readonly building: Building;
}

/** The front of each archers' nest, drawn once more over whoever stands in the basket. */
export class Nests {
  readonly #town: Town;
  readonly #box = new Container();
  readonly #cuts = new Map<Texture, Texture>();
  #rims: Rim[] = [];
  #layout = -1;

  constructor(scene: Scene, town: Town) {
    this.#town = town;
    scene.layers.town.addChild(this.#box);
  }

  /**
   * Pixels somebody with this job (0 none, 1 + `Job`) stands above the floor at `x`. Asked before the rims
   * are drawn, so the town answers: a rim may still belong to a nest that has just been lost.
   */
  height(job: number, x: number): number {
    if (job !== BOWMAN) return 0;
    for (const { kind, finished, root } of this.#town.all()) {
      if (kind === 'nest' && finished && Math.abs(root.x - x) < ROOM) return FLOOR;
    }
    return 0;
  }

  update(): void {
    if (this.#layout !== this.#town.layout) this.#rebuild();
    for (const { sprite, building } of this.#rims) {
      const { shape, root } = building;
      sprite.texture = this.#cut(shape.texture);
      sprite.position.copyFrom(root.position);
      sprite.skew.copyFrom(shape.skew);
      sprite.tint = shape.tint;
    }
  }

  destroy(): void {
    this.#box.destroy({ children: true });
    for (const cut of this.#cuts.values()) cut.destroy();
  }

  #rebuild(): void {
    this.#layout = this.#town.layout;
    for (const { sprite } of this.#rims) sprite.destroy();
    this.#rims = [];
    for (const building of this.#town.all()) {
      if (building.kind !== 'nest' || !building.finished) continue;
      const sprite = this.#box.addChild(new Sprite());
      sprite.anchor.set(0.5, 1);
      this.#rims.push({ sprite, building });
    }
  }

  #cut(texture: Texture): Texture {
    let cut = this.#cuts.get(texture);
    if (!cut) {
      const { x, y } = texture.frame;
      const frame = new Rectangle(x, y + RIM, war.nest.w, war.nest.h - RIM);
      cut = new Texture({ source: texture.source, frame });
      this.#cuts.set(texture, cut);
    }
    return cut;
  }
}
