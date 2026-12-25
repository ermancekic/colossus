import { Container, type Texture } from 'pixi.js';
import type { Camera } from '../camera';
import type { TextureStore } from '../scene';
import type { SpriteSpec } from '../../assets/manifest';
import { LandLayer, type LayerOptions } from './layer';

export type Color = readonly [number, number, number];

/** What stands on the horizon in one landscape. `null`: there is nothing of the kind. */
export interface Scenery {
  peaks: SpriteSpec | null;
  mist: SpriteSpec | null;
  range: SpriteSpec;
  hills: SpriteSpec;
  /** Color of the air. */
  air: Color;
  /** Units by which the hills lie lower and open the view. */
  open: number;
  /** The range is one single view that must not repeat. */
  lone?: boolean;
}

/** From the horizon to the front hills. `air`: how much of it lies before the plane at its foot, and the part of that at its top. */
const PLANES = {
  peaks: { parallax: 0.02, sink: 0.34, foot: 57, below: 60, covered: 104, pale: 0.4, air: [0.36, 0.16] },
  mist: { parallax: 0.035, sink: 0.38, foot: 60, below: 0, covered: 104, drift: 1.6, pale: 0.4, air: [0.1, 1] },
  range: { parallax: 0.05, sink: 0.42, foot: 57, below: 60, covered: 66, air: [0.3, 0.1] },
  hills: { parallax: 0.14, sink: 0.52, foot: 27, below: 60, air: [0.24, 0.15], features: ['SHADE'] },
  veil: { parallax: 0.2, sink: 0.57, foot: 30, below: 0, drift: 3.4, air: [0, 0] },
} as const satisfies Record<string, LayerOptions & { air: readonly [number, number] }>;

type Plane = keyof typeof PLANES;

/** How strongly the shadows of clouds show on the hills. */
const SHADE = 0.17;

/** The far half of one landscape: everything between the sky and the trees of the middle ground. */
export class Backdrop {
  /** The highest mountains, and everything before them: clouds can pass between the two. */
  readonly high = new Container();
  readonly low = new Container();
  /** Place for things that stand behind the front hills. */
  readonly far = new Container();
  readonly air: Color;
  readonly #layers: Partial<Record<Plane, LandLayer>> = {};

  constructor(textures: TextureStore, scenery: Scenery) {
    this.air = scenery.air;
    const add = (box: Container, name: Plane, spec: SpriteSpec | null) => {
      if (!spec || !textures.has(spec)) return;
      const { air, ...options }: (typeof PLANES)[Plane] & LayerOptions = PLANES[name];
      if (name === 'range' && scenery.lone) {
        options.features = ['LONE'];
        // The hills before it lie low.
        options.covered = 0;
      }
      const layer = new LandLayer(textures.one(spec), options);
      layer.haze(scenery.air, air[0], air[1]);
      this.#layers[name] = layer;
      box.addChild(layer.view);
    };
    add(this.high, 'peaks', scenery.peaks);
    add(this.low, 'mist', scenery.mist);
    add(this.low, 'range', scenery.range);
    this.low.addChild(this.far);
    add(this.low, 'hills', scenery.hills);
    add(this.low, 'veil', scenery.mist);
    this.#layers.hills!.sunk = scenery.open;
    this.visible = false;
  }

  get visible(): boolean {
    return this.low.visible;
  }
  set visible(visible: boolean) {
    this.high.visible = this.low.visible = visible;
  }

  /** The valley borrows the hills of the landscape it is reached through. */
  borrow(hills: Texture): void {
    this.#layers.hills!.show(hills, hills);
  }

  fit(camera: Camera): void {
    for (const layer of Object.values(this.#layers)) layer.fit(camera);
  }

  /** Draws only what lies between these units from the middle of the walk. */
  crop(from: number, to: number): void {
    for (const layer of this.#list) layer.crop(from, to);
  }

  /** `slip`: units the range has moved ahead of its usual place. `along`: units the clouds have drifted. */
  update(beastX: number, camera: Camera, ms: number, frost: number, along: number, slip: number): void {
    for (const layer of this.#list) layer.scroll(beastX, camera, ms, frost, layer === this.#layers.range ? slip : 0);
    this.#layers.hills!.shade(SHADE, along);
  }
  #listed: LandLayer[] | null = null;
  get #list(): LandLayer[] {
    return (this.#listed ??= Object.values(this.#layers));
  }
}
