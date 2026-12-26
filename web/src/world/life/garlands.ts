import { Container, Sprite, type Texture } from 'pixi.js';
import { city, red } from '../../assets/manifest';
import type { Moment, Scene } from '../scene';
import type { Building } from './building';
import { HOOKS, LANTERNS, type PicturePoint } from './building-points';
import { scatter } from './rows';
import type { Town } from './town';

const LENGTH = city.bunting.w;
/** A string may be shorter or longer than drawn by this much. */
const STRETCH = 12;

interface Garland {
  readonly sprite: Sprite;
  readonly from: Building;
  readonly fromHook: PicturePoint;
  readonly to: Building;
  readonly toHook: PicturePoint;
}

interface Lantern {
  readonly sprite: Sprite;
  readonly building: Building;
  readonly hook: PicturePoint;
}

/** Bunting from roof to roof, and lanterns. Hung anew whenever the town changes. */
export class Garlands {
  readonly #scene: Scene;
  readonly #town: Town;
  readonly #box = new Container();
  readonly #pennants: Texture;
  readonly #rags: Texture;
  #garlands: Garland[] = [];
  #lanterns: Lantern[] = [];
  #layout = -1;

  constructor(scene: Scene, town: Town) {
    this.#scene = scene;
    this.#town = town;
    this.#pennants = scene.textures.one(city.bunting);
    this.#rags = scene.textures.one(red.bunting);
    scene.layers.town.addChild(this.#box);
  }

  update(moment: Moment): void {
    if (this.#layout !== this.#town.layout) this.#hang();
    const { tide, breath, calm, back } = this.#scene;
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
    }
    for (const { sprite, building, hook } of this.#lanterns) {
      const swing = calm ? 0 : breath.slows(Math.sin(moment.clock * 0.0021 + building.id) * 0.8);
      sprite.position.set(building.x(hook) + Math.round(swing - back.lag * 0.12), building.y(hook));
    }
  }

  destroy(): void {
    this.#box.destroy({ children: true });
  }

  #hang(): void {
    this.#layout = this.#town.layout;
    for (const child of this.#box.removeChildren()) child.destroy();
    const standing = [...this.#town.all()].filter((b) => b.finished).sort((a, b) => a.level - b.level || a.col - b.col);
    this.#lanterns = standing.flatMap((building) => {
      const hook = LANTERNS[building.kind];
      return hook ? [{ sprite: this.#add(city.lantern), building, hook }] : [];
    });
    const homes = standing.filter((b) => HOOKS[b.kind]);
    this.#garlands = homes.flatMap((from, i) => {
      const to = homes[i + 1];
      const best = to && to.level === from.level ? bestHooks(from, to) : null;
      return best ? [{ sprite: this.#add(city.bunting), from, to: to!, ...best }] : [];
    });
  }

  #add(spec: (typeof city)['bunting'] | (typeof city)['lantern']): Sprite {
    return this.#box.addChild(new Sprite(this.#scene.textures.one(spec)));
  }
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
