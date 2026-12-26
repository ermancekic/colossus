/** What stands by the wayside for each encounter, put together from drawn pieces. */
import { wayside, type SpriteSpec } from '../../assets/manifest';
import type { Encounter, Ending } from '../../generated/types';
import type { Piece } from './bent';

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
  /** Stands above the road: on the crest of a dune. */
  readonly y?: number;
  /** 1 looks in walking direction. */
  readonly dir: 1 | -1;
  /** Lies there dead after this ending, and is not to be seen before. */
  readonly after?: Ending;
}

export interface Scenery {
  readonly art: SpriteSpec;
  /** Its animation, if it has one. */
  readonly tag?: string;
  /** Its animation when it runs away from us, ahead along the path. */
  readonly leaves?: string;
  /** Where crows sit until something comes too close. */
  readonly crows?: readonly Place[];
  /** Middle of a cloud of flies and half its width. */
  readonly flies?: Place & { readonly reach: number };
  readonly lights?: readonly Light[];
  /** On our side of the road, before the beast. What is taller than its belly stands beyond the road. */
  readonly near?: boolean;
  /** Pixels it rises and falls with its breath. */
  readonly breath?: number;
  /** Where smoke rises, and how black it is. */
  readonly smoke?: readonly Place[];
  readonly black?: number;
  /** Sparks rise from here, one after the other. */
  readonly motes?: Place & { readonly width: number };
  readonly cast?: readonly Figure[];
}

/**
 * What still stands there once it is over: everything, only the place without
 * those who waited there, or nothing. Or it leaps away, too fast for anybody to
 * follow.
 */
export const REMAINS: Readonly<Record<Ending, 'all' | 'place' | 'nothing' | 'leaps'>> = {
  giant_carved: 'all',
  giant_stripped: 'all',
  giant_stirred: 'all',
  giant_mourned: 'all',
  giant_passed: 'all',
  hanged_freed: 'all',
  hanged_robbed: 'all',
  hanged_passed: 'all',
  toll_paid: 'all',
  toll_life: 'all',
  toll_broken: 'nothing',
  plague_taken: 'all',
  plague_burnt: 'all',
  plague_passed: 'all',
  well_saved: 'place',
  well_rope_torn: 'place',
  well_passed: 'all',
  surgeon_cut: 'all',
  surgeon_joined: 'nothing',
  surgeon_passed: 'all',
  spears_taken: 'all',
  spears_rise: 'all',
  spears_buried: 'all',
  spears_passed: 'all',
  stag_hunted: 'all',
  stag_followed: 'leaps',
  stag_spared: 'leaps',
  deserters_joined: 'nothing',
  deserters_fed: 'all',
  deserters_slain: 'nothing',
  deserters_passed: 'all',
  village_saved: 'all',
  village_looted: 'all',
  village_passed: 'all',
  shrine_fed: 'all',
  shrine_smashed: 'nothing',
  shrine_passed: 'all',
  calf_fed: 'nothing',
  calf_slaughtered: 'all',
  calf_chased: 'nothing',
  choir_thawed: 'nothing',
  choir_silent: 'all',
  choir_heard: 'all',
  choir_passed: 'all',
  smith_paid: 'all',
  smith_joined: 'nothing',
  smith_passed: 'all',
  dream_shared: 'all',
  dream_broken: 'all',
  horn_blown: 'all',
  horn_sawn: 'all',
  horn_passed: 'all',
  voices_taken: 'place',
  voices_cried: 'place',
  voices_hushed: 'place',
  voices_passed: 'all',
  book_finished: 'all',
  book_stripped: 'all',
  book_passed: 'all',
  bell_rung: 'all',
  bell_cut: 'all',
  bell_passed: 'all',
  stable_slept: 'all',
  stable_stripped: 'all',
  stable_left: 'all',
  scales_bread: 'all',
  scales_herbs: 'all',
  scales_passed: 'all',
  dune_fetched: 'place',
  dune_stayed: 'all',
  dune_held: 'all',
  dune_waved: 'all',
  seller_paid: 'all',
  seller_robbed: 'all',
  seller_dry: 'all',
  seller_passed: 'all',
  sled_asked: 'all',
  sled_turned: 'nothing',
  sled_passed: 'all',
  ship_stripped: 'all',
  ship_stirred: 'all',
  ship_rested: 'all',
  ship_passed: 'all',
};

/** Pieces of the picture that come down in the end. */
export const FALLS: Readonly<Partial<Record<Ending, readonly Piece[]>>> = {
  // The bell. The beam it hung on and the rope stay.
  bell_cut: [
    [29, 25, 44, 36],
    [24, 36, 49, 45],
  ],
};

