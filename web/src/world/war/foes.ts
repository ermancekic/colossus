import { Container, Sprite, Texture } from 'pixi.js';
import { foes as art, type SpriteSpec } from '../../assets/manifest';
import { FOESLOT_STRIDE, FoeSlot, Head } from '../../generated/layout';
import { FOE_ACT, FOE_KIND, type FoeAct, type FoeKind, type Place } from '../../generated/types';
import { clipOf, frameAt, type Clip } from '../life/clips';
import type { Effects } from '../life/effects';
import type { Noises } from '../life/noises';
import { scatter } from '../life/rows';
import { atDoor } from '../life/street';
import type { Town } from '../life/town';
import type { SoundName } from '../../sound';
import { approach, lerp, mixColor, smoothstep } from '../math';
import type { Blood } from '../red/blood';
import type { Moment, Scene, TextureStore } from '../scene';
import type { Bursts } from './bursts';
import { Eyes } from './eyes';
import { Candles, candlestick, heldAt } from './candles';
import { Edges, moonlit, threatening } from './edges';
import { FIGURES, figureOf, FOE_LOOKS, MOUND, specOf, tagOf, type FigureLook, type Play } from './foe-looks';
import { Glow } from './glow';
import { Heaps } from './heaps';
import type { Hooks } from './hooks';
import { Places, type Spot } from './place';
import type { Shock } from './shock';
import { Torches } from './torches';
import { put, Turned } from './turned';
import { Views } from './views';
import type { Wyrm } from './wyrm';

const HOUND = FOE_KIND.indexOf('hound');
const TICK_MS = 100;
/** Flinches this long when something hits it, and by so many pixels. The big ones reel from a heavy blow. */
const FLINCH = { ms: 160, pixels: 3 } as const;
/** Lives a blow must take to make them reel. */
const HEAVY_BLOW = 3;
/** Those with so many lives show how many are left, for a while after every hit. */
const TOUGH = 8;
const BAR_MS = 6000;
/** At least so wide, for the large ones half as wide as they are. */
const BAR_WIDTH = 24;
/** A bright rim, or the bar would be lost before the dark fur of the beast. */
const RIM = 0xe6cf93;
const INK = 0x231a2b;
const LIFE = 0xe2503f;
/** Turns per second of somebody who flies through the air. */
const TUMBLE = 7.5;
/** Milliseconds between two drops that somebody flung away loses. */
const BLEEDS_MS = 70;
/** Nearer than this to the beast's centre a blade can reach its legs. */
const AT_LEGS = 190;
/** Whoever stands in the dark of a door: height of the sill, and what is to be seen of them there. */
const SILL = -16;
const DARK = 0x3a3040;
/** Milliseconds until they have come out of the dark, and until they are down on the road. */
const STEPS_OUT = [350, 1150] as const;
const DOWN_MS = 500;
const LAMPLIGHT = 0xffb648;
/** What the light of the moon is like when it is not red. */
const PALE_MOON = 0xcfe6ff;
/** Pictures of whoever walks on stilts that look to the left as they are drawn. */
export const LEFTWARDS: ReadonlySet<string> = new Set(['reach', 'haul', 'topple', 'dead']);
/** Where somebody stands who has stepped forward, how far behind everybody smaller he is drawn, and pixels per second of that step. */
const FORWARD = { lane: 5, order: 1, speed: 6 } as const;
/** Bits that come off a wounded watchman with every stroke of his bell, when there is next to nothing left of him. */
const CRUMBLES = 26;
/** Whoever listens stands still for so many milliseconds and leans forward in the last of them. */
const LEANS = { every: 5200, lasts: 1100 } as const;
/** A mound stirs so often, and all the time while the beast stands right beside it. */
const STIRS_MS = 5600;
const BESIDE = 150;
/** Milliseconds between two handfuls of dust from whoever the sun shines on, and from whoever falls to pieces. */
const WITHERS_MS = [170, 45] as const;
/** Units from the beast at which the night gives them up, first a shape and then all of them. */
const LOOMS = [210, 330] as const;
/** Milliseconds for which the first light burns on them. */
const BURNS_MS = 500;
const WHITE_HOT = 0xfff6d8;
const GLEAM = 0xffe9a0;
/** Milliseconds for which the last watchman lifts his lamp to those he lets pass. */
const GREETS_MS = 2600;
/** What can be heard when one of them begins with something. How they come and how they die is told in life/ear.ts. */
const VOICES: Partial<Record<FoeKind, Partial<Record<FoeAct, SoundName>>>> = {
  hound: { fight: 'war/snarl', leap: 'war/snarl', bite: 'war/snarl' },
  reaver: { climb: 'war/hook' },
  butcher: { climb: 'war/hook', fight: 'war/butcher' },
  crow: { dive: 'war/crow' },
  troll: { lift: 'war/troll', eat: 'beast/munch', hurt: 'war/troll' },
  hushed: { wake: 'ruins/stir', climb: 'ruins/moan', fight: 'ruins/moan' },
  ringer: { wake: 'ruins/stir' },
  dry: { rise: 'desert/rise', climb: 'desert/rasp', fight: 'desert/rasp' },
  host: { hum: 'wood/hum', climb: 'wood/hum', embrace: 'wood/hum' },
  heron: { reach: 'sea/heron' },
  old_heron: { reach: 'sea/heron' },
};
/** What flies off under a blow: how far around, how much and how hard. */
const SPLINTERS: Record<'wood' | 'rock', readonly [width: number, count: number, power: number]> = {
  wood: [30, 12, 120],
  rock: [24, 9, 90],
};

