/**
 * The street of the Fallen City. The houses tell without a number how much
 * those inside have heard of us: a lamp behind the shutters goes out, pigeons
 * leave the cornices, the shutters open, first a gap and then all the way.
 */
import { Container, Sprite, Texture } from 'pixi.js';
import { fx, street as art, type SpriteSpec } from '../../assets/manifest';
import { FOESLOT_STRIDE, FoeSlot, FrontSlot, FRONTSLOT_STRIDE, Head } from '../../generated/layout';
import { FOE_KIND, PLACE } from '../../generated/types';
import type { FrameView } from '../../sim/contract';
import { tints } from '../land/dusk';
import { gateBefore } from '../land/valley';
import { approach, clamp, hash } from '../math';
import type { Moment, Scene } from '../scene';
import { Glow } from '../war/glow';
import { Views } from '../war/views';
import { Arch } from './arch';
import { clipOf, frameAt, type Clip } from './clips';
import { COATS, Coats } from './coats';
import { Particles, type ParticleKind } from './particles';
import { Pigeon } from './pigeons';
import { between } from './rows';

interface HouseArt {
  readonly art: SpriteSpec;
  /** Ledges that dust lies on, in the picture: from, to, and the row. */
  readonly ledges: readonly (readonly [from: number, to: number, y: number])[];
  /** Where a pigeon can sit. */
  readonly perches: readonly (readonly [x: number, y: number])[];
  /** The gap between two shutters that a lamp shines through. */
  readonly lamp: { readonly x: number; readonly y: number; readonly height: number };
}

/** In the order of `FrontSlot.Look`. An arch comes after them. */
const HOUSES: readonly HouseArt[] = [
  {
    art: art['front-0'],
    ledges: [
      [44, 118, 18],
      [28, 118, 49],
      [12, 116, 86],
    ],
    perches: [
      [58, 14],
      [79, 14],
      [104, 14],
      [35, 46],
      [111, 46],
      [47, 68],
      [84, 68],
    ],
    lamp: { x: 98, y: 58, height: 16 },
  },
  {
    art: art['front-1'],
    ledges: [
      [30, 119, 74],
      [86, 119, 40],
      [44, 59, 7],
    ],
    perches: [
      [51, 3],
      [28, 23],
      [10, 38],
      [20, 31],
      [92, 37],
      [114, 70],
    ],
    lamp: { x: 61, y: 48, height: 17 },
  },
  {
    art: art['front-2'],
    ledges: [
      [64, 120, 34],
      [8, 58, 64],
      [54, 80, 91],
    ],
    perches: [
      [70, 30],
      [112, 30],
      [90, 1],
      [14, 60],
      [57, 60],
      [98, 30],
    ],
    lamp: { x: 104, y: 65, height: 17 },
  },
  {
    art: art['front-3'],
    ledges: [
      [42, 86, 12],
      [9, 118, 39],
      [9, 118, 77],
    ],
    perches: [
      [50, 8],
      [79, 8],
      [114, 36],
      [14, 74],
      [46, 74],
      [90, 74],
    ],
    lamp: { x: 99, y: 50, height: 17 },
  },
];

const WIDTH = art['front-0'].w;
const HEIGHT = art['front-0'].h;
/** Beyond the road, behind everything that lies or stands on it. */
const FOOT = -9;

const STAGES = ['shut', 'ajar', 'awake'] as const;
const AJAR = 1;
/** Permille of noise from which on the shutters open a gap and all the way: STIR_CREEPS and STIR_WARNS in the simulation. */
const OPENS = [400, 700] as const;
/** One house opens a little earlier than the next, and none closes at the first silence. */
const NERVE = 55;
const CALMS = 110;
/** Milliseconds until somebody has got to the window, at least and so much more. */
const GETS_UP = [140, 900] as const;
const RATTLES_MS = 260;

/** A lamp burns in so many of them, and is blown out at this noise. */
const LAMPS = 0.45;
const LAMP_OUT = 210;
const LAMP = 0xf7b733;

