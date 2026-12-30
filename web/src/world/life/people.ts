import { Container, Sprite, Texture } from 'pixi.js';
import { fx, peopleExtras, type PERSON_TAGS, type SpriteSpec, type WOE_TAGS } from '../../assets/manifest';
import { Head, RESIDENTSLOT_STRIDE, ResidentSlot } from '../../generated/layout';
import { DOING, GOOD, PLACE, THOUGHT, type Doing, type Place, type Thought } from '../../generated/types';
import { approach, clamp, lerp, mixColor } from '../math';
import type { Moment, Scene } from '../scene';
import { outfitOf, zealotOf } from '../war/woe';
import { clipOf, frameAt, type Clip } from './clips';
import { findRow, scatter } from './rows';
import { scarved } from './scarves';
import type { Ropes } from './ropes';
import type { Town } from './town';

type Tag = keyof typeof PERSON_TAGS | keyof typeof WOE_TAGS;

const TAG: Record<Doing, Tag> = {
  idle: 'idle',
  walk: 'walk',
  run: 'walk',
  climb: 'climb',
  gather: 'work',
  work: 'work',
  build: 'work',
  sleep: 'idle',
  eat: 'sit',
  sit: 'sit',
  hold_on: 'hold',
  fall: 'fall',
  wave: 'cheer',
  cheer: 'cheer',
  kneel: 'mourn',
  fight: 'fight',
  limp: 'limp',
  down: 'down',
  mourn: 'mourn',
  tend: 'mourn',
  bear: 'bear',
  cough: 'hold',
  watch: 'sit',
  hold: 'hold',
  listen: 'idle',
  swim: 'cheer',
};
/** Where the head is in each frame, from where it is at first: the caps of whoever is in bloom sit on it. */
const HEADS: Partial<Record<Tag, readonly (readonly [x: number, y: number])[]>> = {
  idle: [
    [0, 0],
    [0, 1],
  ],
  walk: [
    [0, 0],
    [0, -1],
    [0, 0],
    [0, -1],
  ],
  work: [
    [-1, 0],
    [-1, 0],
    [0, 1],
    [-1, 0],
  ],
  sit: [[-1, 3]],
  hold: [[-2, 2]],
  cheer: [
    [0, 1],
    [0, -1],
  ],
};
/** Height of the caps above the feet, how much a bubble has to make room for them, and one of their frames. */
const CAPS = { up: 8, room: 4, ms: 640 } as const;
/** Whoever does this has the time to look for some shade. */
const LOUNGES: readonly Doing[] = ['idle', 'sit', 'wave'];
/** Their frames follow the way covered. */
const STEPS: readonly Tag[] = ['walk', 'climb', 'limp', 'bear'];

/** Units walked while one frame of the walk is shown, so that feet do not slide. */
const STRIDE = 3.4;
const FADE_MS = 220;
/** Whoever cheers jumps once in this time. */
const HOP_MS = 524;
/** Free hands put on red hoods one by one as the Red Way spreads. Counts like a job, far above the real ones. */
const ZEALOT = 90;
/** Added to the number of an outfit that comes with a cloth over the head. */
const SCARVED = 100_000;
/** Heat, 0..1, at which the first and the last of them bind a cloth around their head, and below which all take it off again. */
const SCARVES = { from: 0.15, to: 0.45, off: 0.06 } as const;
/** Pixels somebody is lifted who is carried, how long that takes, and the length of the poles. */
const LIFTED = 5;
const LIFTED_MS = 260;
const LITTER = 28;
const HEAD = 16;
/** Bubbles come and go, so that a hungry town is not a wall of bubbles. */
const BUBBLE_CYCLE_MS = 7000;
const BUBBLE_SHOWN_MS = 3200;
const ASLEEP = THOUGHT.indexOf('tired');
const ILL = THOUGHT.indexOf('ill');
/** Whoever is in bloom looks like somebody who is very happy. */
const face = (thought: Thought) => (thought === 'bloom' ? 'happy' : thought);
/** The grey fever: at first and at its height. */
const PALLOR = [0xc3cdb4, 0x93a29a] as const;
/** Pixels somebody sits above the floor on a stool. */
const STOOL = 4;
/** In a boat: how far above the waterline the feet are, and units it moves while one stroke of the paddle is shown. */
const ABOARD = { up: 2, stroke: 9 } as const;
/** Rows of somebody who swims that are below the surface. */
const UNDER = 8;
/** Milliseconds between two shivers of somebody who lies there with a fever. */
const SHIVER_MS = 90;
const ROOF = 34;
/**
 * Once the beast has frozen, whoever is left goes on without it, one behind the other: units
 * ahead of its centre where the first one is when they set out, and how fast. The last one stops
 * and looks back, from when to when.
 */
