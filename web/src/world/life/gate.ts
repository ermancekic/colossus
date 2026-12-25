import { Sprite } from 'pixi.js';
import { sites } from '../../assets/manifest';
import { Head } from '../../generated/layout';
import { waysideTint } from '../land/dusk';
import type { Moment, Scene } from '../scene';
import { clipOf, frameAt, type Clip } from './clips';

/**
 * Units from the gate to the goal of the journey. The goal is where the beast
 * lies down, and by then it has walked through with its tail.
 */
const BEFORE_GOAL = 590;
/** From the middle of the gate and the walking line to the foot of each stone and to the lintel. */
const NEAR = { x: -30, y: 13 } as const;
const FAR = { x: 70, y: -5 } as const;
const LINTEL = { x: 0, y: -319 } as const;
const GHOST = 0.3;
/** Half of its width, with some room. */
const REACH = 140;

/** The gate to the Sunvale: one stone before the beast, one behind it, and a lintel high above the town. */
export class Gate {
  readonly #scene: Scene;
  readonly #near: Sprite;
  readonly #far: Sprite;
  readonly #lintel: Sprite;
  readonly #sway: Clip;
  /** World position, `null` while there is none in the picture. */
  #x: number | null = null;

  constructor(scene: Scene) {
    this.#scene = scene;
    const { textures, layers } = scene;
    this.#sway = clipOf(textures, sites.gateGarland, 'sway');
    this.#near = layers.front.addChild(new Sprite(textures.one(sites.gateNear)));
    this.#far = layers.behind.addChildAt(new Sprite(textures.one(sites.gateFar)), 0);
    this.#lintel = layers.air.addChildAt(new Sprite(this.#sway.frames[0]), 0);
  }

  update({ frame: { current }, beastX, clock }: Moment): void {
    const { left, right, tide, view } = this.#scene;
    const seen = (x: number) => x - beastX > left - REACH && x - beastX < right + REACH;
    // Whoever travels on gets another goal, but the gate they have come through stays where it is.
    if (this.#x === null || !seen(this.#x)) this.#x = current[Head.GoalX]! / 1000 - BEFORE_GOAL;
    const visible = seen(this.#x);
    for (const part of [this.#near, this.#far, this.#lintel]) part.visible = visible;
    if (!visible) return;
    const x = this.#scene.groundX(this.#x);
    this.#near.position.set(x + NEAR.x, NEAR.y);
    // Whoever builds has to see the back.
    this.#near.alpha = view.placing.get() ? GHOST : 1;
    this.#far.position.set(x + FAR.x, FAR.y);
    this.#lintel.position.set(x + LINTEL.x, LINTEL.y);
    this.#lintel.texture = frameAt(this.#sway, clock);
    this.#near.tint = this.#far.tint = this.#lintel.tint = waysideTint(tide.crimson, tide.reign);
  }

  destroy(): void {
    for (const part of [this.#near, this.#far, this.#lintel]) part.destroy();
  }
}
