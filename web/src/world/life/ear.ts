import type { Biome, Event, FoeCount, FoeKind, Good } from '../../generated/types';
import type { SoundName } from '../../sound';
import type { Scene } from '../scene';
import type { People } from './people';
import type { Town } from './town';

interface Here {
  readonly scene: Scene;
  readonly town: Town;
  readonly people: People;
  /** The land we are in. */
  readonly land: () => Biome;
}

type Heard<E> = (event: E, here: Here) => void;
type OfKind<K extends Event['ev']> = Extract<Event, { ev: K }>;

/** The picture knows the very moment and sounds it itself: the blow after the swing, the bite after the grab. */
const SHOWN = null;
/** Nobody would hear it, or something else says it already. */
const SILENT = null;

const GOODS: Readonly<Record<Good, SoundName>> = {
  food: 'town/food',
  wood: 'town/wood',
  stone: 'town/stone',
  herbs: 'town/herbs',
};

/** How they tell that they are coming, and what they sound like once they are here. */
const COME: Readonly<Record<FoeKind, readonly [coming: SoundName | null, here: SoundName | null]>> = {
  hound: [null, 'war/howl'],
  reaver: ['war/horns', 'war/cry'],
  archer: ['war/horns', 'war/cry'],
  butcher: ['war/horns', 'war/butcher'],
  cart: ['war/horns', 'war/cry'],
  crow: ['war/crow', 'war/crow'],
  troll: ['war/troll', 'war/troll'],
  wyrm: ['war/wyrm-below', null],
  hushed: [null, null],
  ringer: [null, null],
  dry: [null, 'desert/rasp'],
  host: ['wood/hum', 'wood/hum'],
  heron: ['sea/heron', 'sea/heron'],
  old_heron: ['sea/heron', 'sea/heron'],
};
/** How each of them dies. */
const DIE: Readonly<Record<FoeKind, SoundName | null>> = {
  hound: 'war/yelp',
  reaver: 'war/grunt',
  archer: 'war/grunt',
  butcher: 'war/grunt',
  cart: 'town/crash',
  crow: 'war/crow',
  troll: 'war/troll',
  wyrm: 'war/wyrm-dies',
  hushed: 'ruins/moan',
  ringer: 'ruins/moan',
  dry: 'desert/dust',
  host: 'wood/pop',
  heron: 'sea/heron',
  old_heron: 'sea/heron',
};
/** Deaths that can be heard before the bowl is struck for somebody. */
const FALLS: ReadonlySet<string> = new Set(['shaken', 'fell', 'taken']);
/** How many birds and crickets there are to greet a morning. */
const LIVELY: Readonly<Record<Biome, number>> = {
  meadow: 1,
  highland: 0.7,
  ruins: 0,
  desert: 0,
  fungal: 0.25,
  sea: 0.4,
};
/** Units from the beast's centre: somewhere beyond the edge of the picture. */
const FAR = 620;

const thousandth = (x: number) => x / 1000;

/** Everybody who comes, each kind with its own voice. In the dark nobody can tell who it is. */
function announce({ scene }: Here, foes: readonly FoeCount[], ahead: boolean, here: 0 | 1): void {
  const x = ahead ? FAR : -FAR;
  if (foes.length === 0) return scene.sound('war/horns', x);
  const voices = new Set(foes.flatMap(({ kind }) => COME[kind][here] ?? []));
  [...voices].slice(0, 2).forEach((voice, i) => scene.sound(voice, x, { after: 0.9 * i }));
}

const at =
  (name: SoundName, gain?: number): Heard<{ readonly x: number }> =>
  ({ x }, { scene }) =>
    scene.sound(name, thousandth(x), { gain });
/** Somewhere in the middle of the town, or everywhere. */
const everywhere =
  (name: SoundName, gain?: number): Heard<unknown> =>
  (_, { scene }) =>
    scene.sound(name, 0, { gain });
/** Where the building stands. */
const there =
  (name: SoundName, gain?: number): Heard<{ readonly id: number }> =>
  ({ id }, { scene, town }) =>
    scene.sound(name, town.get(id)?.root.x, { gain });
/** Where this one of us is right now. */
const beside =
  (name: SoundName, gain?: number): Heard<{ readonly resident: number }> =>
  ({ resident }, { scene, people }) =>
    scene.sound(name, people.get(resident)?.x, { gain });
/** At the head of the beast. */
const head =
  (name: SoundName, gain?: number): Heard<unknown> =>
  (_, { scene }) =>
    scene.sound(name, scene.beast.mouth.x, { gain });