type Clips = ReadonlyMap<string, Clip>;

export interface Foe {
  readonly id: number;
  readonly kind: FoeKind;
  readonly act: FoeAct;
  readonly place: Place;
  /** From the beast's centre and the walking line. */
  readonly x: number;
  readonly y: number;
  readonly direction: number;
}

class View implements Foe {
  readonly root = new Container();
  readonly body = new Sprite();
  /** Marks those who do harm right now: at the houses or at the legs of the beast. */
  readonly edge: Sprite | null;
  /** Light of the moon on head and shoulders. */
  readonly rim = new Sprite({ visible: false });
  /** What it carries away. */
  readonly sack: Sprite | null;
  /** The candle in its hand, unless it is drawn there. */
  readonly stick: Sprite | null;
  x = 0;
  y = 0;
  act: FoeAct = 'idle';
  tag = '';
  play: Play = 'loop';
  place: Place = 'ground';
  direction = 1;
  /** Milliseconds into the act at which the decisive moment came, `Infinity` before it. */
  released = Infinity;
  /** Of the act, in this picture. At first nothing can have just happened. */
  age = Infinity;
  /** How far it stands in the dark of a door, 0..1. */
  inside = 0;
  /** Means harm. */
  hostile = true;
  /** Has been woken, and stands before the legs of the beast from then on. */
  woken = false;
  /** Walks in its sleep, or is about to. */
  dreams = false;
  /** Milliseconds it still greets us. */
  greets = 0;
  /** Which picture of its walk is shown. */
  step = 0;
  /** Way covered so far, along the ground, the back or a rope. */
  way: number;
  walked = NaN;
  health = NaN;
  /** The most it was ever seen with. */
  whole = 0;
  /** Milliseconds it still flinches, of how many, and how far. */
  flinch = 0;
  recoil: { readonly ms: number; readonly pixels: number } = FLINCH;
  /** How much of its life is left, and how long that is still shown. */
  readonly bar = new Container({ visible: false });
  readonly life = new Sprite({ texture: Texture.WHITE, tint: LIFE });
  barred = 0;
  /** Milliseconds until the next puff or drop it leaves behind. */
  leaves = 0;
  seen = 0;
  /** Steps towards the viewer, so that a crowd does not run on one line. */
  lane: number;
  readonly barWidth: number;

  constructor(
    readonly id: number,
    readonly kind: FoeKind,
    readonly look: FigureLook,
    /** Which of its pictures it has. Those of the Dry who have drunk get another one. */
    public picture: number,
    public clips: Clips,
    { sack, stick }: { sack: Texture; stick: Texture },
  ) {
    this.way = scatter(id) * 40;
    this.lane = look.far ? -2 : 2 + Math.round(scatter(id, 1) * 6);
    this.root.zIndex = this.lane;
    this.edge = look.edge ? this.root.addChild(new Sprite()) : null;
    this.barWidth = Math.max(BAR_WIDTH, look.art[0].w >> 1);
    this.sack = look.sack ? new Sprite({ texture: sack, visible: false }) : null;
    if (this.sack) {
      this.sack.anchor.set(0.5, 1);
      this.sack.position.set(-6, -4);
      this.root.addChild(this.sack);
    }
    const rim = new Sprite({ texture: Texture.WHITE, tint: RIM });
    rim.setSize(this.barWidth + 2, 5);
    const lost = new Sprite({ texture: Texture.WHITE, tint: INK, position: { x: 1, y: 1 } });
    lost.setSize(this.barWidth, 3);
    this.life.position.set(1, 1);
    this.bar.addChild(rim, lost, this.life);
    this.root.addChild(this.body);
    this.stick = look.candle?.[picture]!.drawn === false ? this.root.addChild(new Sprite(stick)) : null;
    this.root.addChild(this.rim, this.bar);
  }
}

