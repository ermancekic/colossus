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
  /** `reaver-0`, `archer` and so on, or `<outfit>-<look>` of the people. If there is one of our dead whom it is about, `ours` is that one. */
  readonly who: string;
  readonly ours?: boolean;
  readonly tag: string;
  readonly x: number;
  /** Stands above the road: on the crest of a dune. */
  readonly y?: number;
  /** 1 looks in walking direction. */
  readonly dir: 1 | -1;
  /** Lies there dead after this ending, and is not to be seen before. */
  readonly after?: Ending;
  /** Has come to stand there once it has ended like this. */
  readonly joins?: readonly Ending[];
  /** What they do instead once it has ended like this. */
  readonly then?: Readonly<Partial<Record<Ending, string>>>;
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
  /** Units it has come towards us for every unit that we have come towards it. */
  readonly comes?: number;
  /** Its animation once it has ended like this. Without such a tag it does not move any more. */
  readonly then?: Readonly<Partial<Record<Ending, string>>>;
  /** Sails: they fill while we wait beside them for this answer, and stay full after this ending. */
  readonly sails?: { readonly pieces: readonly Piece[]; readonly choice: number; readonly ending: Ending };
}

/**
 * What still stands there once it is over: everything, only the place without
 * those who waited there, or nothing. Or it leaps away, too fast for anybody to
 * follow, goes on the way it was going, or comes along with us. In a gust of sand
 * whoever stood there is gone with it after a moment.
 */
export const REMAINS: Readonly<Record<Ending, 'all' | 'place' | 'nothing' | 'leaps' | 'goes on' | 'along' | 'sand'>> = {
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
  lazar_left: 'all',
  lazar_sister: 'all',
  lazar_passed: 'all',
  dune_fetched: 'all',
  dune_stayed: 'sand',
  dune_held: 'all',
  dune_waved: 'all',
  seller_paid: 'all',
  seller_robbed: 'all',
  seller_dry: 'all',
  seller_passed: 'all',
  sled_asked: 'goes on',
  sled_turned: 'along',
  sled_passed: 'goes on',
  ship_stripped: 'all',
  ship_stirred: 'all',
  ship_rested: 'all',
  ship_passed: 'all',
  table_sat: 'all',
  table_taken: 'all',
  table_passed: 'all',
  beds_treated: 'all',
  beds_stocked: 'all',
  beds_risen: 'all',
  beds_passed: 'all',
  // Whoever lets go lets go of everybody.
  ring_broken: 'nothing',
  ring_closed: 'all',
  ring_burnt: 'nothing',
  ring_passed: 'all',
  caps_eaten: 'all',
  caps_dreamt: 'all',
  caps_picked: 'nothing',
  caps_passed: 'all',
  sunk_raised: 'all',
  sunk_kept: 'all',
  sunk_given: 'all',
  sunk_passed: 'all',
  // She comes along, and with her whatever was worth it.
  chair_taken: 'nothing',
  chair_left: 'nothing',
  chair_passed: 'all',
  light_fed: 'all',
  light_taken: 'all',
  light_passed: 'all',
  great_hushed: 'goes on',
  great_carried: 'nothing',
  great_rose: 'nothing',
  great_passed: 'goes on',
};

/** The red sail of the ship before the mast, and the large one with the sun on it. */
const JIB: Piece = [187, 33, 244, 109];
const SAIL: Piece = [82, 31, 187, 114];
/** The house of its captain down to the sill, and the line of whoever fishes on the roof. */
const HOUSE: readonly Piece[] = [
  [0, 50, 86, 111],
  [35, 111, 74, 115],
  [47, 115, 74, 118],
  [59, 118, 74, 121],
  [0, 111, 14, 188],
];

