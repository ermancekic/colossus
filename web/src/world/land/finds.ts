import { Container, Sprite } from 'pixi.js';
import type { Camera } from '../camera';
import type { Lamps } from '../light/lamps';
import { clipOf, frameAt, type Clip } from '../life/clips';
import { hash } from '../math';
import type { Moment, TextureStore } from '../scene';
import type { Landscape } from './lands';
import { FROZEN } from './props';

/** The earth is divided into cells of this many units, each holds at most one thing, somewhere around its middle. */
const CELL = 168;
const STRAYS = 30;
const FILLED = 0.88;
/** Units from the upper edge of the earth to that of the picture. Some of them reach up to the grass. */
const DEPTH = 6;
/** Half the width of a picture, and as much on both sides of the border between two landscapes stays empty. */
const HALF = 48;
const BORDER = HALF + 24;
/** How brightly it shines out of the earth, 0..1. */
const GLOWS = 0.8;
/** Enough for the widest screen at the smallest zoom. */
const POOL = 24;

/** What lies hidden under the road. The same spot always holds the same thing. */
export class Finds {
  readonly view = new Container({ label: 'finds' });
  readonly #parallax: number;
  readonly #lands: readonly {
    readonly things: readonly { readonly clip: Clip; readonly glow: Landscape['glows'][string] | undefined }[];
    readonly top: number;
  }[];
  readonly #sprites: readonly Sprite[];

  /** `lands`: in the order of `Biome`. `parallax`: that of the earth, which begins `overlaps` units higher than the grass ends. */
  constructor(textures: TextureStore, lands: readonly Landscape[], parallax: number, overlaps: number) {
    this.#parallax = parallax;
    this.#lands = lands.map(({ art: { finds }, glows, rises }) => ({
      things: textures.has(finds)
        ? Object.keys(finds.tags!).map((tag) => ({ clip: clipOf(textures, finds, tag), glow: glows[tag] }))
        : [],
      top: DEPTH + overlaps - rises,
    }));
    this.#sprites = Array.from({ length: POOL }, () => this.view.addChild(new Sprite({ visible: false })));
  }

  /** `top`: screen row of the upper edge of the earth. From `seam` on the landscape is `ahead`, so much of which has appeared. */
  update(
    moment: Moment,
    camera: Camera,
    lamps: Lamps,
    top: number,
    here: number,
    ahead: number,
    seam: number,
    shown: number,
  ): void {
    const { beastX, frost, clock } = moment;
    const { zoom, homeX } = camera;
    this.view.visible = top < camera.height;
    if (!this.view.visible) return;
    const parallax = this.#parallax;
    // Rounded like the earth, or they would tremble in it.
    const moved = Math.round(beastX * parallax * zoom) + camera.slide(parallax);
    const base = Math.floor(moved / zoom);
    this.view.position.set(homeX - moved + base * zoom, top);
    this.view.scale.set(zoom);
    const [left, right] = [base - homeX / zoom - HALF, base + (camera.width - homeX) / zoom + HALF];
    const first = Math.floor(left / CELL);
    for (let i = 0; i < POOL; i++) {
      const cell = first + i;
      const sprite = this.#sprites[cell - Math.floor(cell / POOL) * POOL]!;
      const x = Math.round((cell + 0.5) * CELL + STRAYS * (2 * hash(cell, 7) - 1));
      const beyond = x - seam * parallax;
      const land = this.#lands[beyond < 0 ? here : ahead]!;
      const { things } = land;
      sprite.visible = hash(cell, 5) < FILLED && x < right && Math.abs(beyond) > BORDER && things.length > 0;
      if (!sprite.visible) continue;
      const { clip, glow } = things[nextOf(cell, things.length)]!;
      sprite.texture = frameAt(clip, clock + 1_000 * hash(cell, 6));
      sprite.anchor.set(0.5, 0);
      sprite.position.set(x - base, land.top);
      // The frost stands at the same place of the screen for whatever is near and far. It puts out every light.
      const frozen = x < frost + (parallax - 1) * (beastX + camera.x);
      sprite.tint = frozen ? FROZEN : 0xffffff;
      sprite.alpha = beyond < 0 ? 1 : shown;
      if (!glow || frozen) continue;
      const [atX, atY, radius, color] = glow;
      const lit = [this.view.x + (x - base - HALF + atX) * zoom, top + (land.top + atY) * zoom] as const;
      lamps.shine(
        (lit[0] - camera.centerX) / zoom,
        (lit[1] - camera.groundY) / zoom,
        radius,
        color,
        GLOWS * sprite.alpha,
      );
    }
  }
}

/**
 * One round after the other through all of them, so a thing and its like are as far apart as can be.
 * In every second round neighbors change places, or one would soon know what comes next.
 */
export function nextOf(cell: number, count: number): number {
  const round = Math.floor(cell / count);
  const place = cell - round * count;
  // Three does not divide seven or eight. What is alike in the manifest does not lie side by side.
  return (3 * (round % 2 === 0 ? place : Math.min(place ^ 1, count - 1))) % count;
}
