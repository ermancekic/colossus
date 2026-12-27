/**
 * How every kind of foe is shown, in the world and in the interface: one entry
 * per `FoeKind`, so that nothing can be forgotten. The numbers of a fight are a
 * matter of the simulation.
 */
import { bones, foes, red, type SpriteSpec } from '../../assets/manifest';
import { FOE_KIND, type FoeAct, type FoeKind } from '../../generated/types';

/**
 * `step`: frames follow the way covered, so that feet do not slide. `loop`:
 * runs on with time. `once`: from the beginning of the act, then the last
 * frame stays. `back`: the same from the last frame to the first. `still`: only
 * the first frame. `poised`: the last one, and now and then the one before it.
 * `stirs`: the first one, and now and then all the others.
 */
export type Play = 'step' | 'loop' | 'once' | 'back' | 'still' | 'poised' | 'stirs';

const PLAYS: Partial<Record<FoeAct, Play>> = {
  walk: 'step',
  sleepwalk: 'step',
  crumble: 'once',
  run: 'step',
  roll: 'step',
  climb: 'step',
  flee: 'step',
  throw: 'once',
  lift: 'once',
  shoot: 'once',
  torch: 'once',
  hew: 'once',
  hurt: 'once',
  rise: 'once',
  lie: 'back',
  wake: 'once',
  ring: 'once',
  sit: 'once',
  frozen: 'still',
};

/** What is known of everybody, whoever draws them. */
export interface FoeLook {
  /** Its pictures, one for each look. What the first can do and another cannot looks like its usual way to get about. */
  readonly art: readonly [SpriteSpec, ...SpriteSpec[]];
  /** The worst gives an attack its name, its icon and its advice. No two are equally bad. */
  readonly menace: number;
  /** Has the red board at the edge of the picture. */
  readonly terrible: boolean;
  /** The ballista aims at the one worth the most. `null`: at anybody else, but not at this one. */
  readonly bolt: number | null;
  /** Height of its middle, where it is hit. */
  readonly middle: number;
  /** Units the camera leaves between it and the edge of the picture. */
  readonly room: number;
  /** The blood it leaves where it dies, `null` if it has none. */
  readonly pool: 'small' | 'large' | null;
  /** What comes off it under a blow, besides blood. */
  readonly sheds: 'wood' | 'rock' | 'feathers' | 'spores' | null;
}

/** A torch in the hand of a raider under the red moon. */
interface Bearer {
  /** From the feet to the middle of the torch, looking to the right. */
  readonly x: number;
  readonly y: number;
  /** One in so many has one. */
  readonly every: number;
  /** While this is what they do. For everything else they need their hands. */
  readonly tags: readonly string[];
}

/** What a watchman carries. All places from the feet, looking to the right. */
interface Bell {
  readonly x: number;
  readonly y: number;
  /** The pictures in which his lamp burns. */
  readonly lamp: { readonly x: number; readonly y: number; readonly tags: readonly string[] };
  /** Milliseconds into an act at which it strikes, is lifted or comes down on the ground. */
  readonly lands: Readonly<Partial<Record<FoeAct, number>>>;
  /** Milliseconds at which each picture of his waking ends: nobody is on his feet at once after three hundred years. */
  readonly wakes: readonly number[];
}

/** Somebody who lies in the sand and turns to dust in the sun. */
interface Sand {
  /** What is to be seen of them while they lie there. */
  readonly mound: SpriteSpec;
  /** Their left eye from the feet, looking to the right: on their feet, and under the mound. At night there is nothing else to be seen of them. */
  readonly eyes: { readonly up: readonly [x: number, y: number]; readonly under: readonly [x: number, y: number] };
  /** Milliseconds at which each picture of their end is over. */
  readonly crumbles: readonly number[];
}

