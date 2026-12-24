import { Container, Sprite } from 'pixi.js';
import { city } from '../../assets/manifest';
import type { BuildingKind } from '../../generated/types';
import type { Moment, Scene } from '../scene';
import type { Building, Town } from './town';

interface Hook {
  readonly x: number;
  readonly y: number;
}

/** Where strings can be tied, counted from the top left of the building's picture. */
const HOOKS: Partial<Record<BuildingKind, readonly Hook[]>> = {
  hearth: [
    { x: 3, y: 3 },
    { x: 44, y: 4 },
  ],
  tent: [{ x: 16, y: 7 }],
  house: [
    { x: 5, y: 18 },
    { x: 43, y: 21 },
  ],
  store: [
    { x: 4, y: 7 },
    { x: 45, y: 9 },
  ],
  lift: [
    { x: 3, y: 12 },
    { x: 28, y: 12 },
  ],
  kitchen: [
    { x: 5, y: 21 },
    { x: 43, y: 13 },
  ],
  lodge: [
    { x: 6, y: 19 },
    { x: 42, y: 21 },
  ],
  drum: [
    { x: 2, y: 9 },
    { x: 28, y: 9 },
  ],
  lookout: [{ x: 18, y: 13 }],
};

/** Buildings with a lantern, and where it hangs. */
const LANTERNS: Partial<Record<BuildingKind, Hook>> = {
  house: { x: 3, y: 24 },
  kitchen: { x: 45, y: 24 },
  lift: { x: 6, y: 14 },
  store: { x: 45, y: 12 },
  deck: { x: 32, y: 14 },
};

const LENGTH = city.bunting.w;
/** A string may be shorter or longer than drawn by this much. */
const STRETCH = 12;

interface Garland {
  readonly sprite: Sprite;
  readonly from: Building;
  readonly fromHook: Hook;
  readonly to: Building;
  readonly toHook: Hook;
}

interface Lantern {
  readonly sprite: Sprite;
  readonly building: Building;
  readonly hook: Hook;
}

const hookX = (building: Building, hook: Hook) => building.root.x - building.width * 8 + hook.x;
const hookY = (building: Building, hook: Hook) => building.root.y - building.height + hook.y;

/** Bunting from roof to roof, and lanterns. Hung anew whenever the town changes. */
export class Garlands {
  readonly #scene: Scene;
  readonly #town: Town;
  readonly #box = new Container();
  #garlands: Garland[] = [];
  #lanterns: Lantern[] = [];
  #layout = -1;

  constructor(scene: Scene, town: Town, parent: Container) {
    this.#scene = scene;
    this.#town = town;
    parent.addChild(this.#box);
  }

  update(moment: Moment): void {
    if (this.#layout !== this.#town.layout) this.#hang();
    for (const { sprite, from, fromHook, to, toHook } of this.#garlands) {
      const x = hookX(from, fromHook);
      const y = hookY(from, fromHook);
      const width = hookX(to, toHook) - x;
      sprite.position.set(x, y);
      sprite.scale.x = width / LENGTH;
      sprite.skew.y = Math.atan2(hookY(to, toHook) - y, width);
    }
    for (const { sprite, building, hook } of this.#lanterns) {
      const swing = this.#scene.calm ? 0 : Math.sin(moment.clock * 0.0021 + building.id) * 0.8;
      sprite.position.set(
        hookX(building, hook) + Math.round(swing - this.#scene.back.lag * 0.12),
        hookY(building, hook),
      );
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
function bestHooks(from: Building, to: Building): { fromHook: Hook; toHook: Hook } | null {
  let best = null;
  let miss = STRETCH;
  for (const fromHook of HOOKS[from.kind]!) {
    for (const toHook of HOOKS[to.kind]!) {
      const width = (to.col - from.col) * 16 + toHook.x - fromHook.x;
      const off = Math.abs(width - LENGTH);
      if (off < miss) [miss, best] = [off, { fromHook, toHook }];
    }
  }
  return best;
}
