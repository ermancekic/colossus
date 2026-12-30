import { Container, Sprite, type Texture } from 'pixi.js';
import { city, red } from '../../assets/manifest';
import type { Scene } from '../scene';
import type { Building } from './building';
import { HOOKS, type PicturePoint } from './building-points';
import { lerp } from '../math';
import { scatter } from './rows';
import type { Town } from './town';

const LENGTH = city.bunting.w;
/** A string may be shorter or longer than drawn by this much. */
const STRETCH = 12;
/** Rows it hangs lower in the middle. */
const SAGS = 3;

export interface Garland {
  readonly sprite: Sprite;
  readonly from: Building;
  readonly fromHook: PicturePoint;
  readonly to: Building;
  readonly toHook: PicturePoint;
}

/** Bunting from roof to roof. Hung anew whenever the town changes. */
export class Garlands {
  readonly #scene: Scene;
  readonly #town: Town;
  readonly #box = new Container();
  /** Places for whatever else hangs in the town, behind and before the strings. The people come before all of it. */
  readonly behind = new Container();
  readonly before = new Container();
  readonly #pennants: Texture;
  readonly #rags: Texture;
  #garlands: Garland[] = [];
  #layout = -1;

  constructor(scene: Scene, town: Town) {
    this.#scene = scene;
    this.#town = town;
    this.#pennants = scene.textures.one(city.bunting);
    this.#rags = scene.textures.one(red.bunting);
    scene.layers.town.addChild(this.behind, this.#box, this.before);
  }

  /** The strings from one house to the next. */
  get strings(): readonly Garland[] {
    return this.#garlands;
  }

  update(): void {
    if (this.#layout !== this.#town.layout) this.#hang();
    const { tide, weather } = this.#scene;
    const { crimson } = tide;
    for (const { sprite, from, fromHook, to, toHook } of this.#garlands) {
      // One string after the other is exchanged for rags and bones.
      sprite.texture = scatter(from.id, 11) < crimson ? this.#rags : this.#pennants;
      const x = from.x(fromHook);
      const y = from.y(fromHook);
      const width = to.x(toHook) - x;
      sprite.position.set(x, y);
      sprite.scale.x = width / LENGTH;
      sprite.skew.y = Math.atan2(to.y(toHook) - y, width);
      // The pennants hang from it, so the wind lifts them to its side.
      sprite.skew.x = -1.05 * weather.blows(x);
    }
  }

  destroy(): void {
    for (const box of [this.behind, this.#box, this.before]) box.destroy({ children: true });
  }

  #hang(): void {
    this.#layout = this.#town.layout;
    for (const child of this.#box.removeChildren()) child.destroy();
    const standing = [...this.#town.all()].filter((b) => b.finished).sort((a, b) => a.level - b.level || a.col - b.col);
    const homes = standing.filter((b) => HOOKS[b.kind]);
    this.#garlands = homes.flatMap((from, i) => {
      const to = homes[i + 1];
      const best = to && to.level === from.level ? bestHooks(from, to) : null;
      return best ? [{ sprite: this.#add(), from, to: to!, ...best }] : [];
    });
  }

  #add(): Sprite {
    return this.#box.addChild(new Sprite(this.#pennants));
  }
}

/** The place at `part` of the way along a string. */
export function along({ sprite, from, fromHook, to, toHook }: Garland, part: number): { x: number; y: number } {
  const y = lerp(from.y(fromHook), to.y(toHook), part) + SAGS * 4 * part * (1 - part);
  return { x: Math.round(sprite.x + part * LENGTH * sprite.scale.x), y: Math.round(y) + 1 };
}

/** The pair of hooks whose distance fits the string best. */
function bestHooks(from: Building, to: Building): { fromHook: PicturePoint; toHook: PicturePoint } | null {
  let best = null;
  let miss = STRETCH;
  for (const fromHook of HOOKS[from.kind]!) {
    for (const toHook of HOOKS[to.kind]!) {
      const width = to.x(toHook) - from.x(fromHook);
      const off = Math.abs(width - LENGTH);
      if (off < miss) [miss, best] = [off, { fromHook, toHook }];
    }
  }
  return best;
}
