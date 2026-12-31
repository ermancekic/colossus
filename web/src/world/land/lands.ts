/**
 * What makes a landscape in the picture: one entry per `Biome`, so that
 * nothing can be forgotten. Whoever draws something of a landscape reads it
 * from here. What a landscape gives and demands is a matter of the simulation.
 */
import {
  bones,
  desert,
  fungal,
  fx,
  highland,
  landExtras,
  meadow,
  ruins,
  sea,
  type SpriteSpec,
} from '../../assets/manifest';
import { BIOME, type Biome } from '../../generated/types';
import type { TextureStore } from '../scene';
import type { Color } from './backdrop';
import type { Rare } from './layer';

/** The planes, the small things by the wayside and under the road, and the wonders at the horizon. */
type LandArt = Readonly<Record<keyof typeof meadow, SpriteSpec>>;

/** A picture that has these animations. */
type Moving<Tag extends string> = SpriteSpec & { readonly tags: Readonly<Record<Tag, number>> };

interface Kind {
  readonly count: number;
  /** One animal after the other gets the next of these colors laid over its picture. */
  readonly tints: readonly number[];
}
/** Flutters to and fro above the path. */
export interface Flutterer extends Kind {
  readonly art: Moving<'fly'>;
}
/** Sits beside the path and bolts when the beast comes close. */
export interface Bolter extends Kind {
  readonly art: Moving<'sit' | 'hop'>;
}

/** What a night is like in one landscape. Everywhere the same sky, stars and moon stand over it. */
export interface Night {
  /** What is left of the light on everything that no lamp reaches. No channel below 0.42, or nobody finds the road. */
  readonly light: Color;
  /** Its color in the sky, and the light that stays at the horizon. */
  readonly tint: Color;
  readonly trace: Color;
}

export interface Landscape {
  readonly art: LandArt;
  /** The ground behind the frost. */
  readonly rime: SpriteSpec;
  /** Color of the air. The farther away something is, the more of it lies before it. */
  readonly air: Color;
  /** The light on the bank of clouds that brings this landscape, 0xrrggbb. */
  readonly clouds: number;
  readonly night: Night;
  /** How much of it still shines on the horizon under the red moon, 0..1. Mountains may be mere shapes, what was built may not. */
  readonly shine: number;
  /** Lies over the small things by the wayside, 0xrrggbb: whoever walks between them has to stand out. */
  readonly litter: number;
  /** What burns or glows under the road in the dark, by its name in the picture of the finds: where in it, how far, and its color. */
  readonly glows: Readonly<Record<string, readonly [x: number, y: number, radius: number, color: number]>>;
  /** So many of the last rows of the grass before the road the earth below it hides, `OVERLAPS` at most: where they are one color. */
  readonly rises: number;
  /**
   * The dark plane before the eye: what is only now and then in it, and how many
   * units it lies lower on small screens and while the beast rests, so that it hides nobody on the road.
   */
  readonly near: { readonly rare: readonly Rare[]; readonly lower: number };
  readonly flutterers: readonly Flutterer[];
  readonly bolters: readonly Bolter[];
  /** Autumn leaves that sail by per second on a screen of 640 units. 0: not even its groves have any to shed. */
  readonly leaves: number;
  /** So many fireflies dance in its nights. */
  readonly fireflies: number;
  /** Stands right behind its border and tells without a word what became of those who came here before us. */
  readonly board: SpriteSpec | null;
}

/** So many units the earth begins above the foot of the grass before the road, if it rises as far as it can. */
export const OVERLAPS = 8;

const PLAIN = [0xffffff];
const CANDLE = 0xffc870;
/** Grass and stones, low enough and always welcome. */
const GRASSES = { rare: [], lower: 0 };

