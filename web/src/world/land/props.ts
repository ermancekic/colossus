import { Container, Sprite, type Texture } from 'pixi.js';
import { Head, SITESLOT_STRIDE, SiteSlot } from '../../generated/layout';
import { onGround, type Camera } from '../camera';
import { hash } from '../math';
import type { Moment } from '../scene';

/** The small things of one landscape, and the color that lies over them. */
export interface Litter {
  readonly pictures: readonly Texture[];
  readonly tint: number;
}

/** The wayside is divided into cells of this many units, each holds at most one thing. */
const CELL = 30;
const FILLED = 0.55;
/** Share of the things that stand on the near side of the path. */
const NEAR = 0.35;
/** Free space around a site, in units. */
const CLEARING = 44;
/** Enough for the widest screen at the smallest zoom. */
const POOL = 64;
export const FROZEN = 0xc4d6e6;
/** A footfall shakes everything within this many units, for this long. */
const SHAKE_REACH = 95;
const SHAKE_MS = 560;

/** Small things by the wayside. The same spot always holds the same thing. */
export class Props {
  /** Beyond the path, and between the path and the viewer. */
  readonly far = new Container();
  readonly near = new Container();
  readonly #litter: readonly Litter[];
  readonly #sprites: { far: Sprite; near: Sprite }[];
  /** World position, strength and age of the latest footfall. */
  readonly #shaken = { x: 0, strength: 0, age: SHAKE_MS };

  /** What there is in each landscape, in the order of `Biome`. */
  constructor(litter: readonly Litter[]) {
    this.#litter = litter;
    this.#sprites = Array.from({ length: POOL }, () => {
      const first = litter[0]!.pictures[0]!;
      const pair = { far: new Sprite(first), near: new Sprite(first) };
      this.far.addChild(pair.far);
      this.near.addChild(pair.near);
      return pair;
    });
  }

  /** A foot comes down at a world position. */
  shake(x: number, strength: number): void {
    this.#shaken.x = x;
    this.#shaken.strength = strength;
    this.#shaken.age = 0;
  }

  /** From `seam` on the landscape is `ahead`. */
  update(moment: Moment, camera: Camera, here: number, ahead: number, seam: number, frost: number): void {
    const { beastX } = moment;
    const { zoom } = camera;
    this.far.position.set(camera.centerX, camera.groundY);
    this.near.position.set(camera.centerX, camera.groundY);
    this.far.scale.set(zoom);
    this.near.scale.set(zoom);
    const shaken = this.#shaken;
    shaken.age += moment.dt;
    const calmed = Math.max(0, 1 - shaken.age / SHAKE_MS);
    const first = Math.floor((beastX + camera.left) / CELL) - 1;
    for (let i = 0; i < POOL; i++) {
      const cell = first + i;
      const pair = this.#sprites[cell - Math.floor(cell / POOL) * POOL]!;
      const x = (cell + 0.2 + 0.6 * hash(cell, 1)) * CELL;
      const shown = hash(cell) < FILLED && x - beastX < camera.right + 20 && !nearSite(moment, x);
      const isNear = hash(cell, 2) < NEAR;
      pair.far.visible = shown && !isNear;
      pair.near.visible = shown && isNear;
      if (!shown) continue;
      const sprite = isNear ? pair.near : pair.far;
      const { pictures, tint } = this.#litter[x < seam ? here : ahead]!;
      sprite.texture = pictures[pickFrom(cell, pictures.length)]!;
      const depth = hash(cell, 4);
      sprite.position.set(onGround(x, beastX, zoom), isNear ? 11 + Math.round(depth * 4) : -11 + Math.round(depth * 4));
      sprite.tint = x < frost ? FROZEN : tint;
      const away = Math.abs(x - shaken.x);
      const force = calmed > 0 && away < SHAKE_REACH ? shaken.strength * calmed * calmed * (1 - away / SHAKE_REACH) : 0;
      // It leans to and fro on its foot, and the lightest hop.
      sprite.skew.x = 0.09 * force * Math.sin(shaken.age * 0.036 - away * 0.08);
    }
  }
}

/** Different things in neighboring cells: a run of cells goes through all of them once. */
function pickFrom(cell: number, count: number): number {
  const run = Math.floor(cell / count);
  return ((cell - run * count) * 3 + Math.floor(hash(run, 3) * count)) % count;
}

function nearSite(moment: Moment, x: number): boolean {
  const { current } = moment.frame;
  const start = current[Head.SitesAt]!;
  for (let n = 0; n < current[Head.SitesLen]!; n++) {
    if (Math.abs(current[start + n * SITESLOT_STRIDE + SiteSlot.X]! / 1000 - x) < CLEARING) return true;
  }
  return false;
}
