import { Container, Sprite, Texture } from 'pixi.js';
import { foes as art } from '../../assets/manifest';
import { FOESLOT_STRIDE, FoeSlot, Head } from '../../generated/layout';
import { FOE_ACT, FOE_KIND, type FoeAct, type FoeKind, type Place } from '../../generated/types';
import { clipOf, frameAt, type Clip } from '../life/clips';
import type { Effects } from '../life/effects';
import { approach, scatter } from '../life/rows';
import type { Town } from '../life/town';
import type { Blood } from '../red/blood';
import type { Moment, Scene } from '../scene';
import type { Bursts } from './bursts';
import { Edges, moonlit, threatening } from './edges';
import { RELEASES, specOf, STRIDES, tagOf, type Play } from './foe-looks';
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
const REELS: Partial<Record<FoeKind, { readonly ms: number; readonly pixels: number }>> = {
  troll: { ms: 900, pixels: 17 },
  butcher: { ms: 620, pixels: 13 },
  cart: { ms: 700, pixels: 10 },
};
/** Lives a blow must take to make them reel. */
const HEAVY_BLOW = 3;
/** Those with so many lives show how many are left, for a while after every hit. */
const TOUGH = 8;
const BAR_MS = 6000;
const BAR_WIDTH = 24;
const INK = 0x231a2b;
const LIFE = 0xbd3f43;
/** Turns per second of somebody who flies through the air. */
const TUMBLE = 7.5;
/** Milliseconds between two drops that somebody flung away loses. */
const BLEEDS_MS = 70;
/** Nearer than this to the beast's centre a butcher can reach its legs. */
const AT_LEGS = 190;
const DUST_MS: Partial<Record<FoeKind, number>> = { butcher: 420, cart: 150 };

/** Height of the middle of each kind, where it is hit. */
const MIDDLE: Record<FoeKind, number> = {
  hound: 8,
  reaver: 9,
  archer: 9,
  butcher: 20,
  cart: 24,
  crow: 0,
  troll: 46,
  wyrm: 110,
};