/** What is to be heard of everything that happens. A new event has to be thought about here. */
const HEARD: { readonly [K in Event['ev']]: Heard<OfKind<K>> | null } = {
  // ------------------------------------------------------------ the beast
  pace_changed: SILENT,
  beast_decides: ({ motion }, here) => {
    if (motion === 'exhausted') everywhere('beast/collapse')(null, here);
    if (motion === 'walking') head('beast/rise', 0.6)(null, here);
  },
  fed: ({ by_keepers }, here) => head('beast/munch', by_keepers ? 0.6 : 1)(null, here),
  petted: head('beast/purr'),
  healed: head('beast/purr', 0.6),
  wish_made: head('beast/call'),
  wish_granted: head('beast/purr'),
  wish_ignored: head('beast/grumble'),
  restless: head('beast/grumble'),
  bristles: everywhere('beast/bristle'),
  shake_averted: head('beast/snort'),
  shake_begins: everywhere('beast/shake'),
  shake_ends: SILENT,
  beast_sinks: everywhere('beast/collapse', 0.8),
  beast_dreams: head('beast/dream'),

  // ------------------------------------------------------------- the town
  horn: everywhere('town/horn'),
  delivered: ({ good, x }, { scene }) => scene.sound(GOODS[good], thousandth(x)),
  stores_full: SILENT,
  site_empty: SILENT,
  building_placed: there('town/place'),
  building_done: there('town/done'),
  bonded: there('town/laugh', 0.5),
  building_improved: there('town/sign'),
  building_damaged: there('town/crack'),
  building_repaired: SILENT,
  building_lost: ({ x, thrown }, here) => at(thrown ? 'town/crash' : 'town/dismantle')({ x }, here),
  joined: everywhere('town/greet'),
  turned_away: SILENT,
  falling_behind: (_, { scene }) => scene.sound('town/shout', -FAR),
  caught_up: SILENT,
  person_lost: ({ loss, x }, { scene }) => {
    const falls = FALLS.has(loss);
    if (falls) scene.sound('town/fall', thousandth(x));
    // Whoever has only gone away is no dead.
    if (loss === 'nursed' || loss === 'stayed' || loss === 'came_in_spring') return;
    scene.sound('town/knell', 0, { after: falls ? 1.6 : 0.7 });
  },
  tended: SILENT,
  buried: at('town/burial'),
  unburied: at('war/crow'),
  arms_taken: ({ on }, here) => on && everywhere('town/arms')(null, here),
  evening_circle: (_, { scene }) => scene.sound('town/laugh', 0, { after: 9 }),

  // ----------------------------------------------------------------- the way
  fork_ahead: SILENT,
  fork_taken: SILENT,
  leg_begins: SILENT,
  land_left: SILENT,
  clan_stays_behind: SILENT,
  day_turns: ({ part }, { scene, land }) => {
    const gain = LIVELY[land()];
    if (gain === 0) return;
    if (part === 'morning') scene.sound('sky/morning', 0, { gain });
    if (part === 'night') scene.sound('sky/nightfall', 0, { gain });
  },
  weather_sighted: SILENT,
  weather_begins: SILENT,
  weather_ends: SILENT,
  gust: ({ held }, { scene }) => scene.sound('sky/gust', 0, { gain: held ? 0.8 : 1.1 }),
  light_seen: everywhere('tale/sight'),
  light_reached: SILENT,

  // ---------------------------------------------------- the frost, and fire
  frost_near: (_, { scene }) => scene.sound('frost/crack', -FAR),
  frost_here: (_, { scene }) => scene.sound('frost/arrives', -260),
  frost_gone: SILENT,
  frost_goes_around: SILENT,
  frost_shies: (_, { scene }) => scene.sound('frost/shies', -FAR, { after: 0.6 }),
  road_lit: SHOWN,
  burnt_for_road: at('town/crash'),
  foes_burnt: at('war/flee'),
  fire_breaks_out: at('fire/ignite'),
  fire_out: there('fire/douse'),
  burnt_down: at('fire/collapse'),

  // --------------------------------------------------------- the red way
  bled: SHOWN,
  goaded: SHOWN,
  offering_begins: everywhere('tale/strange'),
  offering_broken: SILENT,
  offering_made: at('red/altar'),
  red_rises: everywhere('red/rises'),
  red_falls: SILENT,
  hounds_coming: (_, { scene }) => scene.sound('war/howl', -FAR),
  hounds_gone: SILENT,
  hound_crushed: at('war/yelp'),
  bitten: at('war/snarl'),
  travellers_torn: (_, { scene }) => scene.sound('war/snarl', FAR),
  demands_life: SHOWN,
  devoured: SHOWN,

  // ----------------------------------------------------------------- war
  raid_coming: ({ foes, ahead }, here) => announce(here, foes, ahead, 0),
  scout_gone: SILENT,
  raid_begins: ({ foes, ahead }, here) => announce(here, foes, ahead, 1),
  more_coming: ({ foes, ahead }, here) => announce(here, foes, ahead, 0),
  foes_flee: everywhere('war/flee'),
  raid_ends: ({ slain }, { scene }) => {
    if (slain > 0) scene.sound('tale/won', 0, { after: 0.8 });
    scene.sound('town/cheer', 0, { after: 1.6, gain: slain > 0 ? 1 : 0.6 });
  },
  foes_slain: ({ kind, count, x }, { scene }) => {
    const voice = DIE[kind];
    if (!voice) return;
    // It screams before it falls.
    if (kind === 'wyrm') scene.sound('war/wyrm-cry', thousandth(x), { rate: 0.8 });
    for (let i = 0; i < Math.min(3, count); i++) scene.sound(voice, thousandth(x), { after: 0.14 * i });
    if (kind === 'wyrm') scene.sound('town/triumph', 0, { after: 3.2 });
  },
  loot_won: at('war/loot'),
  robbed: at('war/loot', 0.6),
  wounded: beside('town/wounded'),
  beast_struck: SHOWN,
  stomped: SHOWN,
  tossed: ({ x, hits }, { scene }) => hits > 0 && scene.sound('beast/ram', thousandth(x)),
  roared: SHOWN,
  harpooned: at('war/harpoon-bites'),
  chain_cut: at('war/chain-cut'),
  boulder_hits: at('war/boulder'),
  pitch_poured: at('war/pitch'),
  troll_fed: at('beast/munch'),
  wyrm_leaves: (_, { scene }) => scene.sound('war/wyrm-leaves', 300),

  // ------------------------------------------------- what is by the wayside
  encounter_ahead: everywhere('tale/sight'),
  encounter_opens: everywhere('tale/opens'),
  encounter_missed: SILENT,
  encounter_begins: SILENT,
  encounter_ends: ({ by_itself, lost, luck, joined, goods, spirit, mood, health, frost }, { scene }) => {
    if (by_itself) return;
    const bad = lost.length > 0 || luck === 'failed' || spirit < 0 || mood < 0 || health < 0;
    const good = joined.length > 0 || frost > 0 || spirit > 0 || mood > 0 || goods.some((amount) => amount > 0);
    // Whoever has won something and lost somebody for it does not know what to make of it either.
    scene.sound(bad === good ? 'tale/strange' : bad ? 'tale/bad' : 'tale/good');
  },
  aftermath: ({ what }, { scene }) => {
    if (what === 'giants_answer') scene.sound('tale/giants', 420);
    else if (what === 'calf_hurt' || what === 'calf_falls_behind') scene.sound('tale/calf', -180);
    else scene.sound('tale/echo');
  },

  // ----------------------------------------------------------- the lands
  land_warns: ({ gauge }, { scene }) => gauge === 'stir' && scene.sound('ruins/stir', 260),
  sleepwalker_comes: (_, { scene }) => scene.sound('ruins/slippers', 420),
  sleepwalker_wakes: (_, { scene }) => scene.sound('ruins/moan', 200),
  hushed_wake: everywhere('ruins/wake'),
  hushed_lose_us: everywhere('ruins/return'),
  hushed_mourned: SILENT,
  city_empty: SILENT,
  ringer_seen: everywhere('tale/sight'),
  ringer_wakes: (_, { scene }) => scene.sound('ruins/stir', FAR),
  ringer_answered: SILENT,
  ringer_passed: SILENT,
  child_awake: everywhere('ruins/child'),
  fell_ill: beside('town/cough'),
  cured: beside('town/greet', 0.5),
  fever_over: everywhere('town/cheer', 0.8),
  rag_hung: there('town/cloth'),
  blanket_folded: beside('town/cloth'),
  met_again: ({ lives }, here) => everywhere(lives ? 'town/cheer' : 'town/knell')(null, here),
  cough_left: (_, { scene }) => scene.sound('town/cough', -FAR),
  fainted: beside('town/hold', 0.4),
  dry_rise: (_, { scene }) => scene.sound('desert/rise', 160),
  dry_drinks: at('beast/munch', 0.4),
  dry_crumbles: at('desert/dust'),
  night_raises: everywhere('desert/rise'),
  light_sweeps: everywhere('desert/sweep'),
  storm_bares: (_, { scene }) => scene.sound('desert/bares', 380),
  mirage_fades: (_, { scene }) => scene.sound('desert/mirage', 320),
  cap_bursts: at('wood/pop'),
  host_bursts: at('wood/pop'),
  blooms: beside('wood/bloom'),
  caps_die: SILENT,
  wood_calls: (_, { scene }) => scene.sound('wood/calls', 260),
  torn_away: beside('wood/tears'),
  called_back: beside('town/rope'),
  bloom_falls: beside('wood/falls'),
  dead_gets_up: at('wood/hum'),
  friend_among_them: everywhere('tale/strange'),
  deep_begins: everywhere('sea/plunge'),
  wave: everywhere('sea/wave'),
  deep_ends: everywhere('sea/drain'),
  swims: beside('sea/splash'),
  herons_stay: SILENT,
  hooked: at('sea/hooked'),
  basket_spills: at('sea/basket'),

  ended: ({ kind }, here) => {
    // Whom the cold kills does not go so quietly, see throes.ts.
    if (here.scene.freezing.age >= 0) return;
    everywhere(kind === 'arrived' || kind === 'arrived_red' ? 'beast/sigh' : 'beast/last-breath')(null, here);
  },
};

export class Ear {
  readonly #here: Here;

  constructor(scene: Scene, parts: Omit<Here, 'scene'>) {
    this.#here = { scene, ...parts };
  }

  hear(event: Event): void {
    const heard = HEARD[event.ev] as Heard<Event> | null;
    heard?.(event, this.#here);
  }
}
