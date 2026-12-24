/** Sky, hills and ground: moves the layers and changes from one landscape to the next. */
import { Container, type Texture } from 'pixi.js';
import { highland, landExtras, meadow, type SpriteSpec } from '../../assets/manifest';
import { Head } from '../../generated/layout';
import type { Camera } from '../camera';
import { approach, lerp, smoothstep } from '../math';
import type { Moment, TextureStore } from '../scene';
import { Clouds } from './clouds';
import { Frost } from './frost';
import { LandLayer } from './layer';
import { Props } from './props';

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

const RANGE_FOOT = 40;

/** Back to front. */
const BANDS: readonly Band[] = [
  { name: 'sky', parallax: 0, foot: -28, edge: null },
  { name: 'range', parallax: 0.04, foot: RANGE_FOOT, edge: null },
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
/** The valley begins to rise this many units before the goal and stands in full at the second distance. */
const VALLEY_FROM = 6500;
const VALLEY_TO = 1500;
const VALLEY_PARALLAX = 0.05;
/** Color that everything on the ground loses behind the frost. */
const PALE = 0.55;

export class Land {
  /** Everything behind the beast, and the grass in front of it. */
  readonly back = new Container();
  readonly front = new Container();
  /** Fog in front of the beast. */
  readonly fog: Container;
  /** How near the goal is, 0..1. */
  arrival = 0;
  readonly #layers: { band: Band; layer: LandLayer; height: number; textures: Texture[] }[];
  readonly #valley: LandLayer;
  readonly #clouds: Clouds;
  readonly #props: Props;
  readonly #frost: Frost;
  readonly #camera: Camera;
  #here = -1;
  #ahead = -1;
  #reveal = 1;

  constructor(textures: TextureStore, camera: Camera) {
    this.#camera = camera;
    this.#clouds = new Clouds(textures);
    this.#props = new Props(textures);
    this.#frost = new Frost(textures);
    this.fog = this.#frost.before;
    this.#valley = new LandLayer(textures.one(landExtras.valley), VALLEY_PARALLAX, PALE);
    this.#layers = BANDS.map((band) => {
      const pictures = BIOMES.map((biome) => textures.one(biome[band.name]));
      const layer = new LandLayer(pictures[0]!, band.parallax, band.name === 'sky' ? 0 : PALE);
      (band.name === 'fore' ? this.front : this.back).addChild(layer.view);
      if (band.name === 'sky') this.back.addChild(this.#clouds.view);
      if (band.name === 'range') this.back.addChild(this.#valley.view);
      if (band.name === 'ground') layer.freeze(textures.one(landExtras.rime));
      return { band, layer, height: pictures[0]!.frame.height, textures: pictures };
    });
    this.back.addChild(this.#props.far, this.#frost.behind);
    this.front.addChildAt(this.#props.near, 0);
  }

  fit(): void {
    const camera = this.#camera;
    this.#clouds.fit(camera);
    this.#props.fit(camera);
    this.#frost.fit(camera);
    const { width, height, zoom, centerX, groundY } = camera;
    for (const { band, layer, height: tall } of this.#layers) {
      const top = groundY - (band.foot + tall) * zoom;
      // The nearest layers go on below the screen, so that a jolt never uncovers its edge.
      const bottom = band.foot < 0 ? height + 24 : groundY - band.foot * zoom;
      layer.place(width, centerX, zoom, top, bottom, band.name === 'sky');
    }
    const foot = groundY - RANGE_FOOT * zoom;
    this.#valley.place(width, centerX, zoom, foot - landExtras.valley.h * zoom, foot, false);
    this.#raise();
  }

  /** The mountains sink behind the hills while the valley rises. */
  #raise(): void {
    const { zoom, groundY } = this.#camera;
    const valley = landExtras.valley.h;
    const range = meadow.range.h;
    this.#valley.view.visible = this.arrival > 0;
    this.#valley.view.y = groundY - (RANGE_FOOT + Math.round(valley * this.arrival)) * zoom;
    const mountains = this.#layers.find(({ band }) => band.name === 'range')!.layer.view;
    mountains.visible = this.arrival < 1;
    mountains.y = groundY - (RANGE_FOOT + Math.round(range * (1 - this.arrival))) * zoom;
  }

  update(moment: Moment): void {
    const head = moment.frame.current;
    const start = head[Head.LegStart]! / 1000;
    const end = head[Head.LegEnd]! / 1000;
    const x = moment.beastX;
    const frost = lerp(moment.frame.previous[Head.FrostX]!, head[Head.FrostX]!, moment.frame.alpha) / 1000;

    // Only one edge can be in sight, legs are much longer than the screen is wide.
    const nearStart = head[Head.PrevBiome]! >= 0 && x - start < end - x;
    const biome = head[Head.Biome]!;
    const seam = nearStart ? start : end;
    const here = nearStart ? head[Head.PrevBiome]! : biome;
    const next = nearStart ? biome : head[Head.NextBiome]!;
    this.#look(here, next < 0 ? here : next, moment.realDt);

    const blend = smoothstep(seam - BLEND_REACH, seam + BLEND_REACH, x) * this.#reveal;
    for (const { band, layer } of this.#layers) {
      if (band.edge === null) layer.scroll(x, 0, 0, 0, blend, frost);
      else layer.scroll(x, seam, band.edge, this.#reveal, 0, frost);
    }
    this.#clouds.update(x, moment.realDt, this.#camera.zoom);
    this.#props.update(moment, this.#camera, this.#here, this.#ahead, seam, frost);
    this.#frost.update(frost - x, moment.clock, this.#camera);

    const arrival = 1 - smoothstep(VALLEY_TO, VALLEY_FROM, head[Head.GoalX]! / 1000 - x);
    if (arrival !== this.arrival) {
      this.arrival = arrival;
      this.#raise();
    }
    if (arrival > 0) this.#valley.scroll(x, 0, 0, 0, 0, frost);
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
