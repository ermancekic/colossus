import { Sprite } from 'pixi.js';
import type { SpriteSpec } from '../../assets/manifest';
import { FOESLOT_STRIDE, FoeSlot, Head } from '../../generated/layout';
import type { FrameView } from '../../sim/contract';
import { tints } from '../land/dusk';
import type { Moment, Scene } from '../scene';
import { approach } from '../math';

interface Place {
  readonly x: number;
  readonly y: number;
}

/** From the middle of the arch and the walking line to the foot of each pillar and to what joins them. */
export interface ArchShape {
  readonly near: Place;
  readonly far: Place;
  readonly span: Place;
  /** What is left of the near pillar while it would be in the way. */
  readonly ghost: number;
}

const STONE: ArchShape = { near: { x: -30, y: 13 }, far: { x: 70, y: -5 }, span: { x: 0, y: -319 }, ghost: 0.3 };
/** Half of its width, with some room. */
const REACH = 140;
/** How fast it goes. */
const FADE_MS = 300;
/** Units from the beast's centre to its tail and to where its head begins. Its muzzle is where it carries it. */
const TAIL = -205;
const HEAD = 175;

export interface ArchArt {
  readonly near: SpriteSpec;
  readonly far: SpriteSpec;
  readonly span: SpriteSpec;
}

/** Something the beast walks through: one pillar before it, one behind it, and what joins them high above the town. */
export class Arch {
  readonly #scene: Scene;
  readonly #shape: ArchShape;
  readonly #near: Sprite;
  readonly #far: Sprite;
  /** Half of the width of the near pillar. */
  readonly #half: number;
  /** High above the town. Its picture may move. */
  readonly span: Sprite;

  constructor(scene: Scene, art: ArchArt, shape = STONE) {
    this.#scene = scene;
    this.#shape = shape;
    const { textures, layers } = scene;
    this.#half = art.near.w / 2;
    // Before the beast, but behind everybody who walks on the road.
    this.#near = layers.front.addChildAt(new Sprite(textures.one(art.near)), 0);
    this.#far = layers.behind.addChildAt(new Sprite(textures.one(art.far)), 0);
    this.span = layers.air.addChildAt(new Sprite(textures.one(art.span)), 0);
    for (const part of [this.#near, this.#far, this.span]) part.visible = false;
  }

  /** Whether anything of an arch at this place is in the picture. */
  isSeen(worldX: number, { beastX }: Moment): boolean {
    const { left, right } = this.#scene;
    return worldX - beastX > left - REACH && worldX - beastX < right + REACH;
  }

  show(worldX: number, moment: Moment): void {
    const parts = [this.#near, this.#far, this.span];
    const visible = this.isSeen(worldX, moment);
    for (const part of parts) part.visible = visible;
    if (!visible) return;
    const x = this.#scene.groundX(worldX);
    const { near, far, span, ghost } = this.#shape;
    this.#near.position.set(x + near.x, near.y);
    this.#far.position.set(x + far.x, far.y);
    this.span.position.set(x + span.x, span.y);
    const goal = this.#isInTheWay(worldX - moment.beastX + near.x, moment) ? ghost : 1;
    this.#near.alpha = approach(this.#near.alpha, goal, moment.realDt / FADE_MS);
    for (const part of parts) part.tint = tints.wayside;
  }

  destroy(): void {
    for (const part of [this.#near, this.#far, this.span]) part.destroy();
  }

  /**
   * Whether there is more to see than the near pillar, which stands `x` units
   * from the beast's centre. The face is never hidden, and nobody who means harm.
   * Whoever builds has to see the back, and whoever stands there would look at
   * nothing else. While we just walk through, it may pass before the town, and at
   * the end of the journey it stands there in all its glory, unless the Frost has us.
   */
  #isInTheWay(x: number, { frame, speed }: Moment): boolean {
    const { view, beast, freezing } = this.#scene;
    if (frame.current[Head.Outcome] !== 0 && freezing.age < 0) return false;
    const covers = (from: number, to: number) => x + this.#half > from && x - this.#half < to;
    const muzzle = beast.nose.x;
    if (view.placing.get() || view.building.get() || isFought(frame) || covers(HEAD, muzzle)) return true;
    return speed === 0 && covers(TAIL, muzzle);
  }
}

/** Whether anybody is here who means harm, wherever they are. */
function isFought({ current }: FrameView): boolean {
  const start = current[Head.FoesAt]!;
  for (let i = 0; i < current[Head.FoesLen]!; i++) {
    if (current[start + i * FOESLOT_STRIDE + FoeSlot.Hostile] !== 0) return true;
  }
  return false;
}