const TREK = { from: 318, speed: 15, apart: 15, longest: 200, looks: [6400, 9400] } as const;
/** Pixels per millisecond somebody climbs up to a post above the floor. */
const PERCHES = 0.045;

/** A resident as it is drawn right now. */
export interface Person {
  readonly id: number;
  readonly root: Container;
  readonly body: Sprite;
  /** Units from the beast's centre, ground line. */
  readonly x: number;
  readonly y: number;
  readonly place: Place;
  readonly doing: Doing;
  readonly direction: number;
  readonly shown: boolean;
}

class View implements Person {
  readonly root = new Container({ sortableChildren: true });
  readonly body = new Sprite();
  readonly load = new Sprite();
  readonly bubble = new Sprite();
  /** Under whoever sits by a bed. */
  stool: Sprite | null = null;
  /** How bad their fever is, 0..1, -1 for the healthy. */
  fever = -1;
  /** What sits on whoever is in bloom, and how much of it is left, 0..1. */
  caps: Sprite | null = null;
  bloom = 0;
  /** What they row in. */
  boat: Sprite | null = null;
  /** What they are carried on. */
  readonly litter = new Sprite({ texture: Texture.WHITE, tint: 0x64473f, visible: false });
  clips!: Record<Tag, Clip>;
  /** Outfit and look the clips belong to. */
  dress = -1;
  /** 0 none, 1 + `Job`. */
  job = 0;
  /** Has a cloth over the head. */
  scarf = false;
  swims = false;
  /** Is on the way into the shade of a house. */
  sidles = 0;
  /** How far others have lifted them up, 0..1. */
  borne = 0;
  x = 0;
  y = 0;
  /** Without the offsets that keep people apart, to measure the way walked. */
  walked = NaN;
  stride: number;
  /** Steps aside and towards the viewer, so that a crowd does not stand on one line. */
  aside = 0;
  lane = NaN;
  /** Pixels above the floor, on a post that has one of its own, and where that is. */
  raised = 0;
  perch = 0;
  place: Place = 'back';
  doing: Doing = 'idle';
  direction = 1;
  presence = 0;
  strokes = 0;
  /** Keeps a thought to itself because a neighbor already shows a bubble. */
  hushed = false;
  seen = 0;

  constructor(readonly id: number) {
    this.stride = scatter(id) * 4;
    this.body.anchor.set(0.5, 1);
    this.load.anchor.set(0.5, 1);
    this.litter.setSize(LITTER, 1);
    this.root.addChild(this.body, this.litter, this.load);
    this.root.zIndex = scatter(id, 1);
  }

  get shown(): boolean {
    return this.presence > 0.5;
  }
}

interface Spot {
  x: number;
  y: number;
}

export class People {
  /** Called at every stroke of somebody's tool. */
  onStroke: (person: Person) => void = () => {};
  /** Somebody who cheers jumps. */
  onHop: (person: Person) => void = () => {};
  /** Pixels somebody with a job (0 none, 1 + `Job`) stands above the floor at `x`, e.g. in an archers' nest. */
  perch: (job: number, x: number) => number = () => 0;
  /** Where whoever stands idle on the back at `x` finds a little shade, `null` if there is no need for it. */
  nook: (x: number, spread: number) => number | null = () => null;
  /** Pixels a heavy blow has thrown up whoever stands on the ground at `x`. */
  hop: (x: number) => number = () => 0;

