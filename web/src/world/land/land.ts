/** Sky, hills and ground: moves the layers and changes from one landscape to the next. */
import { Container, type Texture } from 'pixi.js';
import { highland, meadow, type SpriteSpec } from '../../assets/manifest';
import { Head } from '../../generated/layout';
import type { Camera } from '../camera';
import { approach, smoothstep } from '../math';
import type { Moment, TextureStore } from '../scene';
import { LandLayer } from './layer';

type LayerName = 'sky' | 'range' | 'hills' | 'copse' | 'pasture' | 'ground' | 'fore';

interface Band {
  name: LayerName;
  /** Movement compared to the ground. */
  parallax: number;
  /** Lower edge of the picture above the walking line, in units. */
  foot: number;
  /** Far layers blend as a whole, near ones have an edge at the exact spot, this many units wide. */
  edge: number | null;
}

/** Back to front. */
const BANDS: readonly Band[] = [
  { name: 'sky', parallax: 0, foot: -28, edge: null },
  { name: 'range', parallax: 0.04, foot: 34, edge: null },
  { name: 'hills', parallax: 0.12, foot: 30, edge: null },
  { name: 'copse', parallax: 0.3, foot: 40, edge: 90 },
  { name: 'pasture', parallax: 0.55, foot: 9, edge: 60 },
  { name: 'ground', parallax: 1, foot: -32, edge: 40 },
  { name: 'fore', parallax: 1.3, foot: -28, edge: 40 },
];

/** Same order as `Biome`. */
const BIOMES: readonly Record<LayerName, SpriteSpec>[] = [meadow, highland];

/** Far layers change over this many units before and after the edge. */
const BLEND_REACH = 700;
/** Time a landscape takes to appear when the way is chosen while it is already in sight. */
const REVEAL_MS = 1500;

export class Land {
  /** Everything behind the beast, and the grass in front of it. */
  readonly back = new Container();
  readonly front = new Container();
  readonly #layers: { band: Band; layer: LandLayer; height: number; textures: Texture[] }[];
  #here = -1;
  #ahead = -1;
  #reveal = 1;

  constructor(textures: TextureStore) {
    this.#layers = BANDS.map((band) => {
      const pictures = BIOMES.map((biome) => textures.one(biome[band.name]));
      const layer = new LandLayer(pictures[0]!, band.parallax);
      (band.name === 'fore' ? this.front : this.back).addChild(layer.view);
      return { band, layer, height: pictures[0]!.frame.height, textures: pictures };
    });
  }

  fit(camera: Camera): void {
    const { width, height, zoom, centerX, groundY } = camera;
    for (const { band, layer, height: tall } of this.#layers) {
      const top = groundY - (band.foot + tall) * zoom;
      // The nearest layers go on below the screen, so that a jolt never uncovers its edge.
      const bottom = band.foot < 0 ? height + 24 : groundY - band.foot * zoom;
      layer.place(width, centerX, zoom, top, bottom, band.name === 'sky');
    }
  }

  update(moment: Moment): void {
    const head = moment.frame.current;
    const start = head[Head.LegStart]! / 1000;
    const end = head[Head.LegEnd]! / 1000;
    const x = moment.beastX;

    // Only one edge can be in sight, legs are much longer than the screen is wide.
    const nearStart = head[Head.PrevBiome]! >= 0 && x - start < end - x;
    const biome = head[Head.Biome]!;
    const seam = nearStart ? start : end;
    const here = nearStart ? head[Head.PrevBiome]! : biome;
    const next = nearStart ? biome : head[Head.NextBiome]!;
    this.#look(here, next < 0 ? here : next, moment.realDt);

    const blend = smoothstep(seam - BLEND_REACH, seam + BLEND_REACH, x) * this.#reveal;
    for (const { band, layer } of this.#layers) {
      if (band.edge === null) layer.scroll(x, 0, 0, 0, blend);
      else layer.scroll(x, seam, band.edge, this.#reveal, 0);
    }
  }

  #look(here: number, ahead: number, dt: number): void {
    this.#reveal = approach(this.#reveal, 1, dt / REVEAL_MS);
    if (here === this.#here && ahead === this.#ahead) return;
    // The way was just chosen: let the new landscape grow in instead of popping up.
    const chosen = here === this.#here && this.#ahead === here;
    this.#reveal = chosen ? 0 : 1;
    this.#here = here;
    this.#ahead = ahead;
    for (const { layer, textures } of this.#layers) layer.show(textures[here]!, textures[ahead]!);
  }
}
