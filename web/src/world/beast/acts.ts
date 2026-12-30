/**
 * Short performances of the head: a picture for every moment and how neck and
 * head move with it. While one runs, the usual expression waits.
 */
import type { Texture } from 'pixi.js';
import { beast, red, war, type SpriteSpec } from '../../assets/manifest';
import { clipOf, frameAt, type Clip } from '../life/clips';
import { valueAt, type Curve } from '../math';
import type { TextureStore } from '../scene';

const DEGREE = Math.PI / 180;

type Pictures = readonly [spec: SpriteSpec, tag: string];
/** Several animations one after the other, each for some milliseconds. */
type Sequel = readonly { readonly picture: Pictures; readonly lasts: number; readonly again?: boolean }[];

interface Act {
  /** For the animal we know and for the red one, both with frames of the same length. */
  readonly kind: Pictures | Sequel;
  readonly red: Pictures | Sequel;
  /** Face of every day that stands in while the picture has not been drawn. */
  readonly face: string;
  /** Milliseconds the first frame is held before the others, and the last one after them. */
  readonly wait: number;
  readonly hold: number;
  /** Milliseconds, and degrees from there on. */
  readonly neck: Curve;
  readonly head: Curve;
  /** Pixels the whole body throws itself forward. */
  readonly thrust?: Curve;
  /** Which way the head faces: 1 ahead, -1 back over the town. */
  readonly facing?: Curve;
}

/** Milliseconds from the beginning of a taking: the jaws close around somebody, bite, and it looks ahead again. */
export const TAKING = { grab: 1000, bite: 2350, turn: 3050, end: 4500 } as const;

/** Open jaws, somebody between them, the crunch, and one eye on us. */
const taking = (fight: SpriteSpec, devour: SpriteSpec): Sequel => [
  { picture: [fight, 'roar'], lasts: 420 },
  { picture: [fight, 'bite'], lasts: TAKING.grab - 420 },
  { picture: [devour, 'lift'], lasts: TAKING.bite - TAKING.grab, again: true },
  { picture: [devour, 'bite'], lasts: 420 },
  { picture: [devour, 'after'], lasts: TAKING.end - TAKING.bite - 420 },
];

const ACTS = {
  /** A blade or a spike goes in. */
  hurt: {
    kind: [war.headFight, 'hurt'],
    red: [war.headFightRed, 'hurt'],
    face: 'angry',
    wait: 0,
    hold: 450,
    neck: [
      [0, 0],
      [110, -9],
      [420, 3],
      [900, 0],
    ],
    head: [
      [0, 0],
      [90, -17],
      [360, 5],
      [900, 0],
    ],
  },
  /** The cold bites: its head flies up, and it cries out. */
  cry: {
    kind: [war.headFight, 'roar'],
    red: [war.headFightRed, 'roar'],
    face: 'call',
    wait: -180,
    hold: 60,
    neck: [
      [0, 0],
      [170, -11],
      [760, -8],
      [1400, 0],
    ],
    head: [
      [0, 0],
      [150, -21],
      [760, -15],
      [1400, 0],
    ],
  },
  /** Bellows with the head thrown up. */
  roar: {
    kind: [war.headFight, 'roar'],
    red: [war.headFightRed, 'roar'],
    face: 'call',
    wait: 150,
    hold: 700,
    neck: [
      [0, 0],
      [260, 9],
      [620, -14],
      [1300, -11],
      [1900, 0],
    ],
    head: [
      [0, 0],
      [260, 14],
      [600, -24],
      [1300, -20],
      [1900, 0],
    ],
  },
  /** Digs the horns under whatever stands before it and flings it up. The blow lands after 600 ms. */
  toss: {
    kind: [war.headFight, 'toss'],
    red: [war.headFightRed, 'toss'],
    face: 'angry',
    wait: 240,
    hold: 150,
    neck: [
      [0, 0],
      [330, 34],
      [460, 32],
      [590, -20],
      [920, -14],
      [1500, 0],
    ],
    head: [
      [0, 0],
      [330, 26],
      [460, 20],
      [590, -34],
      [920, -22],
      [1500, 0],
    ],
    // Falls back on its haunches, then puts all its weight behind the horns.
    thrust: [
      [0, 0],
      [330, -12],
      [450, -10],
      [600, 26],
      [860, 24],
      [1600, 0],
    ],
  },
  /** Turns its head back over the town, takes somebody, and lifts them up for all to see. */
  take: {
    kind: taking(war.headFight, war.devour),
    red: taking(war.headFightRed, war.devourRed),
    face: 'angry',
    wait: 0,
    hold: 0,
    neck: [
      [0, 0],
      [420, -42],
      [700, -66],
      [980, -62],
      [1400, -88],
      [2250, -94],
      [2390, -72],
      [2700, -80],
      [3050, -60],
      [3500, -10],
      [4500, 0],
    ],
    head: [
      [0, 0],
      [420, -14],
      [700, 4],
      [980, -10],
      [1400, -30],
      [2250, -34],
      [2390, -8],
      [2700, -18],
      [3050, -14],
      [3500, -4],
      [4500, 0],
    ],
    facing: [
      [420, 1],
      [720, -1],
      [TAKING.turn, -1],
      [TAKING.turn + 330, 1],
    ],
  },
  /** The same with somebody who stands on the road before it. */
  takeBelow: {
    kind: taking(war.headFight, war.devour),
    red: taking(war.headFightRed, war.devourRed),
    face: 'angry',
    wait: 0,
    hold: 0,
    neck: [
      [0, 0],
      [450, -16],
      [900, 40],
      [1030, 42],
      [1500, -26],
      [2250, -30],
      [2390, -4],
      [2700, -12],
      [4000, 0],
      [4500, 0],
    ],
    head: [
      [0, 0],
      [450, -24],
      [900, 26],
      [1030, 24],
      [1500, -32],
      [2250, -34],
      [2390, 10],
      [2700, -6],
      [4000, 0],
      [4500, 0],
    ],
  },
  /** Drinks what has been given at the altar. */
  devour: {
    kind: [war.headFight, 'bite'],
    red: [red.head, 'devour'],
    face: 'chew',
    wait: 420,
    hold: 700,
    neck: [
      [0, 0],
      [400, -13],
      [640, 16],
      [1100, -9],
      [1800, -4],
      [2300, 0],
    ],
    head: [
      [0, 0],
      [400, -26],
      [620, 13],
      [1000, -20],
      [1700, -8],
      [2300, 0],
    ],
  },
} as const satisfies Record<string, Act>;