/** What else is needed of those whom foes.ts draws. */
export interface FigureLook extends FoeLook {
  /** Shown for every act that has neither a tag of its name nor an entry in `acts`: how it gets about. */
  readonly usual: string;
  /** Tags for acts that look like another one. */
  readonly acts: Readonly<Partial<Record<FoeAct, string>>>;
  /**
   * First frame after the decisive moment of an act: the string is let go, the
   * axe lands. The frames before it are held until the simulation says so.
   */
  readonly releases: Readonly<Partial<Record<FoeAct, number>>>;
  /** Units covered while one frame of its walk is shown. */
  readonly stride: number;
  readonly flies: boolean;
  /**
   * Stands beyond the road, behind the legs of the beast: always, or only until
   * something has woken it. Then it steps forward, and nothing hides it any more.
   */
  readonly far: boolean | 'asleep';
  /**
   * When it does harm and gets a red edge, so that nobody takes it for one of
   * ours: among the houses only, at the legs of the beast or in a dive, too, or
   * from its own door on, as long as it looks for us.
   */
  readonly edge: 'aboard' | 'legs' | 'dive' | 'door' | null;
  /** Milliseconds it reels from a heavy blow, and by how many pixels. `null`: it only flinches. */
  readonly reels: { readonly ms: number; readonly pixels: number } | null;
  /** Milliseconds between two puffs of dust under its feet or wheels. */
  readonly dust: number | null;
  readonly torch: Bearer | null;
  readonly bell: Bell | null;
  /** A lamp that swings below a cloak on stilts: from the feet, looking to the right. */
  readonly lantern?: { readonly x: number; readonly y: number };
  /** Comes out of a house and goes back into one. */
  readonly indoors: boolean;
  /**
   * The candle of those who walk in their sleep: from the feet to the top left
   * corner of its stick, looking to the right, for each look.
   */
  readonly candle:
    | readonly {
        readonly x: number;
        readonly y: number;
        /** It is in the picture already. */ readonly drawn: boolean;
      }[]
    | null;
  /** Carries away what it robs in a sack. */
  readonly sack: boolean;
  /** Climbs up on a rope with a hook. */
  readonly hooks: boolean;
  readonly sand: Sand | null;
  /**
   * Stands on the ground of the sea on stilts as high as masts, behind the surface of
   * the water. The hook goes out to the left, and that is how those pictures are drawn.
   */
  readonly stilts: boolean;
}

/** These have code of their own: the pack in red/hounds.ts, the wyrm in wyrm.ts. */
type Special = 'hound' | 'wyrm';
type Standing = Exclude<FoeKind, Special>;

const USUAL_ROOM = 34;

/** What the two robbers on stilts have in common. */
const HERON = {
  terrible: false,
  middle: 196,
  pool: null,
  sheds: 'feathers',
  usual: 'stride',
  acts: { fall: 'topple' },
  // The hook is out, and waits there until it has got something.
  releases: { reach: 2 },
  flies: false,
  far: false,
  edge: null,
  dust: null,
  torch: null,
  bell: null,
  indoors: false,
  candle: null,
  sack: false,
  hooks: false,
  sand: null,
  stilts: true,
} as const;

