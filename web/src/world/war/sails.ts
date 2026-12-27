import { Container, Rectangle, Texture } from 'pixi.js';
import type { SpriteSpec } from '../../assets/manifest';
import { approach } from '../math';
import type { TextureStore } from '../scene';
import { Bent, type Piece } from './bent';

/** Pixels by which they swell in the middle, and by how much that comes and goes. */
const SWELLS = 8;
const BREATHES = 1.4;

/** Sails that fill although there is no wind: they are cut out of the picture they belong to. */
export class Sails {
  readonly view = new Container({ visible: false });
  /** How full they are, 0..1. */
  full = 0;
  readonly #cloths: readonly Bent[];

  constructor(textures: TextureStore, art: SpriteSpec, pieces: readonly Piece[]) {
    const { source, frame } = textures.one(art);
    this.#cloths = pieces.map(([left, top, right, bottom]) => {
      const cut = new Rectangle(frame.x + left, frame.y + top, right - left, bottom - top);
      const cloth = new Bent(new Texture({ source, frame: cut, defaultAnchor: { x: 0, y: 1 } }));
      cloth.view.position.set(left - art.at[0], bottom - art.at[1]);
      this.view.addChild(cloth.view);
      return cloth;
    });
  }

  /** `goal`: how full they shall be, in so many milliseconds from nothing. */
  update(goal: number, step: number, lasts: number, clock: number, calm: boolean): void {
    this.full = approach(this.full, goal, step / lasts);
    this.view.visible = this.full > 0;
    const swing = SWELLS * this.full + (calm ? 0 : BREATHES * this.full * Math.sin(clock * 0.0016));
    for (const cloth of this.#cloths) cloth.bend(0, swing, 0);
  }

  tint(color: number): void {
    for (const cloth of this.#cloths) cloth.tint(color);
  }
}
