import { Container, Sprite } from 'pixi.js';
import { war } from '../../assets/manifest';
import { clipOf, frameAt, type Clip } from '../life/clips';
import type { Town } from '../life/town';
import type { Moment, Scene } from '../scene';
import type { Bursts } from './bursts';
import type { Glow } from './glow';

/** The kettle tips before anything runs out of it. */
const TIPS_MS = 260;
const RUNS_MS = 1150;
/** Units per second it falls, and runs along the gutter. */
const PACE = 430;
const FLOWS = 520;
/** Burns on the path for a while. */
const BURNS_MS = 3400;
const LIGHT = 0xff8a30;
const TILE = war.pitch.h;

interface Pour {
  readonly building: number;
  /** Units between the kettle and where it runs down, and how long it takes to get there. */
  readonly offset: number;
  readonly delay: number;
  readonly box: Container;
  readonly tiles: Sprite[];
  x: number;
  top: number;
  age: number;
  splashed: boolean;
}

interface Patch {
  readonly sprite: Sprite;
  readonly x: number;
  age: number;
}

/**
 * Burning pitch: runs along the gutter to wherever somebody climbs, over the edge, down the flank,
 * and burns on where it hits the path.
 */
export class Pitch {
  readonly #scene: Scene;
  readonly #town: Town;
  readonly #bursts: Bursts;
  readonly #glow: Glow;
  readonly #light: Glow;
  readonly #falls = new Container();
  readonly #burns = new Container();
  readonly #fall: Clip;
  readonly #flames: Clip;
  readonly #pours: Pour[] = [];
  readonly #patches: Patch[] = [];
  #due = 0;

  /** `glow` lights up what is on the beast, `light` what is on the path. */
  constructor(scene: Scene, town: Town, bursts: Bursts, glow: Glow, light: Glow) {
    this.#scene = scene;
    this.#town = town;
    this.#bursts = bursts;
    this.#glow = glow;
    this.#light = light;
    this.#fall = clipOf(scene.textures, war.pitch, 'fall');
    this.#flames = clipOf(scene.textures, war.flames, 'small');
    scene.layers.aboveTown.addChild(this.#falls);
    scene.layers.front.addChild(this.#burns);
  }

  /** `x` of the kettle and of everybody it is meant for, units from the beast's centre. */
  pour(building: number, x: number, at: readonly number[]): void {
    for (const spot of at) {
      const box = this.#falls.addChild(new Container());
      const offset = spot - x;
      const delay = (Math.abs(offset) / FLOWS) * 1000;
      this.#pours.push({ building, offset, delay, box, tiles: [], x: 0, top: 0, age: 0, splashed: false });
    }
  }

  update(moment: Moment, step: number): void {
    for (let i = this.#pours.length - 1; i >= 0; i--) {
      const pour = this.#pours[i]!;
      pour.age += step;
      if (this.#run(pour, moment)) continue;
      pour.box.destroy({ children: true });
      this.#pours.splice(i, 1);
    }
    this.#due += step;
    const puffs = this.#due > 130;
    if (puffs) this.#due = 0;
    for (let i = this.#patches.length - 1; i >= 0; i--) {
      const patch = this.#patches[i]!;
      const { sprite, x } = patch;
      patch.age += step;
      const at = x - moment.beastX;
      if (patch.age > BURNS_MS || at < this.#scene.left - 40) {
        sprite.destroy();
        this.#patches.splice(i, 1);
        continue;
      }
      const left = 1 - patch.age / BURNS_MS;
      sprite.texture = frameAt(this.#flames, moment.clock + x * 31);
      sprite.position.set(this.#scene.groundX(x), 7);
      sprite.alpha = Math.min(1, left * 4);
      this.#light.shine(at, -8, 44, LIGHT, 0.6 * Math.min(1, left * 2));
      if (puffs) this.#bursts.smoke(at, -18, 0.8);
    }
  }

  destroy(): void {
    this.#falls.destroy({ children: true });
    this.#burns.destroy({ children: true });
  }

  /** False once the last of it has reached the ground. */
  #run(pour: Pour, { clock, beastX }: Moment): boolean {
    const building = this.#town.get(pour.building);
    if (building) {
      pour.x = building.root.x + pour.offset;
      pour.top = this.#scene.back.surface(pour.x) - 2;
    }
    const time = pour.age - TIPS_MS - pour.delay;
    if (time < 0) return true;
    const head = pour.top + (time * PACE) / 1000;
    const tail = pour.top + (Math.max(0, time - RUNS_MS) * PACE) / 1000;
    if (tail > 4) return false;
    const bottom = Math.min(4, head);
    if (head >= 4 && !pour.splashed) {
      pour.splashed = true;
      this.#land(pour.x, beastX);
    }
    const count = Math.max(0, Math.ceil((bottom - tail) / TILE));
    while (pour.tiles.length < count) pour.tiles.push(pour.box.addChild(new Sprite()));
    for (let i = 0; i < pour.tiles.length; i++) {
      const tile = pour.tiles[i]!;
      tile.visible = i < count;
      if (i >= count) continue;
      const y = Math.round(tail) + i * TILE;
      tile.texture = frameAt(this.#fall, clock + i * 35);
      tile.anchor.set(0.5, 0);
      // The last one ends where the pitch has got to.
      tile.position.set(Math.round(pour.x + Math.sin(i * 1.9 + clock * 0.004)), y);
      tile.scale.y = i === count - 1 ? Math.min(1, (bottom - y) / TILE) : 1;
    }
    this.#glow.shine(pour.x, (tail + bottom) / 2, 90, LIGHT, 0.8);
    if (Math.random() < 0.5) this.#bursts.sparks(pour.x, bottom, 2, 60);
    return true;
  }

  #land(x: number, beastX: number): void {
    this.#bursts.sparks(x, 0, 26, 150);
    this.#bursts.embers(x, -4, 40, 10);
    this.#scene.jolt(0.25);
    for (const offset of [-19, -3, 14]) {
      const sprite = this.#burns.addChild(new Sprite(this.#flames.frames[0]));
      sprite.anchor.set(0.5, 1);
      this.#patches.push({ sprite, x: x + beastX + offset, age: Math.random() * 500 });
    }
  }
}