export const FOE_LOOKS: Readonly<Record<Special, FoeLook> & Record<Standing, FigureLook>> = {
  hound: {
    art: [red.hound],
    menace: 1,
    terrible: false,
    bolt: null,
    middle: 8,
    room: USUAL_ROOM,
    pool: 'small',
    sheds: null,
  },
  reaver: {
    art: [foes['reaver-0'], foes['reaver-1']],
    menace: 4,
    terrible: false,
    bolt: 0,
    middle: 9,
    room: USUAL_ROOM,
    pool: 'small',
    sheds: null,
    usual: 'run',
    acts: { rob: 'fight', hurt: 'fall' },
    releases: { throw: 2, torch: 1 },
    stride: 4.6,
    flies: false,
    far: false,
    edge: 'aboard',
    reels: null,
    dust: null,
    torch: { x: 8, y: -14, every: 2, tags: ['run'] },
    bell: null,
    indoors: false,
    candle: null,
    sack: true,
    stilts: false,
    hooks: true,
    sand: null,
  },
  archer: {
    art: [foes.archer],
    menace: 3,
    terrible: false,
    bolt: 1,
    middle: 9,
    room: USUAL_ROOM,
    pool: 'small',
    sheds: null,
    usual: 'run',
    acts: { hurt: 'fall' },
    releases: { shoot: 2 },
    stride: 4.6,
    flies: false,
    far: false,
    edge: null,
    reels: null,
    dust: null,
    torch: null,
    bell: null,
    indoors: false,
    candle: null,
    sack: false,
    stilts: false,
    hooks: false,
    sand: null,
  },
  butcher: {
    art: [foes.butcher],
    menace: 6,
    terrible: true,
    bolt: 4,
    middle: 20,
    room: USUAL_ROOM,
    pool: 'large',
    sheds: null,
    usual: 'walk',
    acts: { fight: 'hew', fall: 'hurt' },
    releases: { hew: 2 },
    stride: 7,
    flies: false,
    far: false,
    edge: 'legs',
    reels: { ms: 620, pixels: 13 },
    dust: 420,
    torch: { x: 14, y: -20, every: 1, tags: ['walk'] },
    bell: null,
    indoors: false,
    candle: null,
    sack: false,
    stilts: false,
    hooks: false,
    sand: null,
  },
  cart: {
    art: [foes.cart],
    menace: 7,
    terrible: true,
    bolt: 5,
    middle: 24,
    room: 58,
    pool: null,
    sheds: 'wood',
    usual: 'roll',
    acts: {},
    releases: { shoot: 2 },
    stride: 5,
    flies: false,
    far: false,
    edge: null,
    reels: { ms: 700, pixels: 10 },
    dust: 150,
    // Beside the one who aims.
    torch: { x: 19, y: -37, every: 1, tags: ['roll', 'shoot'] },
    bell: null,
    indoors: false,
    candle: null,
    sack: false,
    stilts: false,
    hooks: false,
    sand: null,
  },
  crow: {
    art: [foes.crow],
    menace: 2,
    terrible: false,
    bolt: null,
    middle: 0,
    room: USUAL_ROOM,
    pool: 'small',
    sheds: 'feathers',
    usual: 'fly',
    acts: { eat: 'peck' },
    releases: {},
    stride: 8,
    flies: true,
    far: false,
    edge: 'dive',
    reels: null,
    dust: null,
    torch: null,
    bell: null,
    indoors: false,
    candle: null,
    sack: false,
    stilts: false,
    hooks: false,
    sand: null,
  },
  troll: {
    art: [foes.troll],
    menace: 8,
    terrible: true,
    bolt: 2,
    middle: 46,
    room: 48,
    pool: 'large',
    sheds: 'rock',
    usual: 'idle',
    acts: {},
    releases: { throw: 1 },
    stride: 12,
    flies: false,
    far: true,
    edge: null,
    reels: { ms: 900, pixels: 17 },
    dust: null,
    torch: null,
    bell: null,
    indoors: false,
    candle: null,
    sack: false,
    stilts: false,
    hooks: false,
    sand: null,
  },
  wyrm: {
    art: [foes.wyrm],
    menace: 10,
    terrible: true,
    bolt: 6,
    middle: 110,
    room: 84,
    pool: 'large',
    sheds: null,
  },
  hushed: {
    art: [foes['hushed-0'], foes['hushed-1']],
    menace: 5,
    terrible: false,
    bolt: null,
    middle: 9,
    room: USUAL_ROOM,
    pool: 'small',
    sheds: null,
    usual: 'walk',
    acts: { fight: 'strike', hurt: 'fall', frozen: 'cover', lie: 'rise', sleepwalk: 'walk' },
    releases: {},
    stride: 4.6,
    flies: false,
    far: false,
    edge: 'door',
    reels: null,
    dust: null,
    torch: null,
    bell: null,
    indoors: true,
    candle: [
      { x: 6, y: -13, drawn: false },
      { x: 4, y: -13, drawn: true },
    ],
    sack: false,
    stilts: false,
    hooks: false,
    sand: null,
  },
  ringer: {
    art: [foes.ringer],
    menace: 9,
    terrible: true,
    bolt: 3,
    middle: 50,
    room: 52,
    pool: 'large',
    sheds: 'rock',
    usual: 'sleep',
    acts: { listen: 'wake' },
    releases: {},
    stride: 12,
    flies: false,
    far: 'asleep',
    edge: null,
    reels: { ms: 900, pixels: 17 },
    dust: null,
    torch: null,
    bell: {
      x: -12,
      y: -84,
      lamp: { x: 37, y: -77, tags: ['wake', 'ring', 'hurt'] },
      lands: { wake: 1700, ring: 460, sit: 840 },
      wakes: [1700, 3000, 4200],
    },
    indoors: false,
    candle: null,
    sack: false,
    stilts: false,
    hooks: false,
    sand: null,
  },
  dry: {
    // The second picture is the one that has drunk.
    art: [foes['dry-0'], foes['dry-1']],
    menace: 5.5,
    terrible: false,
    bolt: null,
    middle: 9,
    room: USUAL_ROOM,
    pool: null,
    sheds: null,
    usual: 'walk',
    acts: { fight: 'strike', hurt: 'fall' },
    releases: {},
    stride: 4.6,
    flies: false,
    far: false,
    edge: 'aboard',
    reels: null,
    dust: null,
    torch: null,
    bell: null,
    indoors: false,
    candle: null,
    sack: false,
    stilts: false,
    hooks: false,
    sand: {
      mound: bones.mound,
      eyes: { up: [1, -12], under: [-4, -4] },
      // As long as the rules give them.
      crumbles: [160, 400, 680, 940, 1200],
    },
  },
  host: {
    art: [foes['host-0'], foes['host-1']],
    menace: 4.5,
    terrible: false,
    bolt: null,
    middle: 9,
    room: USUAL_ROOM,
    pool: null,
    sheds: 'spores',
    usual: 'walk',
    acts: { idle: 'hum', fight: 'hum', hurt: 'fall', frozen: 'hum' },
    releases: {},
    stride: 4.6,
    flies: false,
    far: false,
    // They do no harm that anybody would call by that name.
    edge: null,
    reels: null,
    dust: null,
    torch: null,
    bell: null,
    indoors: false,
    candle: null,
    sack: false,
    stilts: false,
    hooks: false,
    sand: null,
  },
  heron: {
    art: [foes.heron],
    menace: 4.2,
    ...HERON,
    bolt: null,
    room: 60,
    stride: 14.7,
    reels: null,
    lantern: { x: -8, y: -197 },
  },
  old_heron: {
    art: [foes['old-heron']],
    menace: 7.5,
    ...HERON,
    bolt: 2.5,
    room: 70,
    stride: 18,
    reels: { ms: 420, pixels: 6 },
    lantern: { x: -31, y: -201 },
  },
};