/** Worth a bolt of the ballista, the best last. */
const HEAVY: readonly FoeKind[] = ['archer', 'troll', 'butcher', 'cart', 'wyrm'];
/** Kinds that come close enough to be taken for one of ours. */
const EDGED: readonly FoeKind[] = ['reaver', 'butcher', 'crow'];
/** On whom the red moon shines, on the road and in the air. */
const MOONLIT = [art['reaver-0'], art['reaver-1'], art.archer, art.butcher, art.cart, art.troll, art.crow];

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
  /** Red moonlight on head and shoulders. */
  readonly rim = new Sprite({ visible: false });
  /** What it carries away. */
  readonly sack: Sprite | null;
  x = 0;
  y = 0;
  act: FoeAct = 'idle';
  tag = '';
  play: Play = 'loop';
  place: Place = 'ground';
  direction = 1;
  /** Milliseconds into the act at which the decisive moment came, `Infinity` before it. */
  released = Infinity;
  /** Of the act, in this picture. */
  age = 0;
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
  readonly lane: number;

  constructor(
    readonly id: number,
    readonly kind: FoeKind,
    readonly clips: Clips,
    edged: boolean,
    sack: Texture | null,
  ) {
    this.way = scatter(id) * 40;
    this.lane = kind === 'troll' ? -2 : 2 + Math.round(scatter(id, 1) * 6);
    this.root.zIndex = this.lane;
    this.edge = edged ? this.root.addChild(new Sprite()) : null;
    this.sack = sack && new Sprite({ texture: sack, visible: false });
    if (this.sack) {
      this.sack.anchor.set(0.5, 1);
      this.sack.position.set(-6, -4);
      this.root.addChild(this.sack);
    }
    const frame = new Sprite({ texture: Texture.WHITE, tint: INK });
    frame.setSize(BAR_WIDTH + 2, 4);
    this.life.position.set(1, 1);
    this.bar.addChild(frame, this.life);
    this.bar.x = -BAR_WIDTH / 2 - 1;
    this.root.addChild(this.body, this.rim, this.bar);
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
  readonly #places: Places;
  readonly #boxes: Readonly<Record<'behind' | 'front' | 'rope' | 'back' | 'air', Container>>;
  readonly #clips = new Map<string, Clips>();
  readonly #tumbling = new Map<Texture, Turned>();
  readonly #edges: Edges;
  /** Only made once the red moon rises. */
  #moonlight: Edges | null = null;
  readonly #torches: Torches;
  readonly #spot: Spot = { x: 0, y: 0 };
  readonly #views: Views<View>;

  constructor(
    scene: Scene,
    town: Town,
    parts: { effects: Effects; bursts: Bursts; blood: Blood; hooks: Hooks; shock: Shock; wyrm: Wyrm },
  ) {
    this.#scene = scene;
    this.#effects = parts.effects;
    this.#bursts = parts.bursts;
    this.#blood = parts.blood;
    this.#hooks = parts.hooks;
    this.#shock = parts.shock;
    this.#wyrm = parts.wyrm;
    this.#places = new Places(scene, town);
    this.#edges = new Edges(scene.textures, [art['reaver-0'], art['reaver-1'], art.butcher, art.crow], threatening);
    this.#torches = new Torches(scene);
    const box = () => new Container({ sortableChildren: true });
    this.#boxes = { behind: box(), front: box(), rope: box(), back: box(), air: box() };
    const { layers } = scene;
    layers.behind.addChild(this.#boxes.behind);
    layers.front.addChild(this.#boxes.front);
    layers.aboveTown.addChild(this.#boxes.rope);
    layers.town.addChild(this.#boxes.back);
    layers.air.addChild(this.#boxes.air);
    this.#views = new Views(
      {
        at: 'FoesAt',
        count: 'FoesLen',
        stride: FOESLOT_STRIDE,
        // The pack is at home in world/red.
        skips: (buffer, row) => buffer[row + FoeSlot.Kind] === HOUND,
      },
      (buffer, row, id) => this.#make(buffer, row, id),
      (view) => view.root.destroy({ children: true }),
    );
  }

  update(moment: Moment, step: number): void {
    this.#hostile = moment.frame.current[Head.FoesLen]! > 0;
    if (this.#hostile && this.#scene.tide.reign > 0) {
      this.#moonlight ??= new Edges(this.#scene.textures, MOONLIT, moonlit);
    }
    this.#views.update(moment.frame, (view, row, before) => {
      if (view.kind === 'wyrm') this.#wyrm.show(moment, step, row, before);
      else this.#show(view, moment, step, row, before);
    });
    this.#torches.settle();
  }

  get(id: number): Foe | undefined {
    return this.#views.get(id);
  }

  all(): IterableIterator<Foe> {
    return this.#views.all();
  }

  /** Whether there is anybody a blow could be meant for, hounds included. */
  get hostile(): boolean {
    return this.#hostile;
  }
  #hostile = false;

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

  /** Where the one stands who is worth a heavy bolt, from the beast's centre. */
  worst(): number | null {
    let worst: View | null = null;
    for (const view of this.#views.all()) {
      if (view.act === 'flee' || view.kind === 'crow') continue;
      if (!worst || HEAVY.indexOf(view.kind) > HEAVY.indexOf(worst.kind)) worst = view;
    }
    // The wyrm always comes up before the head.
    return worst && (worst.kind === 'wyrm' ? Infinity : worst.x);
  }

  /** The nearest foe within `room` units of a spot. */
  near(x: number, y: number, room: number): Foe | null {
    let found: Foe | null = null;
    let best = room;
    for (const foe of this.#views.all()) {
      const distance = Math.hypot(foe.x - x, foe.y - MIDDLE[foe.kind] - y);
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
  }

  #show(view: View, moment: Moment, step: number, row: number, before: number): void {
    const { current } = moment.frame;
    const spot = this.#spot;
    const place = this.#places.find(moment, row, before, FoeSlot, spot);
    const act = FOE_ACT[current[row + FoeSlot.Act]!]!;
    view.age = (current[row + FoeSlot.Age]! + moment.frame.alpha) * TICK_MS;
    view.direction = current[row + FoeSlot.Dir]! < 0 ? -1 : 1;
    if (place !== view.place || !view.root.parent) this.#enter(view, place);
    if (act !== view.act || !view.tag) this.#begin(view, act);

    const onGround = place === 'ground';
    if (place === 'rope') spot.x += this.#hooks.climb(view.id, spot.x, current[row + FoeSlot.H]! / 1000);
    else if (place === 'back' || place === 'deck' || place === 'ladder') this.#hooks.hold(view.id);
    this.#walk(view, place === 'rope' || place === 'ladder' ? spot.y : onGround ? spot.x + moment.beastX : spot.x);
    view.x = spot.x;
    view.y = spot.y;
    this.#notice(view, current[row + FoeSlot.Hp]!);
    this.#leave(view, step, moment.speed);
    this.#draw(view, moment, step);
    if (view.sack) view.sack.visible = current[row + FoeSlot.Carry]! > 0;
  }

  #enter(view: View, place: Place): void {
    const { behind, front, rope, back, air } = this.#boxes;
    const landed = view.place === 'air' && place === 'ground' && view.kind !== 'crow' && view.root.parent;
    view.place = place;
    view.walked = NaN;
    const box =
      place === 'ground'
        ? view.kind === 'troll'
          ? behind
          : front
        : place === 'rope'
          ? rope
          : place === 'air'
            ? air
            : back;
    if (view.root.parent !== box) box.addChild(view.root);
    if (landed) {
      this.#blood.splash(view.x, view.lane, 0.6);
      this.#bursts.dust(view.x, view.lane, 26, 7);
    }
  }

  #begin(view: View, act: FoeAct): void {
    if (act === 'fall' && view.tag) this.#blood.splash(view.x, view.y - 8, 0.4, view.direction);
    view.act = act;
    view.released = Infinity;
    Object.assign(view, tagOf(view.kind as Parameters<typeof tagOf>[0], act));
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
      const y = view.y - MIDDLE[view.kind];
      const lost = view.health - health;
      view.recoil = (lost >= HEAVY_BLOW && REELS[view.kind]) || FLINCH;
      view.flinch = view.recoil.ms;
      view.barred = view.whole >= TOUGH ? BAR_MS : 0;
      if (view.recoil !== FLINCH) this.#reel(view);
      const hard = Math.min(1, 0.25 + (view.health - health) / 900);
      if (view.kind === 'cart') this.#bursts.rubble('wood', view.x, y, 30, 12, 120);
      else this.#blood.splash(view.x, y, hard, -view.direction * 0.6);
      if (view.kind === 'troll') this.#bursts.rubble('rock', view.x, y, 24, 9, 90);
      if (view.kind === 'crow') this.#bursts.feathers(view.x, y, 6);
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
    if (view.place === 'air' && view.kind !== 'crow') {
      view.leaves = BLEEDS_MS;
      this.#blood.drip(view.x, view.y - 6);
      return;
    }
    const every = DUST_MS[view.kind];
    if (!every || view.play !== 'step' || view.place !== 'ground') return;
    view.leaves = every;
    if (speed > 2 || view.act === 'flee') this.#effects.dust(view.x - view.direction * 8, view.lane, 20, 2);
  }

  #draw(view: View, { clock }: Moment, step: number): void {
    const { root, body, kind, place, age } = view;
    const clip = view.clips.get(view.tag)!;
    const texture = this.#frame(view, clip, clock);
    const { zoom } = this.#scene;
    const crow = kind === 'crow';
    const tumbles = place === 'air' && !crow;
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
    if (place === 'ground') y += view.lane - this.#shock.lift(view.x);
    const inTown = place !== 'ground' && place !== 'air';
    if (inTown) root.position.set(Math.round(x), Math.round(y) + (place === 'rope' ? 0 : view.lane >> 1));
    else root.position.set(Math.round(x * zoom) / zoom, Math.round(y * zoom) / zoom);
    root.scale.x = tumbles ? 1 : view.direction;
    const { reign } = this.#scene.tide;
    view.rim.visible = reign > 0 && (place === 'ground' || crow);
    if (view.rim.visible) {
      put(view.rim, this.#moonlight!.around(texture));
      view.rim.alpha = reign;
      this.#torches.light(view, root, clock, reign);
    }
    if (!view.edge) return;
    view.edge.visible =
      inTown || (kind === 'butcher' && Math.abs(x) < AT_LEGS) || (crow && (view.act === 'dive' || view.act === 'peck'));
    if (view.edge.visible) put(view.edge, this.#edges.around(texture));
  }

  /** Only while it fights: whoever runs or flies through the air has other worries. */
  #showLife(view: View, step: number): void {
    const { bar, body, life, health, whole, direction, place, act } = view;
    view.barred = approach(view.barred, 0, step);
    bar.visible = view.barred > 0 && health > 0 && place !== 'air' && act !== 'flee';
    if (!bar.visible) return;
    bar.y = -body.height - 5;
    // The picture is mirrored, the bar is not.
    bar.scale.x = direction;
    bar.x = -direction * (BAR_WIDTH / 2 + 1);
    life.setSize(Math.max(1, Math.round((health / whole) * BAR_WIDTH)), 2);
    bar.alpha = Math.min(1, view.barred / 500);
  }

  #frame(view: View, clip: Clip, clock: number): Texture {
    const { frames } = clip;
    switch (view.play) {
      case 'step': {
        const stride = view.place === 'rope' ? 6 : STRIDES[view.kind as keyof typeof STRIDES];
        return frames[Math.floor(view.way / stride) % frames.length]!;
      }
      case 'once':
        return frameAt(clip, Math.min(released(view, clip), clip.length - 1));
      case 'still':
        return frames[0]!;
      case 'loop':
        return frameAt(clip, clock + view.id * 170);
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
    const spec = specOf(kind, buffer[row + FoeSlot.Look]!);
    let clips = this.#clips.get(spec.file);
    if (!clips) {
      clips = new Map(Object.keys(spec.tags!).map((tag) => [tag, clipOf(this.#scene.textures, spec, tag)] as const));
      this.#clips.set(spec.file, clips);
    }
    const sack = kind === 'reaver' ? this.#scene.textures.tag(art.loot, 'kind')[0]! : null;
    return new View(id, kind, clips, EDGED.includes(kind), sack);
  }
}

/** Time on the clip of an act that is played once: waits before the decisive frame until its moment comes. */
function released({ kind, act, age, released }: View, { ends }: Clip): number {
  const decisive = RELEASES[kind as keyof typeof RELEASES]?.[act];
  if (decisive === undefined) return age;
  const strikes = ends[decisive - 1]!;
  return released === Infinity ? Math.min(age, strikes - 1) : strikes + age - released;
}