/** Noise in permille that comes all at once and makes everybody start. */
const BANG = 55;
/** From this noise on dust trickles from the ledges, so many grains at a time. Milliseconds between two when it could not be louder. */
const TRICKLES = 260;
const TRICKLE_MS = 420;
const GRAINS = 5;
/** Lit and in the shade, or it would not be seen before the wall. */
const SAND = [0xfff3cf, 0xf0deb4, 0x7d5d5c] as const;

const GRAIN: ParticleKind = {
  frames: [Texture.WHITE],
  play: 'span',
  life: 1250,
  gravity: 130,
  drag: 0.3,
  flutter: 3,
  spin: 0,
  floor: 2,
  follows: false,
};

/** Units beside the middle of a door where whoever comes out may stand: two or three of them, one behind the other. */
const DOOR = { left: 4, right: 14 } as const;

/** Whether there is a door of a house at this place in the world. */
export function atDoor({ frame: { current }, goal }: Pick<Moment, 'frame' | 'goal'>, worldX: number): boolean {
  for (let i = 0; i < current[Head.FrontsLen]!; i++) {
    const door = current[current[Head.FrontsAt]! + i * FRONTSLOT_STRIDE + FrontSlot.Door]! / 1000;
    if (worldX > door - DOOR.left && worldX < door + DOOR.right) return !isBeyond(door, goal);
  }
  return false;
}

/** In the valley nobody has ever lived in houses of stone: there are none behind its gate. */
const isBeyond = (worldX: number, goal: number | null): boolean =>
  goal !== null && worldX > gateBefore(goal) && worldX < goal;

const HUSHED = FOE_KIND.indexOf('hushed');
const GROUND = PLACE.indexOf('ground');
/** Units from their door at which it is opened for those who go back to bed. */
const HOME = 80;

/** Whether somebody comes out of this door or is about to go in. */
function isUsed({ current }: FrameView, door: number): boolean {
  for (let i = 0; i < current[Head.FoesLen]!; i++) {
    const row = current[Head.FoesAt]! + i * FOESLOT_STRIDE;
    if (current[row + FoeSlot.Kind] !== HUSHED || current[row + FoeSlot.Place] !== GROUND) continue;
    if (Math.abs(current[row + FoeSlot.X]! / 1000 - door) < HOME) return true;
  }
  return false;
}

/** How loud it is in this picture. */
interface Heard {
  /** Permille, less than nothing where nobody listens. */
  readonly stir: number;
  /** They have all gone, and what is left stands open. */
  readonly empty: boolean;
  readonly bang: boolean;
  /** Somebody needs the door. */
  readonly used: boolean;
}

class House {
  readonly root = new Container();
  readonly #body = new Sprite();
  readonly #clips: readonly Clip[];
  readonly #slit: Sprite | null;
  readonly #pigeons: readonly Pigeon[];
  readonly #id: number;
  /** Position in `STAGES`, `null` before the first picture. */
  #stage: number | null = null;
  /** Milliseconds somebody is already on the way to the shutters. */
  #rises = 0;
  #rattles = 0;
  /** The shutters move in this very picture. */
  #opens = false;
  /** Milliseconds until the next dust falls. */
  #due = 0;