export type ActName = keyof typeof ACTS;

/** Plays one act at a time. A new one takes over from the last. */
export class Acting {
  /** Radians that are added to neck and head. */
  neck = 0;
  head = 0;
  /** Pixels the body is ahead of its place, and how much of the whole lunge that is, 0..1. */
  thrust = 0;
  lunge = 0;
  /** Which way the head faces, 1 ahead to -1 back. */
  facing = 1;
  readonly #textures: TextureStore;
  #act: Act | null = null;
  #kind: Clip | null = null;
  #red: Clip | null = null;
  #age = 0;
  #power = 1;

  constructor(textures: TextureStore) {
    this.#textures = textures;
  }

  get busy(): boolean {
    return this.#act !== null;
  }

  /** `power`: how far it throws itself forward, compared with the usual. */
  start(name: ActName, power = 1): void {
    const act: Act = ACTS[name];
    this.#power = power;
    this.#act = act;
    this.#kind = this.#clip(act.kind, act.face, beast.head);
    this.#red = this.#clip(act.red, act.face, red.head);
    this.#age = 0;
  }

  /** Whatever it was doing, it does not matter any more. */
  stop(): void {
    this.#act = null;
  }

  update(ms: number): void {
    this.neck = this.head = this.thrust = this.lunge = 0;
    this.facing = 1;
    if (!this.#act) return;
    this.#age += ms;
    const { neck, head, thrust, facing, wait, hold } = this.#act;
    if (facing) this.facing = valueAt(facing, this.#age);
    this.neck = valueAt(neck, this.#age) * DEGREE;
    this.head = valueAt(head, this.#age) * DEGREE;
    if (thrust) {
      const reach = valueAt(thrust, this.#age);
      this.thrust = reach * this.#power;
      this.lunge = Math.max(0, reach) / Math.max(...thrust.map(([, pixels]) => pixels));
    }
    if (this.#age > Math.max((thrust ?? neck).at(-1)![0], wait + this.#kind!.length + hold)) this.#act = null;
  }

  /** Picture of this moment, `null` while no act runs or the head only moves. */
  picture(red: boolean): Texture | null {
    if (!this.#act) return null;
    const clip = (red ? this.#red : this.#kind)!;
    const time = this.#age - this.#act.wait;
    if (time > clip.length + this.#act.hold) return null;
    return frameAt(clip, Math.min(Math.max(0, time), clip.length - 1));
  }

  #clip(act: Pictures | Sequel, face: string, everyday: SpriteSpec): Clip {
    if (isSequel(act))
      return joined(act.map(({ picture, ...part }) => ({ ...part, clip: this.#clip(picture, face, everyday) })));
    const [spec, tag] = act;
    return this.#textures.has(spec) ? clipOf(this.#textures, spec, tag) : clipOf(this.#textures, everyday, face);
  }
}

const isSequel = (act: Pictures | Sequel): act is Sequel => typeof act[1] === 'object';

/** One clip after the other. The last picture of each stays until its time is over, unless it is repeated. */
export function joined(parts: readonly { clip: Clip; lasts: number; again?: boolean }[]): Clip {
  const frames: Texture[] = [];
  const ends: number[] = [];
  let from = 0;
  for (const { clip, lasts, again } of parts) {
    for (let i = 0, time = 0; time < lasts; i = (i + 1) % clip.frames.length) {
      const own = clip.ends[i]! - (clip.ends[i - 1] ?? 0);
      const stays = !again && i === clip.frames.length - 1;
      time = stays ? lasts : Math.min(lasts, time + own);
      frames.push(clip.frames[i]!);
      ends.push(from + time);
    }
    from += lasts;
  }
  return { frames, ends, length: from };
}
