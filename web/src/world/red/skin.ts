import { BEAST_JOINTS, beast, red, type SpriteSpec } from '../../assets/manifest';
import type { Fur } from '../beast/fur';
import { clamp, smoothstep } from '../math';
import type { TextureStore } from '../scene';
import type { Tide } from './tide';

/** Color of the whole coat when it is caked with blood. */
const CAKED = [0.82, 0.66, 0.67] as const;

type MakeFur = (spec: SpriteSpec, corner: readonly [number, number], loose: number, late: boolean) => Fur;

/** Which piece spreads during which part of the change. */
const TURNS = { fringe: [0, 0.55], marks: [0.25, 0.85], blanket: [0.5, 1], head: [0.1, 1] } as const;

/** The coat of the red beast: matted fringe, painted signs, another blanket, and a darker color all over. */
export class Skin {
  readonly marks: Fur;
  readonly fringe: Fur;
  readonly blanket: Fur;
  /** How much of the head has changed, 0..1. */
  head = 0;
  /** Color to lay over every part of the beast. */
  tint = 0xffffff;
  readonly #drawn: Record<keyof typeof TURNS, boolean>;

  constructor(textures: TextureStore, fur: MakeFur) {
    const [x, y] = BEAST_JOINTS.blanket;
    const [atX, atY] = beast.blanket.at;
    this.marks = fur(red.marks, [0, 0], 0.25, false);
    this.fringe = fur(red.fringe, BEAST_JOINTS.fringe, 1, true);
    this.blanket = fur(red.blanket, [x - atX, y - atY], 0.5, true);
    this.#drawn = {
      marks: textures.has(red.marks),
      fringe: textures.has(red.fringe),
      blanket: textures.has(red.blanket),
      head: textures.has(red.head),
    };
  }

  update({ crimson }: Tide): void {
    const turned = (piece: keyof typeof TURNS): number => {
      const [from, to] = TURNS[piece];
      return this.#drawn[piece] ? smoothstep(from, to, crimson) : 0;
    };
    this.marks.shown = turned('marks');
    this.fringe.shown = turned('fringe');
    this.blanket.shown = turned('blanket');
    this.head = turned('head');
    let tint = 0;
    for (const part of CAKED) tint = (tint << 8) | Math.round(255 * clamp(1 - (1 - part) * crimson, 0, 1));
    this.tint = tint;
  }
}