  readonly #scene: Scene;
  readonly #town: Town;
  readonly #ropes: Ropes;
  readonly #views = new Map<number, View>();
  readonly #onBack = new Container({ sortableChildren: true });
  readonly #onRope = new Container({ sortableChildren: true });
  readonly #onGround = new Container({ sortableChildren: true });
  readonly #inWater = new Container({ sortableChildren: true });
  readonly #boats: readonly Texture[];
  readonly #bubbles = new Container();
  readonly #clips = new Map<number, Record<Tag, Clip>>();
  readonly #loads: readonly Texture[];
  readonly #thoughts: readonly Texture[];
  readonly #blooms: readonly Texture[];
  readonly #from: Spot = { x: 0, y: 0 };
  readonly #to: Spot = { x: 0, y: 0 };
  /** Animation clock of the people. It stands while everybody holds their breath. */
  #clock = 0;
  #pass = 0;

  constructor(scene: Scene, town: Town, ropes: Ropes) {
    this.#scene = scene;
    this.#town = town;
    this.#ropes = ropes;
    scene.layers.town.addChild(this.#onBack);
    scene.layers.aboveTown.addChild(this.#onRope);
    scene.layers.front.addChild(this.#onGround);
    scene.layers.wading.addChild(this.#inWater);
    this.#boats = scene.textures.tag(fx.boat, 'row');
    scene.layers.signs.addChild(this.#bubbles);
    this.#loads = [
      ...GOOD.map((good) => scene.textures.tag(peopleExtras.load, good)[0]!),
      scene.textures.one(fx.blanket),
    ];
    const { thought, thoughtWar, thoughtIll } = peopleExtras;
    const sheets: readonly SpriteSpec[] = [thought, thoughtWar, thoughtIll];
    this.#thoughts = THOUGHT.slice(1).map(
      (tag) =>
        scene.textures.tag(
          sheets.find(({ tags }) => face(tag) in tags!)!,
          face(tag),
        )[0]!,
    );
    this.#blooms = scene.textures.tag(fx.bloom, 'bloom');
  }

  update(moment: Moment, step: number): void {
    const { current } = moment.frame;
    const count = current[Head.ResidentsLen]!;
    this.#pass++;
    // Those on the back are carried along by themselves.
    this.#bubbles.x = this.#scene.back.thrust;
    const { hushed, breath, freezing } = this.#scene;
    if (!hushed) this.#clock += breath.slows(step);
    this.#bubbles.visible = !hushed && breath.value < 0.5 && freezing.age < 0;
    for (let i = 0; i < count; i++) this.#show(moment, step, i);
    if (this.#views.size > count) {
      for (const view of this.#views.values()) if (view.seen !== this.#pass) this.#remove(view);
    }
  }

  get(id: number): Person | undefined {
    return this.#views.get(id);
  }

  /** Somebody who is outside, another one each time. */
  anybody(): Person | null {
    const start = Math.floor(Math.random() * this.#views.size);
    const all = [...this.#views.values()];
    for (let i = 0; i < all.length; i++) {
      const view = all[(start + i) % all.length]!;
      if (view.shown) return view;
    }
    return null;
  }

  /** Whoever is seen closest to `x`, on the back or below. */
  nearest(x: number): Person | null {
    let found: View | null = null;
    for (const view of this.#views.values()) {
      if (view.shown && (!found || Math.abs(x - view.x) < Math.abs(x - found.x))) found = view;
    }
    return found;
  }

  /** The nearest person around a point, at most `reach` units aside. */
  at(x: number, y: number, reach: number): Person | null {
    let found: View | null = null;
    let nearest = reach;
    for (const view of this.#views.values()) {
      const distance = Math.abs(x - view.x);
      if (!view.shown || distance >= nearest || y > view.y + 2 || y < view.y - HEAD) continue;
      nearest = distance;
      found = view;
    }
    return found;
  }

  destroy(): void {
    for (const box of [this.#onBack, this.#onRope, this.#onGround, this.#inWater, this.#bubbles])
      box.destroy({ children: true });
    for (const [key, { idle, down }] of this.#clips) {
      if (key >= SCARVED) for (const { frames } of [idle, down]) frames[0]!.source.destroy();
    }
  }

  #show(moment: Moment, step: number, index: number): void {
    const { current, previous, alpha } = moment.frame;
    const row = current[Head.ResidentsAt]! + index * RESIDENTSLOT_STRIDE;
    const id = current[row + ResidentSlot.Id]!;
    let view = this.#views.get(id);
    if (!view) {
      view = new View(id);
      this.#views.set(id, view);
      this.#bubbles.addChild(view.bubble);
    }
    view.seen = this.#pass;

    const { freezing } = this.#scene;
    if (freezing.trek >= 0) return this.#walkOn(view, moment, step, index);
    const place = PLACE[current[row + ResidentSlot.Place]!]!;
    const doing = DOING[current[row + ResidentSlot.Doing]!]!;
    view.doing = doing;
    view.direction = current[row + ResidentSlot.Dir]! < 0 ? -1 : 1;
    view.fever = current[row + ResidentSlot.Ill]! ? current[row + ResidentSlot.Severity]! / 1000 : -1;
    view.bloom = current[row + ResidentSlot.Bloom]! / 1000;
    this.#dress(view, current[row + ResidentSlot.Job]!, current[row + ResidentSlot.Look]!);

    // They run from the ice, and climb down where there is none yet.
    const inside = place === 'inside' || freezing.taken(view.x + TREK.apart) > 0;
    // Somebody who is already asleep when the game is loaded has not been seen outside yet.
    if (!inside || Number.isNaN(view.walked)) {
      const to = this.#to;
      this.#locate(moment, current, row, to);
      const before = findRow(
        previous,
        previous[Head.ResidentsAt]!,
        previous[Head.ResidentsLen]!,
        RESIDENTSLOT_STRIDE,
        id,
        index,
      );
      if (before >= 0 && PLACE[previous[before + ResidentSlot.Place]!] !== 'inside') {
        const from = this.#from;
        this.#locate(moment, previous, before, from);
        to.x = lerp(from.x, to.x, alpha);
        to.y = lerp(from.y, to.y, alpha);
      }
      this.#move(view, place, to, moment, step);
    }
    if (place !== view.place || !view.root.parent || (doing === 'swim') !== view.swims) this.#enter(view, place);
    view.presence = approach(view.presence, inside ? 0 : 1, step / FADE_MS);
    view.root.visible = view.presence > 0;
    view.root.alpha = view.presence;
    if (view.presence > 0) this.#pose(view, moment, current[row + ResidentSlot.Carry]!);
    const abed = doing === 'sleep' ? ASLEEP : view.fever >= 0 ? ILL : 0;
    this.#think(view, moment, inside ? abed : current[row + ResidentSlot.Thought]!, inside);
  }

  /** On foot, with a lamp in the hand. */
  #walkOn(view: View, moment: Moment, step: number, index: number): void {
    const { trek } = this.#scene.freezing;
    const { current } = moment.frame;
    const row = current[Head.ResidentsAt]! + index * RESIDENTSLOT_STRIDE;
    const count = current[Head.ResidentsLen]!;
    const last = index === count - 1;
    const [stops, goes] = TREK.looks;
    const stood = last ? clamp(trek - stops, 0, goes - stops) : 0;
    const looks = last && trek > stops && trek < goes;
    const hurt =
      DOING[current[row + ResidentSlot.Doing]!] === 'down' || DOING[current[row + ResidentSlot.Doing]!] === 'limp';
    view.doing = looks ? 'idle' : hurt ? 'limp' : 'walk';
    view.direction = looks ? -1 : 1;
    view.bloom = 0;
    this.#dress(view, current[row + ResidentSlot.Job]!, current[row + ResidentSlot.Look]!);
    if (view.place !== 'ground' || view.root.parent !== this.#onGround) {
      view.presence = 0;
      view.lane = NaN;
      view.walked = NaN;
      this.#enter(view, 'ground');
    }
    const to = this.#to;
    const apart = Math.min(TREK.apart, TREK.longest / Math.max(1, count - 1));
    to.x = TREK.from - index * apart + (TREK.speed * (trek - stood)) / 1000;
    to.y = -this.#scene.water.surface(to.x);
    this.#move(view, 'ground', to, moment, step);
    view.presence = approach(view.presence, 1, step / FADE_MS);
    view.root.visible = true;
    view.root.alpha = view.presence;
    this.#pose(view, moment, 0);
    this.#think(view, moment, 0, false);
  }

  /** Where a row of the frame puts somebody, from the beast's centre and ground line. */
  #locate(moment: Moment, buffer: Int32Array, row: number, out: Spot): void {
    const { back } = this.#scene;
    const x = buffer[row + ResidentSlot.X]! / 1000;
    const height = buffer[row + ResidentSlot.H]! / 1000;
    out.x = x;
    switch (PLACE[buffer[row + ResidentSlot.Place]!]) {
      case 'deck':
        out.x = x + this.#town.deckShift;
        out.y = this.#town.floor(x);
        break;
      case 'ladder':
        out.y = lerp(back.surface(x), this.#town.floor(x), height);
        break;
      case 'rope':
        out.x = this.#ropes.at(x, height);
        out.y = back.surface(x) * height;
        break;
      case 'ground':
        out.x = x - moment.beastX;
        out.y = -this.#scene.water.surface(out.x);
        break;
      case 'air':
        out.x = x - moment.beastX;
        // Whoever falls into the water does not fall through it.
        out.y = -Math.max(height, this.#scene.water.surface(out.x));
        break;
      default:
        out.y = back.surface(x);
    }
  }

  #move(view: View, place: Place, to: Spot, moment: Moment, step: number): void {
    const onGround = place === 'ground';
    const climbing = place === 'rope' || place === 'ladder';
    const walked = climbing ? to.y : onGround ? to.x + moment.beastX : to.x;
    // A jump is a change of place, not a step.
    const way = Math.abs(walked - view.walked);
    if (way < 20) view.stride += way / STRIDE;
    // Whoever lies there and moves all the same is carried by two.
    const borne = view.doing === 'down' && !onGround && way > 0 && step > 0;
    if (step > 0) view.borne = approach(view.borne, borne ? 1 : 0, step / LIFTED_MS);
    view.walked = walked;

    const tag = TAG[view.doing];
    const standing = !STEPS.includes(tag) && tag !== 'fall';
    const pace = step * 0.024;
    const nook = place === 'back' && LOUNGES.includes(view.doing) ? this.nook(to.x, scatter(view.id, 2)) : null;
    const aside = nook !== null ? nook - to.x : standing ? (scatter(view.id, 2) - 0.5) * 11 : 0;
    view.sidles = Math.abs(aside - view.aside) > 4 && standing ? Math.sign(aside - view.aside) : 0;
    if (view.sidles) view.stride += pace / STRIDE;
    view.aside = approach(view.aside, aside, pace);
    const lanes = onGround ? 1 + scatter(view.id, 1) * 6 : place === 'back' ? scatter(view.id, 1) * 3 : 0;
    view.lane = Number.isNaN(view.lane) ? lanes : approach(view.lane, lanes, pace);
    view.perch = standing && (place === 'back' || place === 'deck') ? this.perch(view.job, to.x) : 0;
    view.raised = approach(view.raised, view.perch, step * PERCHES);
    view.x = to.x + view.aside;
    view.y = to.y + Math.round(view.lane - view.raised) - (onGround ? Math.round(this.hop(to.x)) : 0);
  }

  #enter(view: View, place: Place): void {
    if (place === 'rope' && view.place !== 'rope') this.#scene.sound('town/rope', view.x);
    view.place = place;
    view.swims = view.doing === 'swim';
    const road = view.swims ? this.#inWater : this.#onGround;
    const box = place === 'ground' || place === 'air' ? road : place === 'rope' ? this.#onRope : this.#onBack;
    if (view.root.parent !== box) box.addChild(view.root);
  }

  #pose(view: View, moment: Moment, carry: number): void {
    const { root, body, load, doing } = view;
    const direct = view.place === 'ground' || view.place === 'air';
    root.position.set(direct ? this.#scene.groundX(view.x + moment.beastX) : Math.round(view.x), Math.round(view.y));
    root.scale.x = view.sidles || view.direction;
    root.tint = direct ? this.#scene.shade.tint(view.x) : 0xffffff;

    const tag = view.sidles ? 'walk' : view.raised === view.perch ? TAG[doing] : 'climb';
    const clip = view.clips[tag];
    const time = this.#clock + view.id * 433;
    let lift = 0;
    if (STEPS.includes(tag)) {
      const frame = Math.floor(view.stride + view.raised / STRIDE) % clip.frames.length;
      body.texture = clip.frames[frame]!;
      lift = frame % 2;
    } else {
      body.texture = frameAt(clip, time);
      if (tag === 'work') {
        const strokes = Math.floor(time / clip.length);
        if (strokes !== view.strokes && view.strokes) this.onStroke(view);
        view.strokes = strokes;
      } else if (tag === 'cheer') {
        const hops = time / HOP_MS;
        lift = Math.max(0, Math.round(Math.sin(hops * 2 * Math.PI) * 3));
        if (Math.floor(hops) !== view.strokes) this.onHop(view);
        view.strokes = Math.floor(hops);
      } else if (tag === 'hold' && moment.dt > 0 && !this.#scene.calm && !this.#scene.hushed) {
        lift = Math.random() < this.#scene.breath.slows(0.2) ? 1 : 0;
      }
    }

    const lying = doing === 'sleep';
    const { fever } = view;
    body.tint = fever < 0 ? 0xffffff : mixColor(PALLOR[0], PALLOR[1], fever);
    const shivers = doing === 'down' && fever >= 0 && !this.#scene.calm ? Math.floor(time / SHIVER_MS) % 2 : 0;
    this.#seat(view, doing === 'watch');
    this.#crown(view, tag, clip.frames.indexOf(body.texture), time);
    body.rotation = lying ? -Math.PI / 2 : 0;
    body.position.set(
      lying ? 8 : shivers,
      lying ? -5 : -lift - Math.round(LIFTED * view.borne) - (view.stool ? STOOL : 0),
    );
    this.#float(view, time);
    view.litter.visible = view.borne > 0;
    if (view.borne > 0) view.litter.position.set(-LITTER / 2, -Math.round(LIFTED * view.borne));

    load.visible = carry > 0;
    if (carry > 0) {
      load.texture = this.#loads[carry - 1]!;
      // On the way up it hangs over the back, which is turned to us. Else it peeks out behind the shoulder.
      const climbing = tag === 'climb';
      load.zIndex = climbing ? 1 : -1;
      load.position.set(climbing ? 0 : -5, climbing ? -1 : -5 - lift);
    }
  }

  /** Nobody walks on water: they row, and whoever has fallen in shows no more than head and arms. */
  #float(view: View, time: number): void {
    const { root, body, boat, place, swims } = view;
    const rows = place === 'ground' && !swims && this.#scene.water.wet(view.x);
    if (swims) root.y += UNDER + (this.#scene.calm ? 0 : Math.round(Math.sin(time * 0.006)));
    if (!rows) {
      boat?.destroy();
      view.boat = null;
      return;
    }
    if (!boat) {
      view.boat = root.addChild(new Sprite({ label: 'boat', zIndex: 3 }));
      view.boat.anchor.set(13 / 26, 11 / 14);
    }
    view.boat!.texture = this.#boats[Math.floor((view.stride * STRIDE) / ABOARD.stroke) % this.#boats.length]!;
    body.y -= ABOARD.up;
  }

  /** Three small caps on head and shoulders. They fall off once the wood is behind us. */
  #crown(view: View, tag: Tag, frame: number, time: number): void {
    if (view.bloom === 0) {
      view.caps?.destroy();
      view.caps = null;
      return;
    }
    if (!view.caps) {
      view.caps = view.root.addChild(new Sprite({ label: 'bloom', zIndex: 2 }));
      view.caps.anchor.set(6 / 12, 9 / 10);
    }
    const heads = HEADS[tag];
    const [x, y] = heads?.[Math.max(0, frame) % heads.length] ?? [0, 0];
    view.caps.texture = this.#blooms[this.#scene.calm ? 0 : Math.floor(time / CAPS.ms) % this.#blooms.length]!;
    view.caps.position.set(view.body.x + x, view.body.y - CAPS.up + y);
    view.caps.alpha = Math.min(1, 0.35 + view.bloom);
  }

  #seat(view: View, sits: boolean): void {
    if (sits === (view.stool !== null)) return;
    view.stool?.destroy();
    view.stool = null;
    if (!sits) return;
    view.stool = view.root.addChildAt(new Sprite(this.#scene.textures.one(fx.stool)), 0);
    view.stool.anchor.set(0.5, 1);
    view.stool.zIndex = -2;
  }

  /** Bubbles over heads, and over the roofs of those who are asleep or lie there ill. */
  #think(view: View, moment: Moment, thought: number, inside: boolean): void {
    const { bubble } = view;
    const cycle = (moment.clock + view.id * 2711) % (inside ? 2 * BUBBLE_CYCLE_MS : BUBBLE_CYCLE_MS);
    const thinks = thought > 0 && (inside ? view.presence === 0 : view.shown) && cycle < BUBBLE_SHOWN_MS;
    // On the back the root stands on whole pixels, and the bubble with it.
    const { x, y } = inside ? view : view.root;
    if (!thinks) view.hushed = false;
    else if (!bubble.visible) view.hushed ||= this.#isBubbleNear(x, y);
    bubble.visible = thinks && !view.hushed;
    if (!bubble.visible) return;
    const texture = this.#thoughts[thought - 1]!;
    bubble.texture = texture;
    bubble.anchor.copyFrom(texture.defaultAnchor!);
    const pop = Math.min(1, cycle / 160);
    bubble.position.set(
      x + 3,
      y - (inside ? ROOF : HEAD - 1) - (view.bloom > 0 ? CAPS.room : 0) + Math.round((1 - pop) * 4),
    );
    bubble.alpha = pop;
  }

  /** Whether somebody close by already shows a bubble. Two on top of each other cannot be read. */
  #isBubbleNear(x: number, y: number): boolean {
    for (const { bubble } of this.#views.values()) {
      if (bubble.visible && Math.abs(bubble.x - x) < 18 && Math.abs(bubble.y + HEAD - y) < 24) return true;
    }
    return false;
  }

  #dress(view: View, job: number, look: number): void {
    if (job === 0 && scatter(view.id, 12) < this.#scene.tide.crimson) job = ZEALOT;
    const { heat } = this.#scene.shade;
    const { from, to, off } = SCARVES;
    view.scarf = job !== ZEALOT && heat > (view.scarf ? off : lerp(from, to, scatter(view.id, 14)));
    const dress = (view.scarf ? SCARVED : 0) + job * 16 + look;
    if (dress === view.dress) return;
    view.job = job;
    view.dress = dress;
    view.clips = this.#outfit(dress, job, look);
  }

  /** All animations of an outfit. `job`: 0 none, 1 + `Job`. */
  #outfit(key: number, job: number, look: number): Record<Tag, Clip> {
    const { textures } = this.#scene;
    let clips = this.#clips.get(key);
    if (!clips) {
      const { daily, woe } = job === ZEALOT ? zealotOf(look) : outfitOf(job, look);
      const plain = (spec: SpriteSpec) =>
        Object.fromEntries(Object.keys(spec.tags!).map((tag) => [tag, clipOf(textures, spec, tag)] as const));
      const cut = key >= SCARVED ? (spec: SpriteSpec) => scarved(textures, spec, look) : plain;
      clips = { ...cut(daily), ...cut(woe) } as Record<Tag, Clip>;
      this.#clips.set(key, clips);
    }
    return clips;
  }

  #remove(view: View): void {
    this.#views.delete(view.id);
    view.root.destroy({ children: true });
    view.bubble.destroy();
  }
}
