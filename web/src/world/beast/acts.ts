/**
 * Short performances of the head: a picture for every moment and how neck and
 * head move with it. While one runs, the usual expression waits.
 */
import type { Texture } from 'pixi.js';
import { beast, red, war, type SpriteSpec } from '../../assets/manifest';
import { clipOf, frameAt, type Clip } from '../life/clips';
import { smoothstep } from '../math';
import type { TextureStore } from '../scene';

const DEGREE = Math.PI / 180;

/** Pairs of milliseconds and degrees or pixels, eased from one to the next. */
type Curve = readonly (readonly [number, number])[];

type Pictures = readonly [spec: SpriteSpec, tag: string];

interface Act {
  /** For the animal we know and for the red one, both with frames of the same length. */
  readonly kind: Pictures;
  readonly red: Pictures;
  /** Face of every day that stands in while the picture has not been drawn. */
  readonly face: string;
  /** Milliseconds the first frame is held before the others, and the last one after them. */
  readonly wait: number;
  readonly hold: number;
  readonly neck: Curve;
  readonly head: Curve;
  /** Pixels the whole body throws itself forward. */
  readonly thrust?: Curve;
}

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
  /** Snaps somebody out of the air. */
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

  update(ms: number): void {
    this.neck = this.head = this.thrust = this.lunge = 0;
    if (!this.#act) return;
    this.#age += ms;
    const { neck, head, thrust, wait, hold } = this.#act;
    this.neck = along(neck, this.#age) * DEGREE;
    this.head = along(head, this.#age) * DEGREE;
    if (thrust) {
      const reach = along(thrust, this.#age);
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

  #clip([spec, tag]: Pictures, face: string, everyday: SpriteSpec): Clip {
    return this.#textures.has(spec) ? clipOf(this.#textures, spec, tag) : clipOf(this.#textures, everyday, face);
  }
}

/** The value of a curve at some time, eased from one point to the next. */
function along(curve: Curve, time: number): number {
  let i = 0;
  while (i < curve.length - 1 && curve[i + 1]![0] <= time) i++;
  const [from, start] = curve[i]!;
  const next = curve[i + 1];
  return next ? start + (next[1] - start) * smoothstep(from, next[0], time) : start;
}
