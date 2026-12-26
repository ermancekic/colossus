/**
 * What makes a landscape in the picture: one entry per `Biome`, so that
 * nothing can be forgotten. Whoever draws something of a landscape reads it
 * from here. What a landscape gives and demands is a matter of the simulation.
 */
import { desert, fx, highland, landExtras, meadow, ruins, type SpriteSpec } from '../../assets/manifest';
import { BIOME, type Biome } from '../../generated/types';
import type { TextureStore } from '../scene';
import type { Color } from './backdrop';
import type { Rare } from './layer';

/** The planes, the small things by the wayside and the wonders at the horizon. */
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

export interface Landscape {
  readonly art: LandArt;
  /** The ground behind the frost. */
  readonly rime: SpriteSpec;
  /** Color of the air. The farther away something is, the more of it lies before it. */
  readonly air: Color;
  /** The light on the bank of clouds that brings this landscape, 0xrrggbb. */
  readonly clouds: number;
  /** How much of it still shines on the horizon under the red moon, 0..1. Mountains may be mere shapes, what was built may not. */
  readonly shine: number;
  /** Lies over the small things by the wayside, 0xrrggbb: whoever walks between them has to stand out. */
  readonly litter: number;
  /**
   * The dark plane before the eye: what is only now and then in it, and how many
   * units it lies lower on small screens, so that it hides nobody on the road.
   */
  readonly near: { readonly rare: readonly Rare[]; readonly lower: number };
  readonly flutterers: readonly Flutterer[];
  readonly bolters: readonly Bolter[];
  /** Autumn leaves that sail by per second on a screen of 640 units. 0: not even its groves have any to shed. */
  readonly leaves: number;
}

const PLAIN = [0xffffff];
/** Grass and stones, low enough and always welcome. */
const GRASSES = { rare: [], lower: 0 };

export const LANDS: Readonly<Record<Biome, Landscape>> = {
  meadow: {
    art: meadow,
    rime: landExtras.rime,
    air: [0.87, 0.88, 0.75],
    clouds: 0xf6f8f0,
    shine: 0,
    litter: 0xffffff,
    near: GRASSES,
    flutterers: [{ art: fx.butterfly, count: 5, tints: [0xffffff, 0xf0deb4, 0xe8785a] }],
    bolters: [{ art: fx.hare, count: 2, tints: PLAIN }],
    leaves: 0.9,
  },
  highland: {
    art: highland,
    rime: landExtras.rime,
    air: [0.79, 0.84, 0.9],
    clouds: 0xe2eaf4,
    shine: 0,
    litter: 0xffffff,
    near: GRASSES,
    flutterers: [],
    bolters: [],
    leaves: 0.9,
  },
  ruins: {
    art: ruins,
    rime: landExtras.rime,
    air: [0.92, 0.85, 0.72],
    clouds: 0xfff4e0,
    shine: 1,
    // They are of the same pale stone as the Hushed in their nightgowns.
    litter: 0xb4a5a8,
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
  },
  desert: {
    art: desert,
    rime: landExtras.rime,
    air: [0.97, 0.93, 0.83],
    clouds: 0xfffaf0,
    shine: 0,
    litter: 0xffffff,
    near: GRASSES,
    flutterers: [],
    bolters: [{ art: fx.lizard, count: 2, tints: PLAIN }],
    leaves: 0,
  },
};

/** All of them in the order of `Biome`, by which the frame counts them. */
export const LANDSCAPES: readonly Landscape[] = BIOME.map((biome) => LANDS[biome]);

export type PlaneName = Exclude<keyof LandArt, `wonder-${number}`>;

/** A plane of a landscape. While it is not drawn yet, that of the meadow is borrowed. */
export const planeOf = (textures: TextureStore, { art }: Landscape, name: PlaneName): SpriteSpec =>
  textures.has(art[name]) ? art[name] : meadow[name];