/** The attackers: on the ground, on their ropes, among the houses and in the air. */
export class Foes {
  readonly #scene: Scene;
  readonly #effects: Effects;
  readonly #bursts: Bursts;
  readonly #blood: Blood;
  readonly #hooks: Hooks;
  readonly #shock: Shock;
  readonly #wyrm: Wyrm;
  readonly #noises: Noises;
  readonly #lamps: Glow;
  readonly #places: Places;
  readonly #boxes: Readonly<Record<'behind' | 'front' | 'wading' | 'rope' | 'back' | 'air', Container>>;
  readonly #clips = new Map<string, Clips>();
  readonly #tumbling = new Map<Texture, Turned>();
  readonly #edges: Edges;
  /** Only made once a moon shines on somebody. */
  #moonlight: Edges | null = null;
  readonly #torches: Torches;
  readonly #candles: Candles;
  readonly #eyes: Eyes;
  readonly #heaps: Heaps;
  readonly #stick: Texture;
  readonly #spot: Spot = { x: 0, y: 0 };
  readonly #views: Views<View>;

  constructor(
    scene: Scene,
    town: Town,
    parts: {
      effects: Effects;
      bursts: Bursts;
      blood: Blood;
      hooks: Hooks;
      shock: Shock;
      wyrm: Wyrm;
      noises: Noises;
    },
  ) {
    this.#scene = scene;
    this.#effects = parts.effects;
    this.#bursts = parts.bursts;
    this.#blood = parts.blood;
    this.#hooks = parts.hooks;
    this.#shock = parts.shock;
    this.#wyrm = parts.wyrm;
    this.#noises = parts.noises;
    this.#places = new Places(scene, town);
    const edged = FIGURES.filter((look) => look.edge);
    this.#edges = new Edges(
      scene.textures,
      edged.flatMap((look) => look.art),
      threatening,
    );
    this.#torches = new Torches(scene);
    this.#candles = new Candles(scene);
    this.#eyes = new Eyes(scene);
    this.#heaps = new Heaps(scene, town, parts.effects);
    this.#stick = candlestick(scene.textures);
    const box = () => new Container({ sortableChildren: true });
    this.#boxes = { behind: box(), front: box(), wading: box(), rope: box(), back: box(), air: box() };
    const { layers } = scene;
    layers.behind.addChild(this.#boxes.behind);
    layers.front.addChild(this.#boxes.front);
    layers.wading.addChild(this.#boxes.wading);
    layers.aboveTown.addChild(this.#boxes.rope);
    layers.town.addChild(this.#boxes.back);
    layers.air.addChild(this.#boxes.air);
    this.#lamps = new Glow(scene, layers.shine);
    this.#views = new Views(
      {
        at: 'FoesAt',
        count: 'FoesLen',
        stride: FOESLOT_STRIDE,
        // The pack is at home in world/red.
        skips: (buffer, row) => buffer[row + FoeSlot.Kind] === HOUND,
      },
      (buffer, row, id) => this.#make(buffer, row, id),
      (view) => {
        if (view.act === 'crumble') this.#leaveHeap(view);
        view.root.destroy({ children: true });
      },
    );
  }

  update(moment: Moment, step: number): void {
    this.#beastX = moment.beastX;
    this.#rests = moment.speed === 0;
    this.#hostile = moment.frame.current[Head.FoesLen]! > 0;
    if (this.#hostile && this.#scene.hours.dark > 0) {
      this.#moonlight ??= new Edges(
        this.#scene.textures,
        FIGURES.flatMap((look) => look.art),
        moonlit,
      );
    }
    this.#views.update(moment.frame, (view, row, before) => {
      if (view.kind === 'wyrm') this.#wyrm.show(moment, step, row, before);
      else this.#show(view, moment, step, row, before);
      // They wanted it dead. The white takes them as well.
      view.root.alpha = 1 - this.#scene.freezing.taken(view.x);
    });
    this.#torches.settle();
    this.#candles.settle();
    this.#eyes.settle();
    this.#heaps.update(moment, step);
    this.#lamps.settle();
  }

  get(id: number): Foe | undefined {
    return this.#views.get(id);
  }

  all(): IterableIterator<Foe> {
    return this.#views.all();
  }

  /** Whether anybody from the Fallen City still looks for us. */
  get haunted(): boolean {
    for (const { kind, hostile } of this.#views.all()) if (kind === 'hushed' && hostile) return true;
    return false;
  }

  /** Whether there is anybody a blow could be meant for, hounds included. */
  get hostile(): boolean {
    return this.#hostile;
  }
  #hostile = false;
  #beastX = 0;
  /** The beast stands. */
  #rests = false;

  /** The decisive moment of what it does: it has shot, thrown or struck. */
  release(id: number): void {
    const view = this.#views.get(id);
    if (view) view.released = Math.min(view.released, view.age);
  }

  /** The same for the nearest one of a kind around `x`. */
  strike(kind: FoeKind, x: number): void {
    let nearest: View | null = null;
    for (const view of this.#views.all()) {
      if (view.kind === kind && (!nearest || Math.abs(view.x - x) < Math.abs(nearest.x - x))) nearest = view;
    }
    if (nearest) this.release(nearest.id);
  }

  /** The last watchman lets us pass. If he is asleep, he only opens an eye. */
  greet(): void {
    for (const view of this.#views.all()) if (view.look.bell) view.greets = GREETS_MS;
  }

  /** Where the one stands who is worth a heavy bolt, from the beast's centre. */
  worst(): number | null {
    let worst: View | null = null;
    let most = -1;
    for (const view of this.#views.all()) {
      const { bolt } = FOE_LOOKS[view.kind];
      if (view.act === 'flee' || bolt === null || bolt <= most) continue;
      most = bolt;
      worst = view;
    }
    // The wyrm always comes up before the head.
    return worst && (worst.kind === 'wyrm' ? Infinity : worst.x);
  }

  /** The nearest foe within `room` units of a spot. */
  near(x: number, y: number, room: number): Foe | null {
    let found: Foe | null = null;
    let best = room;
    for (const foe of this.#views.all()) {
      const distance = Math.hypot(foe.x - x, foe.y - FOE_LOOKS[foe.kind].middle - y);
      if (distance >= best) continue;
      best = distance;
      found = foe;
    }
    return found;
  }

  destroy(): void {
    for (const box of Object.values(this.#boxes)) box.destroy({ children: true });
    for (const turned of this.#tumbling.values()) turned.destroy();
    this.#edges.destroy();
    this.#moonlight?.destroy();
    this.#torches.destroy();
    this.#candles.destroy();
    this.#eyes.destroy();
    this.#heaps.destroy();
    this.#stick.destroy();
    this.#lamps.destroy();
  }

  #show(view: View, moment: Moment, step: number, row: number, before: number): void {
    const { current } = moment.frame;
    const spot = this.#spot;
    const place = this.#places.find(moment, row, before, FoeSlot, spot);
    const act = FOE_ACT[current[row + FoeSlot.Act]!]!;
    const { age } = view;
    view.age = (current[row + FoeSlot.Age]! + moment.frame.alpha) * TICK_MS;
    view.direction = current[row + FoeSlot.Dir]! < 0 ? -1 : 1;
    view.hostile = current[row + FoeSlot.Hostile] !== 0;
    // At the end of the journey they walk back to the gate, whomever they look at.
    if (view.look.candle && act === 'walk' && place === 'ground' && before >= 0) {
      const way = current[row + FoeSlot.X]! - moment.frame.previous[before + FoeSlot.X]!;
      if (way !== 0) view.direction = Math.sign(way);
    }
    const picture = current[row + FoeSlot.Look]! % view.look.art.length;
    if (picture !== view.picture) Object.assign(view, { picture, clips: this.#clipsOf(view.kind, picture), tag: '' });
    if (act !== view.act || !view.tag) this.#begin(view, act);
    if (view.look.indoors) this.#leaveHouse(view, moment, step, place === 'ground' ? spot.x : null);
    if (place !== view.place || !view.root.parent) this.#enter(view, place);
    if (view.woken && view.lane < FORWARD.lane) this.#comeForward(view, step);

    const onGround = place === 'ground';
    if (view.look.hooks) {
      if (place === 'rope') spot.x += this.#hooks.climb(view.id, spot.x, current[row + FoeSlot.H]! / 1000);
      else if (place === 'back' || place === 'deck' || place === 'ladder') this.#hooks.hold(view.id);
    }
    this.#walk(view, place === 'rope' || place === 'ladder' ? spot.y : onGround ? spot.x + moment.beastX : spot.x);
    view.x = spot.x;
    // Their feet are on the ground, wherever its surface is.
    view.y = view.look.stilts && onGround ? 0 : spot.y;
    this.#notice(view, current[row + FoeSlot.Hp]!);
    this.#leave(view, step, moment.speed);
    this.#draw(view, moment, step);
    view.greets = approach(view.greets, 0, step);
    if (view.look.bell) this.#ring(view, view.look.bell, age, moment.clock);
    if (view.look.lantern) this.#carryLamp(view, view.look.lantern, moment.clock);
    if (view.look.candle) this.#holdCandle(view, moment);
    if (view.sack) view.sack.visible = current[row + FoeSlot.Carry]! > 0;
    if (view.look.sand) this.#wither(view, view.look.sand, moment.clock, step);
  }

  /** In the sun they turn to dust, and at night nobody sees more of them than their eyes. */
  #wither(view: View, { eyes }: NonNullable<FigureLook['sand']>, clock: number, step: number): void {
    const { x, y, act, age, root, body, direction, look, id } = view;
    const { shade, hours } = this.#scene;
    const lies = act === 'lie';
    if (!lies && !shade.covers(x, -y)) {
      view.leaves -= step;
      if (view.leaves <= 0) {
        view.leaves = WITHERS_MS[act === 'crumble' ? 1 : 0];
        this.#effects.sand(root.x, root.y - look.middle, 12, act === 'crumble' ? 3 : 1);
      }
    }
    if (act === 'crumble' && age < BURNS_MS) {
      this.#lamps.shine(root.x, root.y - look.middle, 26, WHITE_HOT, 0.8 * (1 - age / BURNS_MS));
    }
    const hidden = view.place === 'ground' ? hours.night * smoothstep(LOOMS[0], LOOMS[1], Math.abs(x)) : 0;
    body.alpha = 1 - 0.9 * hidden;
    view.rim.alpha *= 1 - hidden;
    if (hours.night === 0 || view.place !== 'ground') return;
    const [left, up] = lies ? eyes.under : eyes.up;
    // Close by one sees who they are, but the eyes still give back the light of our lamps.
    const from = root.x + direction * left - (direction < 0 ? 3 : 0);
    this.#eyes.open(id, from, root.y + up, hours.night * (0.45 + 0.55 * hidden), clock);
    if (hidden > 0) this.#lamps.shine(from + 2, root.y + up, 7, GLEAM, 0.4 * hidden);
  }

  #leaveHeap({ clips, place, x, lane, direction }: View): void {
    this.#heaps.leave(clips.get('crumble')!.frames.at(-1)!, place, x, lane, direction, this.#beastX);
  }

  /** Out of the dark of a door and down to the road, or back. `x`: where they are on the ground, `null` elsewhere. */
  #leaveHouse(view: View, moment: Moment, step: number, x: number | null): void {
    const { act, age } = view;
    const before = view.inside;
    const [from, to] = STEPS_OUT;
    if (x !== null && (act === 'rise' || act === 'lie') && atDoor(moment, x + moment.beastX)) {
      const out = smoothstep(from, to, act === 'rise' ? age : to + from - age);
      const inside = 1 - 0.6 * out;
      view.inside = act === 'rise' ? inside : approach(before, inside, (2 * step) / DOWN_MS);
      // They stand there and listen before they come, unless they do not hear anything.
      Object.assign(view, { tag: view.dreams || (out > 0 && act === 'lie') ? 'walk' : 'listen', play: 'still' });
    } else view.inside = x === null ? 0 : approach(before, 0, step / DOWN_MS);
    view.body.tint = mixColor(0xffffff, DARK, view.inside);
    // In the door they are behind everything that stands on the road.
    if (x !== null && before > 0 !== view.inside > 0) this.#home(view, 'ground');
  }

  /**
   * Whoever walks in his sleep holds a candle, and we cannot take our eyes off him.
   * So does whoever stands there once we have arrived, and looks after us.
   */
  #holdCandle(view: View, { frame, clock }: Moment): void {
    const { dreams, act, place } = view;
    const holds = dreams || (frame.current[Head.Outcome] !== 0 && act === 'listen' && place === 'ground');
    if (view.stick) view.stick.visible = holds;
    if (!holds) return;
    if (view.stick) {
      const { x, y } = heldAt(view);
      view.stick.position.set(x, y);
      view.stick.tint = view.body.tint;
    }
    this.#candles.light(view, view.root, clock);
    if (dreams && view.x > 0) this.#scene.attend(view.x);
  }

  /** The candle goes out, he turns his head, and everybody hears what he cries. */
  #startle(view: View): void {
    const { x, y } = view.root;
    const held = heldAt(view);
    this.#bursts.smoke(x + view.direction * held.x, y + held.y, 0);
    this.#bursts.sparks(x + view.direction * held.x, y + held.y, 5, 50);
    this.#noises.make('scream', view.x, view.y - 10);
    Object.assign(view, { tag: 'listen', play: 'once' });
  }

  /** Before the legs of the beast, where it can always be seen how he is. */
  #comeForward(view: View, step: number): void {
    view.lane = approach(view.lane, FORWARD.lane, (FORWARD.speed * step) / 1000);
    view.root.zIndex = FORWARD.order;
    this.#home(view, view.place);
  }

  /** As high as a mast, so that everybody knows who comes. It goes out with whoever falls. */
  #carryLamp({ act, root, direction, id }: View, { x, y }: NonNullable<FigureLook['lantern']>, clock: number): void {
    if (act === 'fall') return;
    const flicker = this.#scene.calm ? 1 : 0.92 + 0.08 * Math.sin(clock * 0.009 + id);
    this.#lamps.shine(root.x + direction * x, root.y + y, 46, LAMPLIGHT, 0.85 * flicker);
  }

