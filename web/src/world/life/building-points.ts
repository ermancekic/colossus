/**
 * Spots on the pictures of the buildings, in pixels from their top left
 * corner. They belong to the drawn art and change only together with it.
 */
import type { BuildingKind } from '../../generated/types';

export interface PicturePoint {
  readonly x: number;
  readonly y: number;
}

/** A part of a picture: left edge, top edge, width and height. */
export type PicturePart = readonly [x: number, y: number, width: number, height: number];

/**
 * The scaffolds without the walls of the new house: poles, planks, hoist,
 * ladder and the pile of wood. Around a building that is being improved only
 * these stand, so that it can be seen behind them. By columns.
 */
export const POLES: Readonly<Record<number, readonly PicturePart[]>> = {
  2: [
    [0, 3, 4, 37],
    [0, 21, 32, 4],
    [24, 0, 8, 5],
    [27, 5, 5, 20],
    [26, 25, 6, 15],
    [18, 31, 4, 3],
    [15, 34, 9, 5],
  ],
  3: [
    [0, 1, 11, 4],
    [0, 5, 9, 7],
    [0, 12, 3, 28],
    [25, 21, 23, 4],
    [28, 12, 2, 27],
    [36, 25, 8, 14],
    [40, 3, 8, 3],
    [44, 6, 4, 34],
    [20, 30, 4, 4],
    [16, 34, 9, 5],
  ],
  4: [
    [0, 3, 20, 12],
    [0, 15, 4, 25],
    [0, 18, 30, 4],
    [25, 9, 2, 31],
    [15, 22, 8, 17],
    [56, 1, 8, 4],
    [60, 5, 4, 35],
    [41, 24, 23, 4],
    [35, 30, 5, 4],
    [32, 34, 10, 5],
  ],
};

type Points<T = PicturePoint> = Partial<Record<BuildingKind, T>>;

/** What cannot be improved looks the same all its life. */
function same(point: PicturePoint): readonly [PicturePoint, PicturePoint] {
  return [point, point];
}

/** Where smoke leaves, and milliseconds between two puffs. */
export const CHIMNEYS: Points<PicturePoint & { readonly every: number }> = {
  hearth: { x: 24, y: 10, every: 420 },
  house: { x: 36, y: 2, every: 620 },
  kitchen: { x: 10, y: 4, every: 360 },
};

/** Where embers rise from the fire. */
export const EMBERS: PicturePoint = { x: 28, y: 26 };

/** Where a bird can sit. Tents are too small, a bird would hide the pennant. */
export const PERCHES: Points = {
  hearth: { x: 3, y: 3 },
  house: { x: 18, y: 7 },
  store: { x: 24, y: 2 },
  lift: { x: 12, y: 1 },
  garden: { x: 31, y: 1 },
  kitchen: { x: 33, y: 11 },
  lodge: { x: 22, y: 7 },
  drum: { x: 16, y: 1 },
  lookout: { x: 18, y: 1 },
};

/** Where something grows in the Sporewood, as it was built first and once it has been improved. */
export const CAPS: Points<readonly [PicturePoint, PicturePoint]> = {
  tent: [
    { x: 16, y: 11 },
    { x: 17, y: 9 },
  ],
  house: [
    { x: 18, y: 8 },
    { x: 18, y: 8 },
  ],
  store: same({ x: 24, y: 3 }),
  kitchen: same({ x: 33, y: 12 }),
  lodge: [
    { x: 22, y: 8 },
    { x: 22, y: 9 },
  ],
  drum: same({ x: 16, y: 3 }),
  lookout: same({ x: 16, y: 15 }),
  guardhouse: same({ x: 24, y: 14 }),
  nest: same({ x: 15, y: 19 }),
};

/**
 * Buildings full of gaps get only the nailed boards of the damage picture,
 * here, so that no crack hangs in the air. The others get all of it.
 */
export const BOARDS: Points = {
  hearth: { x: 33, y: 24 },
  tent: { x: 17, y: 21 },
  lift: { x: 16, y: 38 },
  garden: { x: 42, y: 22 },
  drum: { x: 16, y: 40 },
  lookout: { x: 18, y: 16 },
  deck: { x: 34, y: 12 },
};