const FIRE = 0xff9a3c;
/** Late sun that falls through a roof that is no more. */
const SUN = 0xffe2a0;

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
    art: wayside.toll,
    tag: 'burn',
    lights: [
      { x: -52, y: -62, radius: 46, color: FIRE, strength: 0.6 },
      { x: 52, y: -56, radius: 46, color: FIRE, strength: 0.6 },
    ],
    motes: { x: 0, y: -60, width: 104 },
    cast: [
      { who: 'reaver-0', tag: 'cheer', x: -76, dir: -1 },
      { who: 'reaver-1', tag: 'cheer', x: 72, dir: -1 },
      { who: 'archer', tag: 'shoot', x: 90, dir: -1 },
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
  well: { art: wayside.well, near: true, cast: [{ who: 'gardener-1', tag: 'cheer', x: -35, dir: -1 }] },
  surgeon: {
    art: wayside.surgeon,
    tag: 'idle',
    near: true,
    lights: [{ x: 25, y: -13, radius: 34, color: FIRE, strength: 0.4 }],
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
    art: wayside.stag,
    tag: 'stand',
    leaves: 'bound',
    near: true,
    breath: 1.6,
    lights: [{ x: 0, y: -30, radius: 110, color: 0xfff8e1, strength: 0.26 }],
    motes: { x: 0, y: -10, width: 90 },
  },
  deserters: {
    art: wayside.deserters,
    tag: 'beg',
    near: true,
    cast: [
      { who: 'reaver-0', tag: 'run', x: -34, dir: -1, after: 'deserters_slain' },
      { who: 'reaver-1', tag: 'run', x: -10, dir: 1, after: 'deserters_slain' },
      { who: 'archer', tag: 'run', x: 14, dir: -1, after: 'deserters_slain' },
      { who: 'reaver-0', tag: 'run', x: 36, dir: 1, after: 'deserters_slain' },
    ],
  },
  burning_village: {
    art: wayside.burningVillage,
    tag: 'burn',
    lights: [{ x: 0, y: -40, radius: 170, color: FIRE, strength: 0.8 }],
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
    near: true,
    lights: [{ x: 0, y: -33, radius: 66, color: 0xff3a34, strength: 0.42 }],
    motes: { x: 0, y: -34, width: 22 },
  },
  calf: { art: wayside.calf, tag: 'stand' },
  frozen_choir: {
    art: wayside.choir,
    near: true,
    // One candle still burns.
    lights: [{ x: 5, y: -13, radius: 34, color: FIRE, strength: 0.6 }],
  },
  smith: {
    art: wayside.forge,
    tag: 'glow',
    lights: [{ x: -14, y: -40, radius: 60, color: FIRE, strength: 0.7 }],
    smoke: [{ x: -25, y: -63 }],
    black: 0.4,
    motes: { x: -14, y: -46, width: 10 },
  },
  dream: {
    art: wayside.dream,
    tag: 'glow',
    near: true,
    lights: [
      { x: -56, y: -30, radius: 40, color: 0xff5a4a, strength: 0.6 },
      { x: 56, y: -40, radius: 52, color: 0xe8e4ff, strength: 0.6 },
      { x: 0, y: -14, radius: 70, color: 0x8fd0e8, strength: 0.35 },
    ],
    motes: { x: 0, y: -10, width: 90 },
  },
  great_horn: {
    art: wayside.greatHorn,
    crows: [
      { x: -35, y: -63 },
      { x: 15, y: -68 },
      { x: 55, y: -94 },
    ],
  },
  indoor_voices: {
    art: wayside.curtainHouse,
    tag: 'sway',
    lights: [
      { x: -1, y: -40, radius: 58, color: FIRE, strength: 0.5 },
      { x: 19, y: -88, radius: 20, color: FIRE, strength: 0.55 },
    ],
    // They wave with both hands. In their language that is a shout.
    cast: [
      { who: 'idle-1', tag: 'cheer', x: -58, dir: -1 },
      { who: 'gardener-2', tag: 'cheer', x: 54, dir: -1 },
      { who: 'cook-0', tag: 'cheer', x: 67, dir: -1 },
    ],
  },
  book_like_ours: {
    art: wayside.bookHall,
    lights: [{ x: 2, y: -44, radius: 46, color: SUN, strength: 0.4 }],
    motes: { x: 2, y: -34, width: 44 },
  },
  bell_rope: { art: wayside.bellRope, tag: 'sway' },
  stable: {
    art: wayside.stable,
    lights: [
      { x: -6, y: -70, radius: 74, color: SUN, strength: 0.4 },
      { x: -22, y: -24, radius: 62, color: SUN, strength: 0.35 },
    ],
    motes: { x: -10, y: -26, width: 90 },
  },
  weighing_house: { art: wayside.weighingHouse, tag: 'tip' },
  // Whoever stands up there waves with the whole arm.
  somebody_we_know: { art: wayside.farDune, cast: [{ who: 'idle-0', tag: 'cheer', x: 8, y: -72, dir: -1 }] },
  water_seller: { art: wayside.waterSeller, tag: 'idle' },
  wrong_direction: { art: wayside.sled, tag: 'pull', near: true },
  the_ship: { art: wayside.ship },
};