/** `null` for those who have code of their own. */
export function figureOf(kind: FoeKind): FigureLook | null {
  const look = FOE_LOOKS[kind];
  return 'usual' in look ? look : null;
}

/** Everybody whom foes.ts draws. */
export const FIGURES: readonly FigureLook[] = FOE_KIND.flatMap((kind) => figureOf(kind) ?? []);

/** The worst of them first. */
export const byMenace = (a: FoeKind, b: FoeKind): number => FOE_LOOKS[b].menace - FOE_LOOKS[a].menace;

export const specOf = (kind: FoeKind, look: number): SpriteSpec => {
  const { art } = FOE_LOOKS[kind];
  return art[look % art.length]!;
};

/** The tag of the mound among the pictures of whoever lies under it. */
export const MOUND = 'mound';

export function tagOf({ art, acts, usual, sand }: FigureLook, act: FoeAct, picture = 0): { tag: string; play: Play } {
  if (act === 'lie' && sand) return { tag: MOUND, play: 'stirs' };
  const name = acts[act] ?? act;
  const tag = name in art[picture]!.tags! ? name : usual;
  // Whoever has no picture for standing stops in the middle of a step, and whoever has none for listening leans forward.
  const halts = act === 'idle' && PLAYS[tag as FoeAct] === 'step';
  const leans = act === 'listen' && tag !== act;
  return { tag, play: halts ? 'still' : leans ? 'poised' : (PLAYS[act] ?? 'loop') };
}
