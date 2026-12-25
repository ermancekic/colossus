/** What stands by the wayside for each encounter, put together from drawn pieces. */
import { wayside, type SpriteSpec } from '../../assets/manifest';
import type { Encounter } from '../../generated/types';

/** From the foot of the picture, y down. */
export interface Place {
  readonly x: number;
  readonly y: number;
}

export interface Light extends Place {
  readonly radius: number;
  readonly color: number;
  readonly strength: number;
}

/** Somebody who waits there: one of the clan or a stranger. */
export interface Figure {
  /** `reaver-0`, `archer` and so on, or `<outfit>-<look>` of the people. */
  readonly who: string;
  readonly tag: string;
  readonly x: number;
  /** 1 looks in walking direction. */
  readonly dir: 1 | -1;
  /** Turned to ice: does not move. */
  readonly frozen?: boolean;
}

export interface Scenery {
  readonly art: SpriteSpec;
  /** Its animation, if it has one. */
  readonly tag?: string;
  /** Where crows sit until something comes too close. */
  readonly crows?: readonly Place[];
  /** Middle of a cloud of flies and half its width. */
  readonly flies?: Place & { readonly reach: number };
  readonly light?: Light;
  /** Where smoke rises, and how black it is. */
  readonly smoke?: readonly Place[];
  readonly black?: number;
  /** Sparks rise from here, one after the other. */
  readonly motes?: Place & { readonly width: number };
  readonly cast?: readonly Figure[];
}

const marker = { art: wayside.marker, tag: 'wave' } as const;
const FIRE = 0xff9a3c;
const ICE = 0x9fd4f0;

export const SCENERY: Readonly<Record<Encounter, Scenery>> = {
  dead_giant: {
    art: wayside.deadGiant,
    crows: [
      { x: -100, y: -141 },
      { x: 22, y: -163 },
      { x: 46, y: -134 },
      { x: 4, y: -117 },
    ],
    flies: { x: 88, y: -62, reach: 34 },
  },
  gallows: {
    art: wayside.gallows,
    tag: 'sway',
    crows: [
      { x: -20, y: -99 },
      { x: 24, y: -93 },
      { x: 14, y: -82 },
    ],
    flies: { x: 8, y: -56, reach: 24 },
  },
  toll: {
    ...marker,
    cast: [
      { who: 'reaver-0', tag: 'cheer', x: -30, dir: -1 },
      { who: 'butcher', tag: 'walk', x: 34, dir: -1 },
      { who: 'reaver-1', tag: 'cheer', x: 62, dir: -1 },
      { who: 'archer', tag: 'shoot', x: 84, dir: -1 },
    ],
  },
  plague_cart: {
    art: wayside.plagueCart,
    crows: [
      { x: -18, y: -36 },
      { x: 9, y: -40 },
    ],
    flies: { x: -4, y: -34, reach: 26 },
  },
  well: { ...marker, cast: [{ who: 'gardener-1', tag: 'cheer', x: -24, dir: -1 }] },
  surgeon: {
    ...marker,
    light: { x: 22, y: -8, radius: 34, color: FIRE, strength: 0.4 },
    cast: [{ who: 'keeper-2', tag: 'idle', x: 24, dir: -1 }],
  },
  spears: {
    art: wayside.spears,
    crows: [
      { x: -38, y: -50 },
      { x: 4, y: -56 },
      { x: 44, y: -46 },
    ],
  },
  stag: {
    ...marker,
    light: { x: 34, y: -26, radius: 86, color: 0xfff8e1, strength: 0.7 },
    motes: { x: 34, y: -10, width: 90 },
  },
  deserters: {
    ...marker,
    cast: [
      { who: 'idle-1', tag: 'mourn', x: -34, dir: -1 },
      { who: 'reaver-0', tag: 'cheer', x: -20, dir: -1 },
      { who: 'idle-2', tag: 'mourn', x: 20, dir: -1 },
      { who: 'archer', tag: 'run', x: 40, dir: -1 },
    ],
  },
  burning_village: {
    art: wayside.burningVillage,
    tag: 'burn',
    light: { x: 0, y: -40, radius: 170, color: FIRE, strength: 0.8 },
    smoke: [
      { x: -66, y: -88 },
      { x: -8, y: -80 },
      { x: 52, y: -88 },
    ],
    black: 1,
    motes: { x: 0, y: -52, width: 130 },
  },
  bone_shrine: {
    art: wayside.shrine,
    tag: 'glow',
    light: { x: 0, y: -33, radius: 66, color: 0xff3a34, strength: 0.42 },
    motes: { x: 0, y: -34, width: 22 },
  },
  calf: { art: wayside.calf, tag: 'stand' },
  frozen_choir: {
    ...marker,
    light: { x: 0, y: -14, radius: 80, color: ICE, strength: 0.45 },
    cast: [
      { who: 'gardener-0', tag: 'cheer', x: -44, dir: -1, frozen: true },
      { who: 'idle-0', tag: 'cheer', x: -31, dir: -1, frozen: true },
      { who: 'scout-1', tag: 'cheer', x: -19, dir: 1, frozen: true },
      { who: 'idle-2', tag: 'cheer', x: 18, dir: -1, frozen: true },
      { who: 'cook-1', tag: 'cheer', x: 31, dir: -1, frozen: true },
      { who: 'keeper-0', tag: 'cheer', x: 45, dir: 1, frozen: true },
    ],
  },
  smith: {
    ...marker,
    light: { x: 30, y: -8, radius: 60, color: FIRE, strength: 0.7 },
    smoke: [{ x: 34, y: -16 }],
    black: 0.4,
    motes: { x: 32, y: -10, width: 10 },
    cast: [{ who: 'idle-1', tag: 'work', x: 22, dir: 1 }],
  },
  dream: {
    ...marker,
    light: { x: 0, y: -40, radius: 150, color: 0xbfb0ff, strength: 0.55 },
    motes: { x: 0, y: -6, width: 190 },
  },
  great_horn: {
    art: wayside.greatHorn,
    crows: [
      { x: -35, y: -63 },
      { x: 15, y: -68 },
      { x: 55, y: -94 },
    ],
  },
};