/** Where strings can be tied. */
export const HOOKS: Points<readonly PicturePoint[]> = {
  hearth: [
    { x: 3, y: 3 },
    { x: 44, y: 4 },
  ],
  tent: [{ x: 16, y: 7 }],
  house: [
    { x: 5, y: 18 },
    { x: 43, y: 21 },
  ],
  store: [
    { x: 4, y: 7 },
    { x: 45, y: 9 },
  ],
  lift: [
    { x: 3, y: 12 },
    { x: 28, y: 12 },
  ],
  kitchen: [
    { x: 5, y: 21 },
    { x: 43, y: 13 },
  ],
  lodge: [
    { x: 6, y: 19 },
    { x: 42, y: 21 },
  ],
  drum: [
    { x: 2, y: 9 },
    { x: 28, y: 9 },
  ],
  lookout: [{ x: 18, y: 13 }],
};

/** Where the yellow rag hangs, over the door, by grade. */
export const RAGS: Points<readonly [first: PicturePoint, better: PicturePoint]> = {
  tent: [
    { x: 15, y: 15 },
    { x: 11, y: 20 },
  ],
  house: [
    { x: 13, y: 31 },
    { x: 13, y: 31 },
  ],
};

/** The large lantern that hangs there by day, too. */
export const LANTERNS: Points = {
  house: { x: 3, y: 24 },
  kitchen: { x: 45, y: 24 },
  lift: { x: 6, y: 14 },
  store: { x: 45, y: 12 },
  deck: { x: 32, y: 14 },
};

/** Where one of the small lamps can hang at night: under the eaves, at a post, at the edge of the planks. */
export const LAMP_HOOKS: Points<readonly PicturePoint[]> = {
  hearth: [
    { x: 44, y: 6 },
    { x: 12, y: 18 },
  ],
  tent: [{ x: 23, y: 13 }],
  house: [
    { x: 23, y: 31 },
    { x: 46, y: 30 },
  ],
  store: [
    { x: 2, y: 11 },
    { x: 24, y: 12 },
  ],
  lift: [{ x: 27, y: 13 }],
  garden: [{ x: 31, y: 2 }],
  kitchen: [{ x: 23, y: 27 }],
  lodge: [
    { x: 5, y: 32 },
    { x: 43, y: 31 },
  ],
  drum: [
    { x: 2, y: 9 },
    { x: 30, y: 9 },
  ],
  lookout: [
    { x: 8, y: 21 },
    { x: 28, y: 19 },
  ],
  deck: [
    { x: 20, y: 17 },
    { x: 46, y: 17 },
    { x: 57, y: 17 },
  ],
  guardhouse: [
    { x: 5, y: 12 },
    { x: 34, y: 31 },
  ],
  nest: [
    { x: 4, y: 34 },
    { x: 29, y: 33 },
  ],
  ballista: [{ x: 1, y: 14 }],
  kettle: [{ x: 28, y: 13 }],
};

const FIRE = 0xff9a3c;
const LAMP = 0xffc46a;
/** What shines by itself in the pictures and is seen from afar at night: flames and windows, and how many units around them. */
export const LIGHTS: Points<PicturePoint & { readonly radius: number; readonly color: number }> = {
  hearth: { x: 26, y: 27, radius: 64, color: FIRE },
  tent: { x: 16, y: 25, radius: 15, color: LAMP },
  house: { x: 37, y: 36, radius: 24, color: LAMP },
  kitchen: { x: 11, y: 35, radius: 36, color: FIRE },
  lodge: { x: 24, y: 37, radius: 18, color: LAMP },
  lookout: { x: 29, y: 9, radius: 36, color: FIRE },
  guardhouse: { x: 44, y: 28, radius: 44, color: FIRE },
  kettle: { x: 16, y: 20, radius: 30, color: FIRE },
  altar: { x: 24, y: 30, radius: 34, color: FIRE },
};
