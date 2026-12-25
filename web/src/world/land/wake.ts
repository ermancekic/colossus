import { Container, type Texture } from 'pixi.js';
import { landExtras } from '../../assets/manifest';
import type { Camera } from '../camera';
import type { TextureStore } from '../scene';
import type { Color } from './backdrop';
import { Distant } from './distant';

const FRAME_MS = 520;
/** It stands behind the mountains of the range: foot above the walking line, and how it follows the camera. */
const FOOT = 40;
const PARALLAX = 0.03;
const SINK = 0.36;
/** Units its crest reaches into the picture at first and in the end, and the distance between two crests. */
const REACHES = [70, 190] as const;
const APART = 128;
const CRESTS = 3;
const NO_FROST = -1e6;

/** On the last stretch the frost can be seen behind us all the time: a wave on the horizon, as high as the mountains. */
export class Wake {
  readonly view = new Container();
  readonly #frames: readonly Texture[];
  readonly #crests: readonly Distant[];

  constructor(textures: TextureStore) {
    this.#frames = textures.tag(landExtras.frost, 'roll');
    this.#crests = Array.from({ length: CRESTS }, () => new Distant(this.#frames[0]!, 0));
    // The ones farther back rise behind the first.
    for (const crest of this.#crests.toReversed()) this.view.addChild(crest.view);
  }

  /** `last` 0..1: how far the last stretch has come. `shown` 0..1. */
  update(last: number, shown: number, air: Color, clock: number, camera: Camera): void {
    this.view.visible = shown > 0.01;
    if (!this.view.visible) return;
    const { w } = landExtras.frost;
    const edge = camera.home.left + REACHES[0] + (REACHES[1] - REACHES[0]) * last;
    this.#crests.forEach((crest, i) => {
      crest.show(this.#frames[Math.floor(clock / FRAME_MS + i * 1.4) % this.#frames.length]!);
      crest.haze(air, 0.3 + 0.08 * i, 0.62, 0);
      const [anchorX] = landExtras.frost.at;
      crest.place(edge - w + anchorX - i * APART, -FOOT - 9 * (i % 2), PARALLAX, SINK, shown, NO_FROST, camera);
    });
  }
}