  constructor(
    { textures }: Scene,
    coats: Coats,
    readonly look: HouseArt,
    readonly coat: number,
    /** World position. */
    readonly x: number,
    id: number,
  ) {
    this.#id = id;
    const painted = coats.of(look.art, coat);
    this.#clips = STAGES.map((tag) => ({ ...clipOf(textures, look.art, tag), frames: painted.get(tag)! }));
    this.#body.position.set(-WIDTH / 2, -HEIGHT);
    this.root.addChild(this.#body);
    const { lamp, perches } = look;
    this.#slit = hash(id, 1) < LAMPS ? new Sprite({ texture: Texture.WHITE, tint: LAMP }) : null;
    if (this.#slit) {
      this.#slit.setSize(1, lamp.height);
      this.#slit.position.set(lamp.x - WIDTH / 2, lamp.y - HEIGHT);
      this.root.addChild(this.#slit);
    }
    const clips = { sits: clipOf(textures, fx.pigeon, 'sit'), flies: clipOf(textures, fx.pigeon, 'fly') };
    this.#pigeons = perches
      .filter((_, i) => hash(id, 20 + i) < 0.55)
      .map(([x, y], i) => new Pigeon(this.root, clips, x - WIDTH / 2, y - HEIGHT, 7 * id + i));
  }

  show(heard: Heard, { clock }: Moment, step: number, calm: boolean): void {
    const { stir, bang } = heard;
    const wanted = this.#wanted(heard);
    if (this.#stage === null) {
      this.#stage = wanted;
      for (const pigeon of this.#pigeons) pigeon.begin(stir);
    }
    this.#rises = wanted === this.#stage ? 0 : this.#rises + step;
    this.#opens = this.#rises > GETS_UP[0] + GETS_UP[1] * hash(this.#id, 2);
    if (this.#opens) [this.#stage, this.#rises] = [wanted, 0];
    this.#rattles = this.#opens ? RATTLES_MS : approach(this.#rattles, 0, step);
    this.#body.texture = frameAt(this.#clips[this.#stage]!, clock + this.#id * 90);
    const shaken = this.#rattles > 0 && !calm && Math.floor(this.#rattles / 45) % 2 === 1;
    this.#body.x = -WIDTH / 2 + (shaken ? 1 : 0);
    for (const pigeon of this.#pigeons) pigeon.update(stir, bang, step, clock);
  }

  /** Where its lamp shines, from the foot of the house. `null` while none burns. */
  lit(stir: number): { x: number; y: number } | null {
    if (!this.#slit) return null;
    this.#slit.visible = this.#stage === 0 && stir < LAMP_OUT;
    const { x, y, height } = this.look.lamp;
    return this.#slit.visible ? { x: x - WIDTH / 2, y: y + height / 2 - HEIGHT } : null;
  }

  /** Lets dust fall from the ledges: from several at a bang, and here and there as long as it is loud. */
  trickle({ stir, bang }: Heard, step: number, drop: (x: number, y: number) => void): void {
    this.#due -= step * clamp((stir - TRICKLES) / (1000 - TRICKLES), 0, 1);
    let places = bang || this.#opens ? 4 : 0;
    if (this.#due < 0) {
      this.#due = TRICKLE_MS * between(0.5, 1.5);
      places++;
    }
    for (; places > 0; places--) {
      const { ledges } = this.look;
      const [from, to, y] = ledges[Math.floor(Math.random() * ledges.length)]!;
      drop(between(from, to) - WIDTH / 2, y - HEIGHT);
    }
  }

  destroy(): void {
    this.root.destroy({ children: true });
  }

  #wanted({ stir, empty, used }: Heard): number {
    const before = this.#stage ?? 0;
    if (stir < 0) return empty ? AJAR : before;
    const heard = stir + NERVE * (2 * hash(this.#id, 3) - 1);
    const opened = (noise: number) => OPENS.filter((from) => noise >= from).length;
    return Math.max(used ? AJAR : 0, clamp(before, opened(heard), opened(heard + CALMS)));
  }
}

interface Front {
  /** `null` for an arch. */
  readonly house: House | null;
  readonly arch: Arch | null;
  seen: number;
}

export class Street {
  readonly #scene: Scene;
  readonly #houses = new Container();
  readonly #dust: Particles;
  readonly #cloud: ParticleKind;
  readonly #glow: Glow;
  readonly #fronts: Views<Front>;
  readonly #coats: Coats;
  /** How loud it was in the picture before. */
  #stir = NaN;
  #startled = false;

  constructor(scene: Scene) {
    this.#scene = scene;
    // Behind everything that stands on the road.
    scene.layers.behind.addChildAt(this.#houses, 0);
    this.#glow = new Glow(scene, this.#houses);
    this.#dust = new Particles(scene, this.#houses, 180);
    const puffs = scene.textures.tag(fx.puff, 'dust');
    this.#cloud = { ...GRAIN, frames: puffs, life: 900, gravity: 0, drag: 2, floor: Infinity };
    this.#coats = new Coats(scene.textures);
    this.#fronts = new Views(
      { at: 'FrontsAt', count: 'FrontsLen', stride: FRONTSLOT_STRIDE },
      (buffer, row, id) => this.#make(buffer[row + FrontSlot.Look]!, buffer[row + FrontSlot.X]! / 1000, id),
      ({ house, arch }) => (house ?? arch)!.destroy(),
    );
  }

  update(moment: Moment, step: number): void {
    const { current } = moment.frame;
    const { left, right, calm, hours } = this.#scene;
    const stir = current[Head.Stir]!;
    const bang = this.#startled || stir - this.#stir >= BANG;
    this.#stir = stir;
    this.#startled = false;
    this.#houses.tint = tints.wayside;
    this.#dust.update(step, moment.beastX);
    this.#fronts.update(moment.frame, ({ house, arch }, row) => {
      const worldX = current[row + FrontSlot.X]!;
      if (isBeyond(worldX / 1000, moment.goal)) return;
      arch?.show(worldX / 1000, moment);
      if (!house) return;
      const x = worldX / 1000 - moment.beastX;
      const empty = stir < 0 && worldX > current[Head.LegStart]! && worldX < current[Head.LegEnd]!;
      const used = isUsed(moment.frame, current[row + FrontSlot.Door]! / 1000);
      const heard = { stir, empty, bang, used };
      house.root.visible = x > left - WIDTH && x < right + WIDTH;
      house.root.position.set(this.#scene.groundX(worldX / 1000), FOOT);
      house.show(heard, moment, step, calm);
      if (!house.root.visible) return;
      const lamp = house.lit(stir);
      // At night it falls through the shutters and on the wall.
      if (lamp)
        this.#glow.shine(house.root.x + lamp.x, FOOT + lamp.y, 17 + 13 * hours.night, LAMP, 0.55 + 0.3 * hours.night);
      house.trickle(heard, step, (at, y) => this.#drop(x + at, FOOT + y));
    });
    this.#glow.settle();
  }

  /** Something sounds that nobody can sleep through, whatever the simulation makes of it. */
  startle(): void {
    this.#startled = true;
  }

  destroy(): void {
    for (const { house, arch } of this.#fronts.all()) (house ?? arch)!.destroy();
    this.#glow.destroy();
    this.#houses.destroy({ children: true });
    this.#coats.destroy();
  }

  /** A thin stream of it, and the little cloud that it leaves at the ledge. */
  #drop(x: number, y: number): void {
    this.#dust.emit(this.#cloud, x, y, between(-4, 4), between(2, 8));
    for (let i = 0; i < GRAINS; i++) {
      const grain = this.#dust.emit(GRAIN, x + between(-1.5, 1.5), y, between(-3, 3), 9 * i);
      if (!grain) return;
      grain.sprite.tint = SAND[i % SAND.length]!;
      grain.sprite.scale.set(1, 1 + (i % 2));
    }
  }

  #make(look: number, x: number, id: number): Front {
    const picture = HOUSES[look];
    const house = picture ? new House(this.#scene, this.#coats, picture, this.#coatFor(picture, x, id), x, id) : null;
    // Lamps and dust lie before all of them.
    if (house) this.#houses.addChildAt(house.root, 0);
    const arch = house ? null : new Arch(this.#scene, { near: art.archNear, far: art.archFar, span: art.archSpan });
    if (house) house.root.visible = false;
    return { house, arch, seen: 0 };
  }

  /** The one that the next house of this look does not wear, so that nobody sees the same house twice. */
  #coatFor(look: HouseArt, x: number, id: number): number {
    const away = COATS.map(() => Infinity);
    for (const { house } of this.#fronts.all()) {
      if (house?.look === look) away[house.coat] = Math.min(away[house.coat]!, Math.abs(house.x - x));
    }
    const first = Math.floor(hash(id, 4) * COATS.length);
    const coats = away.map((_, i) => (first + i) % COATS.length);
    return coats.reduce((best, coat) => (away[coat]! > away[best]! ? coat : best));
  }
}