/** Pieces of the picture that come down in the end. */
export const FALLS: Readonly<Partial<Record<Ending, readonly Piece[]>>> = {
  // The bell. The beam it hung on and the rope stay.
  bell_cut: [
    [29, 25, 44, 36],
    [24, 36, 49, 45],
  ],
  ship_stirred: HOUSE,
  ship_stripped: HOUSE,
  // The old one does not have to pull any more.
  sled_turned: [[0, 20, 20, 46]],
};

const FIRE = 0xff9a3c;
/** Late sun that falls through a roof that is no more. */
const SUN = 0xffe2a0;
/** What glows by itself below the hats of the Sporewood. */
const GILLS = 0x9fe8dc;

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
  lazar_house: {
    art: wayside.lazarHouse,
    tag: 'glow',
    smoke: [{ x: 29, y: -84 }],
    black: 0,
    // Twelve candles, three in every window.
    lights: [
      { x: -56, y: -20, radius: 24, color: FIRE, strength: 0.5 },
      { x: -34, y: -20, radius: 24, color: FIRE, strength: 0.5 },
      { x: -11, y: -20, radius: 24, color: FIRE, strength: 0.5 },
      { x: 32, y: -20, radius: 24, color: FIRE, strength: 0.5 },
    ],
  },
  // Whoever stands up there waves with the whole arm.
  somebody_we_know: {
    art: wayside.farDune,
    cast: [
      { who: 'keeper-1', ours: true, tag: 'cheer', x: 9, y: -75, dir: -1, then: { dune_held: 'idle' } },
      // When we look again, there are two of them.
      { who: 'idle-1', tag: 'cheer', x: 1, y: -75, dir: -1, joins: ['dune_waved', 'dune_stayed'] },
    ],
  },
  water_seller: { art: wayside.waterSeller, tag: 'idle', then: { seller_paid: 'shut', seller_dry: 'still' } },
  wrong_direction: { art: wayside.sled, tag: 'pull', near: true, comes: 0.35 },
  the_ship: {
    art: wayside.ship,
    lights: [{ x: -107, y: -98, radius: 30, color: FIRE, strength: 0.45 }],
    sails: { pieces: [SAIL, JIB], choice: 1, ending: 'ship_rested' },
  },
  laid_table: {
    art: wayside.laidTable,
    tag: 'steam',
    // A lamp at every place but one.
    lights: [
      { x: -39, y: -33, radius: 20, color: FIRE, strength: 0.5 },
      { x: -21, y: -31, radius: 20, color: FIRE, strength: 0.5 },
      { x: -3, y: -32, radius: 20, color: FIRE, strength: 0.5 },
      { x: 49, y: -31, radius: 20, color: FIRE, strength: 0.5 },
      { x: 68, y: -34, radius: 20, color: FIRE, strength: 0.5 },
    ],
  },
  nobody_dies_here: {
    art: wayside.whiteBeds,
    tag: 'glow',
    then: { beds_risen: 'empty' },
    lights: [
      { x: -15, y: -13, radius: 34, color: FIRE, strength: 0.6 },
      { x: -51, y: -55, radius: 24, color: GILLS, strength: 0.45 },
      { x: 9, y: -59, radius: 24, color: GILLS, strength: 0.45 },
      { x: 61, y: -54, radius: 24, color: GILLS, strength: 0.45 },
    ],
  },
  gap_in_the_ring: { art: wayside.ringDance, tag: 'dance' },
  red_caps: {
    art: wayside.redCaps,
    tag: 'full',
    near: true,
    then: { caps_eaten: 'eaten', caps_dreamt: 'eaten' },
  },
  everything_they_had: { art: wayside.drownedTown },
  good_chair: { art: wayside.chairRaft, tag: 'bob', near: true },
  keeps_the_light: {
    art: wayside.lighthouse,
    tag: 'turn',
    then: { light_taken: 'dark' },
    lights: [{ x: 0, y: -168, radius: 70, color: 0xfff2c8, strength: 0.8 }],
  },
  // It swims against our way, and it takes its time.
  it_passes: { art: wayside.greatBack, tag: 'rise', comes: 0.2 },
};
