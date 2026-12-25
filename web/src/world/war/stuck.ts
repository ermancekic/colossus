import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { foes } from '../../assets/manifest';
import type { Building } from '../life/building';
import type { Town } from '../life/town';
import type { Moment, Scene } from '../scene';
import { put, Turned } from './turned';

const CAPACITY = 60;
const LIFE_MS = 26_000;
const FADE_MS = 1500;
/** An arrow that has just hit trembles this long. */
const QUIVER_MS = 380;
/** Pixels at the tip that are buried. */
const DEPTH = 4;

export type Sharp = 'arrow' | 'bolt';

interface Stuck {
  readonly sprite: Sprite;
  sharp: Sharp;
  angle: number;
  /** What it sticks in, `null` for the ground and `fur` for the beast. */
  on: Building | 'fur' | null;
  /** Of the tip: from the foot of the building, the line of the back or in the world. */
  x: number;
  y: number;
  age: number;
}

/** Arrows and bolts that stay where they hit: in roofs, in the fur, in the path. */
export class StuckShots {
  readonly #scene: Scene;
  readonly #town: Town;
  readonly #inTown = new Container();
  readonly #inFur = new Container();
  readonly #inPath = new Container();
  readonly #pictures: Readonly<Record<Sharp, Turned>>;
  readonly #lengths: Readonly<Record<Sharp, number>>;
  readonly #all: Stuck[] = [];
  #next = 0;
  #beastX = 0;

  constructor(scene: Scene, town: Town) {
    this.#scene = scene;
    this.#town = town;
    const buried = (sharp: Sharp): Turned => {
      const { source, frame } = scene.textures.one(foes[sharp]);
      const shaft = new Rectangle(frame.x, frame.y, frame.width - DEPTH, frame.height);
      return new Turned(new Texture({ source, frame: shaft }));
    };
    this.#pictures = { arrow: buried('arrow'), bolt: buried('bolt') };
    this.#lengths = { arrow: foes.arrow.w - DEPTH, bolt: foes.bolt.w - DEPTH };
    scene.layers.town.addChild(this.#inTown);
    scene.layers.aboveTown.addChild(this.#inFur);
    scene.layers.front.addChild(this.#inPath);
  }

  /** The tip has come to rest at a spot, counted from the beast's centre. `angle` is where it was flying. */
  hit(sharp: Sharp, x: number, y: number, angle: number): void {
    const stuck = this.#all[this.#next] ?? this.#add();
    this.#next = (this.#next + 1) % CAPACITY;
    const surface = this.#scene.back.surface(x);
    const building = y > -20 ? null : this.#town.hit(x, y);
    stuck.on = building ?? (y > -20 ? null : 'fur');
    stuck.x = building ? x - building.root.x : stuck.on ? x : x + this.#beastX;
    stuck.y = building ? y - building.root.y : stuck.on ? Math.max(3, y - surface) : 2 + (this.#next % 5);
    stuck.sharp = sharp;
    stuck.angle = angle;
    stuck.age = 0;
    const box = building ? this.#inTown : stuck.on ? this.#inFur : this.#inPath;
    if (stuck.sprite.parent !== box) box.addChild(stuck.sprite);
  }

  update(moment: Moment, step: number): void {
    this.#beastX = moment.beastX;
    const { left } = this.#scene;
    for (const stuck of this.#all) {
      const { sprite, on } = stuck;
      stuck.age += step;
      const gone = stuck.age > LIFE_MS || (on instanceof Object && on.root.destroyed);
      sprite.visible = !gone && (on !== null || stuck.x > moment.beastX + left - 20);
      if (!sprite.visible) continue;
      const loose = Math.max(0, 1 - stuck.age / QUIVER_MS);
      const angle = stuck.angle + 0.28 * loose * Math.sin(stuck.age * 0.075);
      put(sprite, this.#pictures[stuck.sharp].at(angle));
      sprite.alpha = Math.min(1, (LIFE_MS - stuck.age) / FADE_MS);
      const back = this.#lengths[stuck.sharp] / 2;
      const x = stuck.x - Math.cos(angle) * back;
      const y = stuck.y - Math.sin(angle) * back;
      if (on === null) sprite.position.set(this.#scene.groundX(Math.round(x)), Math.round(y));
      else if (on === 'fur') sprite.position.set(Math.round(x), this.#scene.back.surface(stuck.x) + Math.round(y));
      else sprite.position.set(Math.round(on.root.x + x), Math.round(on.root.y + y));
    }
  }

  destroy(): void {
    for (const box of [this.#inTown, this.#inFur, this.#inPath]) box.destroy({ children: true });
    for (const picture of Object.values(this.#pictures)) picture.destroy();
  }

  #add(): Stuck {
    const stuck: Stuck = { sprite: new Sprite(), sharp: 'arrow', angle: 0, on: null, x: 0, y: 0, age: 0 };
    this.#all.push(stuck);
    return stuck;
  }
}
