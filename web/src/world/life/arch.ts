import { Sprite } from 'pixi.js';
import type { SpriteSpec } from '../../assets/manifest';
import { waysideTint } from '../land/dusk';
import type { Moment, Scene } from '../scene';
import { approach } from './rows';

/** From the middle of the arch and the walking line to the foot of each pillar and to what joins them. */
const NEAR = { x: -30, y: 13 } as const;
const FAR = { x: 70, y: -5 } as const;
const SPAN = { x: 0, y: -319 } as const;
/** Half of its width, with some room. */
const REACH = 140;
/** What is left of the near pillar while it would be in the way, and how fast it goes. */
const GHOST = 0.3;
const FADE_MS = 300;
/** Units from the beast's centre within which it hides the town. */
const HIDES = 250;

export interface ArchArt {
  readonly near: SpriteSpec;
  readonly far: SpriteSpec;
  readonly span: SpriteSpec;
}

/** Something the beast walks through: one pillar before it, one behind it, and what joins them high above the town. */
export class Arch {
  readonly #scene: Scene;
  readonly #near: Sprite;
  readonly #far: Sprite;
  /** High above the town. Its picture may move. */
  readonly span: Sprite;

  constructor(scene: Scene, art: ArchArt) {
    this.#scene = scene;
    const { textures, layers } = scene;
    this.#near = layers.front.addChild(new Sprite(textures.one(art.near)));
    this.#far = layers.behind.addChildAt(new Sprite(textures.one(art.far)), 0);
    this.span = layers.air.addChildAt(new Sprite(textures.one(art.span)), 0);
  }

  /** Whether anything of an arch at this place is in the picture. */
  isSeen(worldX: number, { beastX }: Moment): boolean {
    const { left, right } = this.#scene;
    return worldX - beastX > left - REACH && worldX - beastX < right + REACH;
  }

  show(worldX: number, moment: Moment): void {
    const { tide, view } = this.#scene;
    const parts = [this.#near, this.#far, this.span];
    const visible = this.isSeen(worldX, moment);
    for (const part of parts) part.visible = visible;
    if (!visible) return;
    const x = this.#scene.groundX(worldX);
    this.#near.position.set(x + NEAR.x, NEAR.y);
    this.#far.position.set(x + FAR.x, FAR.y);
    this.span.position.set(x + SPAN.x, SPAN.y);
    // Whoever builds has to see the back, and whoever stands there would look at nothing else.
    const stays = moment.speed === 0 && Math.abs(worldX - moment.beastX) < HIDES;
    const goal = view.placing.get() || stays ? GHOST : 1;
    this.#near.alpha = approach(this.#near.alpha, goal, moment.realDt / FADE_MS);
    for (const part of parts) part.tint = waysideTint(tide.crimson, tide.reign);
  }

  destroy(): void {
    for (const part of [this.#near, this.#far, this.span]) part.destroy();
  }
}