export const LANDS: Readonly<Record<Biome, Landscape>> = {
  meadow: {
    art: meadow,
    rime: landExtras.rime,
    air: [0.87, 0.88, 0.75],
    clouds: 0xf6f8f0,
    // Violet and mild.
    night: { light: [0.5, 0.49, 0.78], tint: [1, 1, 1.04], trace: [0.12, 0.02, 0.03] },
    shine: 0,
    litter: 0xffffff,
    glows: { mole: [47, 24, 30, CANDLE] },
    rises: 6,
    near: GRASSES,
    flutterers: [{ art: fx.butterfly, count: 5, tints: [0xffffff, 0xf0deb4, 0xe8785a] }],
    bolters: [{ art: fx.hare, count: 2, tints: PLAIN }],
    leaves: 0.9,
    fireflies: 18,
    board: null,
  },
  highland: {
    art: highland,
    rime: landExtras.rime,
    air: [0.79, 0.84, 0.9],
    clouds: 0xe2eaf4,
    // Clear and cold, blue as steel, with a green light behind the summits.
    night: { light: [0.44, 0.52, 0.78], tint: [0.78, 1.08, 1.12], trace: [-0.12, 0.13, 0.08] },
    shine: 0,
    litter: 0xffffff,
    glows: { mine: [61, 25, 34, CANDLE], crystals: [48, 36, 24, 0xc08ca0] },
    rises: 0,
    near: GRASSES,
    flutterers: [],
    bolters: [],
    leaves: 0.9,
    fireflies: 0,
    board: null,
  },
  ruins: {
    art: ruins,
    rime: landExtras.rime,
    air: [0.92, 0.85, 0.72],
    clouds: 0xfff4e0,
    // Dusty, the color of plums and old copper.
    night: { light: [0.55, 0.47, 0.7], tint: [1.22, 0.98, 0.94], trace: [0.12, 0.04, -0.06] },
    shine: 1,
    // They are of the same pale stone as the Hushed in their nightgowns.
    litter: 0xb4a5a8,
    glows: { sleeper: [70, 34, 34, CANDLE], mouse: [62, 30, 22, CANDLE] },
    rises: 3,
    near: {
      rare: [
        // The pillar with a hat on, and the hand of a statue. Never both at once.
        { from: 18, to: 232, every: 3, nth: 0 },
        { from: 412, to: 516, every: 3, nth: 1 },
      ],
      lower: 32,
    },
    flutterers: [],
    bolters: [{ art: fx.cat, count: 2, tints: PLAIN }],
    leaves: 0,
    fireflies: 0,
    board: null,
  },
  desert: {
    art: desert,
    rime: landExtras.rime,
    air: [0.97, 0.93, 0.83],
    clouds: 0xfffaf0,
    // Clear and cold, and the sand gives back what light there is.
    night: { light: [0.54, 0.54, 0.8], tint: [0.92, 0.98, 1.08], trace: [0, 0.02, 0.05] },
    shine: 0,
    litter: 0xffffff,
    glows: { lamp: [48, 40, 26, 0xf9e4b2] },
    rises: 0,
    near: {
      rare: [
        // Washing on a line between two ribs, a skull with bells, and a kite in the thorns: one after the other.
        { from: 66, to: 196, every: 3, nth: 0 },
        { from: 311, to: 420, every: 3, nth: 1 },
        { from: 468, to: 649, every: 3, nth: 2 },
      ],
      lower: 32,
    },
    flutterers: [],
    bolters: [{ art: fx.lizard, count: 3, tints: PLAIN }],
    leaves: 0,
    fireflies: 0,
    board: bones.sign,
  },
  fungal: {
    art: fungal,
    rime: landExtras.rime,
    air: [0.94, 0.92, 0.85],
    clouds: 0xfff2ea,
    // Warm dusk under the hats, and whatever grows there has a light of its own.
    night: { light: [0.53, 0.5, 0.74], tint: [1.04, 0.99, 1.08], trace: [0.05, 0.03, 0.06] },
    shine: 0,
    litter: 0xffffff,
    glows: {
      home: [58, 34, 36, 0xffd584],
      heart: [48, 32, 34, 0xf56f9f],
      lights: [48, 32, 40, 0x43b8b9],
      snail: [43, 45, 22, 0xffd584],
    },
    rises: 2,
    near: GRASSES,
    flutterers: [{ art: fx.glowmoth, count: 7, tints: [0x9fe8dc, 0xf3b6d8, 0xfff2c8] }],
    bolters: [{ art: fx.snail, count: 2, tints: PLAIN }],
    leaves: 0,
    fireflies: 26,
    board: null,
  },
  sea: {
    art: sea,
    rime: landExtras.rime,
    air: [0.9, 0.92, 0.92],
    clouds: 0xf8f4f4,
    // Silver, and the sky is there twice.
    night: { light: [0.48, 0.54, 0.82], tint: [0.86, 1.02, 1.12], trace: [0.02, 0.05, 0.08] },
    shine: 0,
    litter: 0xffffff,
    glows: { light: [48, 13, 44, 0xffd27c], roof: [62, 52, 24, 0xffd27c] },
    rises: 1,
    near: {
      rare: [
        // The duck on its chain, the shark in its hammock, and the crow with the key: never the first two at once.
        { from: 26, to: 226, every: 2, nth: 0 },
        { from: 640, to: 813, every: 2, nth: 1 },
        { from: 868, to: 941, every: 2, nth: 0 },
      ],
      lower: 32,
    },
    flutterers: [{ art: fx.gull, count: 3, tints: PLAIN }],
    bolters: [{ art: fx.crab, count: 2, tints: PLAIN }],
    leaves: 0,
    fireflies: 0,
    board: null,
  },
};

/** All of them in the order of `Biome`, by which the frame counts them. */
export const LANDSCAPES: readonly Landscape[] = BIOME.map((biome) => LANDS[biome]);

export type PlaneName = Exclude<keyof LandArt, `wonder-${number}`>;

/** A plane of a landscape. While it is not drawn yet, that of the meadow is borrowed. */
export const planeOf = (textures: TextureStore, { art }: Landscape, name: PlaneName): SpriteSpec =>
  textures.has(art[name]) ? art[name] : meadow[name];