  /** The moment in which the bell strikes, is lifted or set down, and the light of his lamp. */
  #ring(view: View, bell: NonNullable<FigureLook['bell']>, before: number, clock: number): void {
    const { x, act, age, direction, tag, root, look, health, whole } = view;
    const lands = bell.lands[act];
    if (lands !== undefined && before < lands && age >= lands) {
      if (act === 'ring') this.#noises.toll(x + direction * bell.x, bell.y);
      else this.#bursts.dust(x, 2, 80, 12);
      // What has been knocked loose falls from him as soon as the bell shakes him.
      const crumbs = Math.ceil(CRUMBLES * (1 - health / whole));
      if (crumbs > 0) this.#bursts.rubble('rock', x, -look.middle, 50, crumbs, 70);
      this.#scene.quake(x, 0.45);
    }
    const { lamp } = bell;
    const greets = Math.sin((Math.PI * view.greets) / GREETS_MS);
    if (!lamp.tags.includes(tag) && greets === 0) return;
    const flicker = this.#scene.calm ? 1 : 0.92 + 0.08 * Math.sin(clock * 0.011);
    const [reach, strength] = [44 + 56 * greets, 0.55 + 0.4 * greets];
    this.#lamps.shine(root.x + direction * lamp.x, root.y + lamp.y, reach, LAMPLIGHT, strength * flicker);
  }

  #enter(view: View, place: Place): void {
    const landed = view.place === 'air' && place === 'ground' && !view.look.flies && view.root.parent;
    view.place = place;
    view.walked = NaN;
    this.#home(view, place);
    if (landed) {
      this.#blood.splash(view.x, view.lane, 0.6);
      this.#bursts.dust(view.x, view.lane, 26, 7);
    }
  }

  /** Puts it among those who are drawn together. */
  #home(view: View, place: Place): void {
    const { behind, front, wading, rope, back, air } = this.#boxes;
    const far = (view.look.far && !view.woken) || view.inside > 0;
    const road = view.look.stilts ? wading : far ? behind : front;
    const box = place === 'ground' ? road : place === 'rope' ? rope : place === 'air' ? air : back;
    if (view.root.parent !== box) box.addChild(view.root);
  }

  #begin(view: View, act: FoeAct): void {
    // A loaded journey shows them as they are.
    const voice = view.tag && VOICES[view.kind]?.[act];
    if (voice) this.#scene.sound(voice, view.x);
    if (act === 'fall' && view.tag) this.#blood.splash(view.x, view.y - 8, 0.4, view.direction);
    view.act = act;
    // Relieved in his sleep he sits down where he is.
    view.woken ||= view.look.far === 'asleep' && act !== 'sleep' && act !== 'sit';
    view.released = Infinity;
    Object.assign(view, tagOf(view.look, act, view.picture));
    const dreamt = view.dreams;
    // Whoever comes out of a door and means no harm is asleep, and still is when he goes back in.
    const asleep = act === 'sleepwalk' || act === 'rise' || (act === 'lie' && dreamt);
    view.dreams = view.look.candle !== null && !view.hostile && asleep;
    if (dreamt && view.hostile) this.#startle(view);
    if (act === 'crumble') this.#effects.dust(view.x, view.y - 6, 20, 7);
    // The whole mound breaks open.
    if (view.look.sand && act === 'rise') {
      this.#bursts.dust(view.x, view.lane, 44, 9);
      this.#bursts.rubble('sand', view.x, view.lane, 36, 16, 90);
    }
  }

  /** `at`: where it is on its own way, so that the beast does not move its feet. */
  #walk(view: View, at: number): void {
    const way = Math.abs(at - view.walked);
    // A jump is a change of place, not a step.
    if (way < 24) view.way += way;
    view.walked = at;
  }

  /** Something has hit it: blood, a jerk, and what else comes off. */
  #notice(view: View, health: number): void {
    if (health < view.health) {
      const { middle, reels, pool, sheds } = view.look;
      const y = view.y - middle;
      const lost = view.health - health;
      view.recoil = (lost >= HEAVY_BLOW && reels) || FLINCH;
      view.flinch = view.recoil.ms;
      view.barred = view.whole >= TOUGH ? BAR_MS : 0;
      if (view.recoil !== FLINCH) this.#reel(view);
      const hard = Math.min(1, 0.25 + (view.health - health) / 900);
      if (pool) this.#blood.splash(view.x, y, hard, -view.direction * 0.6);
      if (sheds === 'feathers') this.#bursts.feathers(view.x, y, 6);
      else if (sheds === 'spores') this.#bursts.spores(view.x, y, 8, 6);
      else if (sheds) this.#bursts.rubble(sheds, view.x, y, ...SPLINTERS[sheds]);
    }
    view.health = health;
    view.whole = Math.max(view.whole, health);
  }

  /** A blow that would have killed anybody else: the ground feels it, too. */
  #reel({ x, lane, direction }: View): void {
    this.#scene.quake(x, 0.6);
    this.#bursts.dust(x - direction * 14, lane, 46, 10);
    this.#bursts.rubble('earth', x, 0, 40, 14, 150);
  }

  /** Dust under heavy feet and wheels, drops from whoever flies past. */
  #leave(view: View, step: number, speed: number): void {
    view.leaves -= step;
    if (view.leaves > 0) return;
    if (view.place === 'air' && !view.look.flies) {
      view.leaves = BLEEDS_MS;
      this.#blood.drip(view.x, view.y - 6);
      return;
    }
    const every = view.look.dust;
    if (!every || view.play !== 'step' || view.place !== 'ground') return;
    view.leaves = every;
    if (speed > 2 || view.act === 'flee') this.#effects.dust(view.x - view.direction * 8, view.lane, 20, 2);
  }

  #draw(view: View, { clock }: Moment, step: number): void {
    const { root, body, look, place, age } = view;
    const clip = view.clips.get(view.tag)!;
    const texture = this.#frame(view, clip, clock);
    const { zoom } = this.#scene;
    const tumbles = place === 'air' && !look.flies;
    put(body, tumbles ? this.#turned(texture).at((age / 1000) * TUMBLE * (view.id % 2 ? 1 : -1.3)) : texture);

    view.flinch = approach(view.flinch, 0, step);
    // Thrown back at once, and slowly forward again.
    const thrown = view.flinch / view.recoil.ms;
    let x = view.x - Math.round(view.recoil.pixels * thrown * thrown) * view.direction;
    this.#showLife(view, step);
    // Stiff with fear, but not still.
    if (view.act === 'frozen' && !this.#scene.calm) x += Math.sin(clock * 0.09 + view.id) > 0 ? 0.5 : 0;
    let { y } = view;
    if (tumbles) y -= 8;
    if (place === 'ground') y += lerp(view.lane, SILL, view.inside) - this.#shock.lift(view.x);
    const inTown = place !== 'ground' && place !== 'air';
    if (inTown) root.position.set(Math.round(x), Math.round(y) + (place === 'rope' ? 0 : view.lane >> 1));
    else root.position.set(Math.round(x * zoom) / zoom, Math.round(y * zoom) / zoom);
    const turned = look.stilts && LEFTWARDS.has(view.tag) ? -1 : 1;
    root.scale.x = tumbles ? 1 : view.direction * turned;
    const { dark, night } = this.#scene.hours;
    // Under the sand there is nobody to be seen, and nothing to draw an edge around.
    const buried = view.tag === MOUND;
    view.rim.visible = dark > 0 && (place === 'ground' || look.flies) && !buried;
    if (view.rim.visible) {
      put(view.rim, this.#moonlight!.around(texture));
      view.rim.alpha = dark * (1 - view.inside);
      view.rim.tint = mixColor(0xffffff, PALE_MOON, night);
      this.#torches.light(view, root, clock, dark);
    }
    if (!view.edge) return;
    view.edge.visible =
      !buried &&
      (inTown ||
        (look.edge === 'door' && view.hostile) ||
        (look.edge === 'legs' && Math.abs(x) < AT_LEGS) ||
        (look.edge === 'dive' && (view.act === 'dive' || view.act === 'peck')));
    if (view.edge.visible) put(view.edge, this.#edges.around(texture));
  }

  /** Only while it fights: whoever runs or flies through the air has other worries. */
  #showLife(view: View, step: number): void {
    const { bar, body, life, health, whole, direction, place, act, barWidth } = view;
    // Whoever does not leave his post with his wounds goes on showing them.
    const stays = view.look.bell !== null && act !== 'sit';
    if (!stays) view.barred = approach(view.barred, 0, step);
    bar.visible = view.barred > 0 && health > 0 && place !== 'air' && act !== 'flee';
    if (!bar.visible) return;
    bar.y = -body.height - 6;
    // The picture is mirrored, the bar is not.
    bar.scale.x = direction;
    bar.x = -direction * (barWidth / 2 + 1);
    life.setSize(Math.max(1, Math.round((health / whole) * barWidth)), 3);
    bar.alpha = Math.min(1, view.barred / 500);
  }

  #frame(view: View, clip: Clip, clock: number): Texture {
    const { frames } = clip;
    const before = view.step;
    view.step = 0;
    if (view.greets > 0 && (view.tag === 'sleep' || view.tag === 'wake')) {
      const salute = view.clips.get('salute')!;
      return frameAt(salute, Math.min(GREETS_MS - view.greets, salute.length - 1));
    }
    switch (view.play) {
      case 'step': {
        const stride = view.place === 'rope' ? 6 : view.look.stride;
        view.step = Math.floor(view.way / stride) % frames.length;
        if (view.look.stilts && view.step !== before && view.step % 2 === 0) this.#scene.sound('sea/stilt', view.x);
        return frames[view.step]!;
      }
      case 'once':
        return frameAt(clip, Math.min(released(view, clip), clip.length - 1));
      case 'back':
        return frameAt(clip, Math.max(0, clip.length - 1 - view.age));
      case 'still':
        return frames[0]!;
      case 'poised':
        return frames.at((clock + view.id * 170) % LEANS.every < LEANS.lasts ? -2 : -1)!;
      case 'loop':
        return frameAt(clip, clock + view.id * 170);
      case 'stirs': {
        const every = this.#rests && Math.abs(view.x) < BESIDE ? clip.length : STIRS_MS;
        return frameAt(clip, Math.max(0, ((clock + view.id * 1700) % every) - every + clip.length));
      }
    }
  }

  #turned(texture: Texture): Turned {
    let turned = this.#tumbling.get(texture);
    if (!turned) {
      turned = new Turned(texture);
      this.#tumbling.set(texture, turned);
    }
    return turned;
  }

  #make(buffer: Int32Array, row: number, id: number): View {
    const kind = FOE_KIND[buffer[row + FoeSlot.Kind]!]!;
    const picture = buffer[row + FoeSlot.Look]! % FOE_LOOKS[kind].art.length;
    // The wyrm is counted here, but drawn elsewhere: nobody asks for the part of the look that it does not have.
    const look = FOE_LOOKS[kind] as FigureLook;
    const sack = this.#scene.textures.tag(art.loot, 'kind')[0]!;
    return new View(id, kind, look, picture, this.#clipsOf(kind, picture), { sack, stick: this.#stick });
  }

  #clipsOf(kind: FoeKind, picture: number): Clips {
    const spec = specOf(kind, picture);
    let clips = this.#clips.get(spec.file);
    if (!clips) {
      const cut = Object.keys(spec.tags!).map((tag) => [tag, clipOf(this.#scene.textures, spec, tag)] as const);
      const figure = figureOf(kind);
      const paces: Readonly<Record<string, readonly number[] | undefined>> = {
        wake: figure?.bell?.wakes,
        crumble: figure?.sand?.crumbles,
      };
      const paced = cut.map(([tag, clip]) => [tag, paces[tag] ? pacedBy(clip, paces[tag]) : clip] as const);
      const mound = figure?.sand ? [[MOUND, moundOf(this.#scene.textures, figure.sand.mound)] as const] : [];
      clips = new Map([...paced, ...mound]);
      this.#clips.set(spec.file, clips);
    }
    return clips;
  }
}

/** The same pictures, each shown until its own moment. */
const pacedBy = (clip: Clip, ends: readonly number[]): Clip => ({ ...clip, ends, length: ends.at(-1)! });

/** Still for a moment, and then it stirs. */
function moundOf(textures: TextureStore, mound: SpriteSpec): Clip {
  const [still, stir] = [clipOf(textures, mound, 'still'), clipOf(textures, mound, 'stir')];
  const ends = [still.length, ...stir.ends.map((end) => still.length + end)];
  return { frames: [...still.frames, ...stir.frames], ends, length: ends.at(-1)! };
}

/** Time on the clip of an act that is played once: waits before the decisive frame until its moment comes. */
function released({ look, act, age, released }: View, { ends }: Clip): number {
  const decisive = look.releases[act];
  if (decisive === undefined) return age;
  const strikes = ends[decisive - 1]!;
  return released === Infinity ? Math.min(age, strikes - 1) : strikes + age - released;
}
