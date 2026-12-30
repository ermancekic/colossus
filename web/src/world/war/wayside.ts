import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { clothes, foes, red, type SpriteSpec, war, wayside as art, woe } from '../../assets/manifest';
import { CompanionSlot, Head, WaysideSlot } from '../../generated/layout';
import {
  COMPANION_ACT,
  ENCOUNTER,
  ENDING,
  JOB,
  type Encounter,
  type Ending,
  type Named,
  WAYSIDE_STATE,
} from '../../generated/types';
import { clipOf, frameAt, type Clip } from '../life/clips';
import type { Effects } from '../life/effects';
import type { Noises } from '../life/noises';
import { between, scatter } from '../life/rows';
import { approach, clamp, lerp } from '../math';
import type { Blood } from '../red/blood';
import type { Moment, Scene, TextureStore } from '../scene';
import { Bent, type Piece } from './bent';
import type { Bursts } from './bursts';
import { Calf } from './calf';
import type { Glow } from './glow';
import { Procession } from './procession';
import type { Shock } from './shock';
import { Sails } from './sails';
import { FALLS, REMAINS, SCENERY, type Figure, type Scenery } from './tales';
import { Tow } from './tow';
import { outfitOf } from './woe';

const OVER = WAYSIDE_STATE.indexOf('over');
const BUSY = WAYSIDE_STATE.indexOf('busy');
const FLIES = 9;
/** Crows fly up when the head of the beast is this close. */
const FRIGHT = 330;
const FLIGHT_MS = 2600;
/** Units per second at which the calf runs from our stones, and the stag leaps away. */
const CALF_FLEES = 62;
const LEAPS = 150;
const HEART_MS = 9000;
/** What goes on its way walks so many units per second, and steps as far while one picture of it is shown. */
const GOES_ON = 13;
const STEP = 5;
/** Whatever comes towards us is where it wants to be when the beast stops this far before it. */
const HALTS = 200;
/** Farther than this from one tick to the next nothing goes along with us: it is another one. */
const JUMPS = 40;
/** Seconds two stand up there until the sand takes them, and how long it blows. */
const SANDED_S = { stand: 4.5, blows: 1.6 } as const;
/** Seconds until the sails are full, and the shade of the ship while they are: from its middle to that of the shade, and half of that. */
const FILLS_S = 9;
const SHIP_SHADE = { x: -300, half: 180 } as const;
/** Units the sled lies behind the middle of the beast that pulls it, SLED_PLACE in the simulation, and how far off that is still a tight rope. */
const TOWED = { at: 60, slack: 14 } as const;
/** The shot at the stag: when both arrows are there, how long it rears and staggers, and when it lies. */
const SHOT = { first: 260, second: 430, rears: 560, staggers: 860, lies: 1450 } as const;
/** Pixels its legs fold under it, and how far the arrows come from. */
const FOLDS = 23;
const RANGE = 230;
/** The camera stays with a shot for so long. */
const LINGERS_S = 4;
/** Farther ahead than this from the beast's centre the calf walks on the far side, or its face would lie in ours. */
const CALF_NEAR = 74;
/** What has been decided longer ago than this was seen before the journey was loaded. */
const TURNS_S = 1;
/** Milliseconds it takes to step over there. */
const CALF_STEPS = 420;
/** Where the bell of the tower hangs, how deep it falls, and milliseconds between two strokes while somebody pulls. */
const BELL = { x: 0, y: -140, falls: 132, every: 3400 } as const;
/** What comes up from a diver: where, see DIVES_AT in the simulation, milliseconds between two breaths, bubbles in one, and how far they are apart. */
const BREATHS = { at: -100, every: [260, 900], count: 5, wide: 26, deep: 4 } as const;
/** Units per second squared at which it comes down when it is cut. */
const GRAVITY = 300;

/** Nothing glows, smokes or sparkles there any more. */
const isSpent = (ending: Ending | null): boolean =>
  ending !== null && (REMAINS[ending] === 'nothing' || ending === 'stag_hunted');

interface Actor {
  readonly figure: Figure;
  readonly sprite: Sprite;
  readonly pose: (tag: string) => Clip;
  readonly dead: Texture | null;
}

interface Crow {
  readonly sprite: Sprite;
  readonly x: number;
  readonly y: number;
  /** Milliseconds since it took off, negative while it sits. */
  flown: number;
}

interface Stage {
  readonly kind: Encounter;
  /** World position. */
  x: number;
  readonly scenery: Scenery;
  readonly box: Container;
  readonly body: Bent;
  readonly clip: Clip | null;
  readonly leaving: Clip | null;
  readonly cast: readonly Actor[];
  readonly crows: readonly Crow[];
  readonly flies: readonly Sprite[];
  readonly flames: readonly Sprite[];
  readonly arrows: readonly Sprite[];
  /** Milliseconds since the first arrow was loosed, `Infinity` for one that lies there already. */
  shot: number;
  ending: Ending | null;
  due: number;
  motes: number;
  /** Milliseconds until the bell sounds again. */
  strikes: number;
  /** Way it has come on its own, for its steps. */
  way: number;
  readonly sails: Sails | null;
  tow: Tow | null;
  /** Units it is away from its place right now, and was when we met. */
  away: number;
  met: number;
  /** Has not been shown yet. */
  fresh: boolean;
  readonly pose: (tag: string) => Clip;
  /** What comes down in the end, and for how long it has been falling. */
  falling: { readonly box: Container; ms: number } | null;
}

/** What waits by the wayside, what becomes of it, and the calf that comes along. */
export class Wayside {
  readonly #scene: Scene;
  readonly #effects: Effects;
  readonly #bursts: Bursts;
  readonly #blood: Blood;
  readonly #glow: Glow;
  readonly #shock: Shock;
  readonly #noises: Noises;
  readonly #dead: () => Named | null;
  readonly #procession: Procession;
  /** Beyond the road and on our side of it. */
  readonly #far = new Container();
  readonly #near = new Container();
  readonly #calf: Calf;
  /** The same calf on this side of the legs, and how much of it is there, 0..1. */
  readonly #calfNear: Sprite;
  #calfHere = 1;
  readonly #stray: Calf;
  readonly #crowFly: Clip;
  readonly #crowSits: Clip;
  readonly #fire: Clip;
  #stage: Stage | null = null;
  #hearts = HEART_MS / 2;
  #mourned = false;

  constructor(
    scene: Scene,
    parts: {
      effects: Effects;
      bursts: Bursts;
      blood: Blood;
      glow: Glow;
      shock: Shock;
      noises: Noises;
      /** The one of our dead whom the encounter is about. */
      dead: () => Named | null;
    },
  ) {
    this.#scene = scene;
    this.#effects = parts.effects;
    this.#bursts = parts.bursts;
    this.#blood = parts.blood;
    this.#glow = parts.glow;
    this.#shock = parts.shock;
    this.#noises = parts.noises;
    this.#dead = parts.dead;
    this.#crowFly = clipOf(scene.textures, red.crow, 'fly');
    this.#crowSits = clipOf(scene.textures, red.crow, 'perch');
    this.#fire = clipOf(scene.textures, war.flames, 'big');
    scene.layers.behind.addChild(this.#far);
    this.#procession = new Procession(scene);
    scene.layers.front.addChildAt(this.#near, 0);
    this.#stray = new Calf(scene.textures, scene.layers.behind);
    // In front of the flank, where one can see it. The stray stands beside the path.
    this.#calf = new Calf(scene.textures, scene.layers.behind);
    this.#calfNear = scene.layers.front.addChild(new Sprite({ visible: false }));
    this.#calfNear.anchor.set(0.5, 1);
  }

  update(moment: Moment, step: number): void {
    this.#walkAlong(moment, step);
    this.#procession.update(moment.beastX, step);
    const { current } = moment.frame;
    const row = current[Head.WaysideAt]!;
    const kind = current[Head.WaysideLen]! > 0 ? ENCOUNTER[current[row + WaysideSlot.Kind]!]! : null;
    const x = placeOf(moment);
    if (this.#stage && (kind !== this.#stage.kind || Math.abs(x - this.#stage.x) > JUMPS)) this.#clear();
    if (!kind) return;
    this.#stage ??= this.#build(kind, x);
    this.#stage.way += Math.abs(x - this.#stage.x);
    this.#stage.x = x;
    const state = current[row + WaysideSlot.State];
    this.#attend(this.#stage, state === BUSY, moment);
    if (state === BUSY && kind === 'bell_rope')
      this.#pull(this.#stage, current[row + WaysideSlot.Choice]!, moment, step);
    if (state === BUSY && kind === 'everything_they_had')
      this.#dive(this.#stage, current[row + WaysideSlot.Choice]!, moment, step);
    const over = state === OVER;
    this.#fill(this.#stage, state === BUSY ? current[row + WaysideSlot.Choice]! - 1 : -1, moment, step);
    const ending = over ? ENDING[current[row + WaysideSlot.Ending]! - 1]! : null;
    this.#play(this.#stage, ending, (current[row + WaysideSlot.Age]! + moment.frame.alpha) / 10, moment, step);
  }

  /** The camera is there while the beast stands for something, and a dream takes over the sky. */
  #attend({ kind, x, shot }: Stage, busy: boolean, { beastX }: Moment): void {
    this.#scene.omens.dreams = busy && kind === 'dream';
    if (busy || shot < LINGERS_S * 1000) this.#scene.attend(x - beastX);
  }

  /** Somebody pulls the rope: the first answer is to ring it. */
  #pull(stage: Stage, choice: number, { beastX, speed }: Moment, step: number): void {
    if (choice !== 1 || speed > 0) return;
    stage.strikes -= step;
    if (stage.strikes > 0) return;
    stage.strikes = BELL.every;
    this.#noises.toll(stage.x - beastX + BELL.x, BELL.y);
    this.#scene.jolt(0.25);
  }

  /** The first answer is to dive for the lions, and now and then somebody breathes out down there. */
  #dive(stage: Stage, choice: number, { beastX, speed }: Moment, step: number): void {
    if (choice !== 1 || speed > 0) return;
    stage.strikes -= step;
    if (stage.strikes > 0) return;
    stage.strikes = between(...BREATHS.every);
    const at = stage.x - beastX + BREATHS.at;
    this.#bursts.bubbles(at, BREATHS.deep - this.#scene.water.surface(at, true), BREATHS.wide, BREATHS.count);
  }

  destroy(): void {
    this.#clear();
    this.#procession.destroy();
    this.#far.destroy({ children: true });
    this.#near.destroy({ children: true });
    this.#calf.destroy();
    this.#stray.destroy();
  }

  // ----------------------------------------------------------- the scene

  /** `seconds` since it is over, or in whatever state it is. */
  #play(stage: Stage, ending: Ending | null, seconds: number, moment: Moment, step: number): void {
    const { beastX, clock } = moment;
    const { box, body, clip, leaving } = stage;
    const remains = ending ? REMAINS[ending] : 'all';
    const flees = remains === 'leaps';
    const at = stage.x - beastX;
    const away = this.#wander(stage, remains, at, seconds);
    const { left, right } = this.#scene;
    box.visible = at > left - 200 && at + away < right + 200;
    if (ending !== stage.ending) {
      if (ending && FALLS[ending]) body.lose(FALLS[ending]);
      if (seconds > TURNS_S) stage.ending = ending;
      else this.#turn(stage, ending, at, beastX);
    }
    this.#drop(stage, at, step);
    this.#showStray(stage, ending, seconds, moment);
    if (!box.visible) return;
    const up = this.#scene.water.surface(at, true);
    box.position.set(this.#scene.groundX(stage.x), 1 - up - Math.round(this.#shock.lift(at) * 0.4));

    body.view.visible = stage.kind !== 'calf' && remains !== 'nothing';
    const { breath, comes, then = {} } = stage.scenery;
    const last = ending && then[ending] ? stage.pose(then[ending]) : null;
    // Whatever goes on foot takes its steps with the way it covers.
    const time = comes ? (clip!.length * stage.way) / (STEP * clip!.frames.length) : clock;
    if (clip) body.show(frameAt((flees && leaving) || last || clip, time));
    body.view.x = this.#scene.groundX(stage.x + away) - box.x;
    body.view.scale.x = remains === 'along' ? -1 : 1;
    if (breath && !flees) body.bend(0.8 * Math.sin(clock * 0.0011), 0, breath * Math.sin(clock * 0.0031));
    if (ending === 'stag_hunted') this.#shoot(stage, at, step);
    if (remains === 'along') this.#tow(stage, moment);
    const sanded = remains === 'sand' && seconds > SANDED_S.stand;
    if (sanded && seconds < SANDED_S.stand + SANDED_S.blows) this.#blow(stage, at);
    const stayed = remains === 'all' || flees || (remains === 'sand' && !sanded);
    for (const { sprite, figure, pose, dead } of stage.cast) {
      const { after, joins, then = {}, tag } = figure;
      sprite.visible = after ? after === ending : stayed && (!joins || (ending !== null && joins.includes(ending)));
      if (!sprite.visible) continue;
      const clip = pose((ending && then[ending]) || tag);
      sprite.texture = after && dead ? dead : frameAt(clip, clock + 300 * (figure.x & 7));
      sprite.anchor.copyFrom(sprite.texture.defaultAnchor!);
    }
    for (const crow of stage.crows) this.#perch(crow, at, clock, step);
    stage.flies.forEach((fly, i) => {
      const { x, y, reach } = stage.scenery.flies!;
      const time = clock * 0.0021 + i * 2.4;
      fly.position.set(
        Math.round(x + reach * Math.sin(time * 1.3) * Math.cos(time * 0.37 + i)),
        Math.round(y + 10 * Math.sin(time * 2.1 + i) - 5 * Math.cos(time * 0.9)),
      );
    });
    for (const [i, flame] of stage.flames.entries()) {
      flame.visible = ending === 'plague_burnt';
      flame.texture = frameAt(this.#fire, clock + i * 210);
    }
    this.#shine(stage, ending, at + away, clock);
    this.#give(stage, ending, at + away, step);
  }

  /** Units from its place to where it is right now: some come towards us, and some go on their way. */
  #wander(stage: Stage, remains: (typeof REMAINS)[Ending], at: number, seconds: number): number {
    const { comes = 0 } = stage.scenery;
    if (remains === 'leaps') return seconds * LEAPS;
    if (!comes || remains === 'along') return 0;
    const before = stage.away;
    if (remains === 'goes on') {
      if (stage.ending === null) stage.met = seconds > TURNS_S ? 0 : before;
      stage.away = stage.met - seconds * GOES_ON;
    } else stage.away = comes * Math.max(0, at - HALTS);
    stage.way += Math.abs(stage.away - before);
    return stage.away;
  }

  /** The sled is behind a rope now, and he who has pulled it sits on it until the border. */
  #tow(stage: Stage, { beastX, speed }: Moment): void {
    stage.tow ??= new Tow(this.#scene.textures, stage.box);
    const beast = beastX - stage.x;
    stage.tow.update(
      beast,
      beast < TOWED.at + TOWED.slack,
      Math.abs(beast - TOWED.at) < TOWED.slack,
      speed > 0 && stage.way % 14 < 7 ? 1 : 0,
    );
  }

  /** A gust takes the crest of the dune, and whoever stood there. */
  #blow({ cast }: Stage, at: number): void {
    for (const { figure } of cast) {
      this.#effects.sand(at + figure.x, (figure.y ?? 0) - between(0, 14), 34, 3);
      if (Math.random() < 0.3) this.#bursts.dust(at + figure.x, (figure.y ?? 0) - 6, 40, 1);
    }
  }

  /** Nobody feels any wind, but the sails fill, and the shade of the ship reaches as far as us. */
  #fill(stage: Stage, choice: number, { beastX, speed, clock }: Moment, step: number): void {
    const { sails, scenery, ending, body } = stage;
    if (!sails) return;
    const waits = choice === scenery.sails!.choice && speed === 0;
    const full = sails.full > 0;
    // Whoever loads a journey finds them as they were left.
    const lasts = stage.fresh ? 1 : FILLS_S * 1000;
    sails.update(
      waits || ending === scenery.sails!.ending ? 1 : 0,
      stage.fresh ? 1 : step,
      lasts,
      clock,
      this.#scene.calm,
    );
    stage.fresh = false;
    if (sails.full > 0 !== full) body.lose(full ? [] : scenery.sails!.pieces);
    this.#shaded = approach(this.#shaded, waits ? 1 : 0, step / (0.6 * FILLS_S * 1000));
    const { x, half } = SHIP_SHADE;
    const there = this.#shaded > 0 && Math.abs(stage.x - beastX) < 900;
    this.#scene.shade.other = there ? { x: stage.x + x, half, depth: this.#shaded, strips: false } : null;
  }
  /** How far the shade of the ship has come, 0..1. */
  #shaded = 0;

  /** A burnt cart gives light and smoke like a burning village, a smashed shrine neither. */
  #shine({ scenery: { lights = [] } }: Stage, ending: Ending | null, at: number, clock: number): void {
    const flicker = this.#scene.calm ? 1 : 0.88 + 0.08 * Math.sin(clock * 0.013) + 0.06 * Math.sin(clock * 0.0057);
    if (ending === 'plague_burnt') this.#glow.shine(at, -22, 90, 0xff9a3c, 0.8 * flicker);
    if (isSpent(ending)) return;
    for (const { x, y, radius, color, strength } of lights) {
      this.#glow.shine(at + x, y, radius, color, strength * flicker);
    }
  }

  #give(stage: Stage, ending: Ending | null, at: number, step: number): void {
    const { smoke, black, motes } = stage.scenery;
    if (isSpent(ending)) return;
    const burns = ending === 'plague_burnt';
    stage.due += step;
    if ((smoke || burns) && stage.due > 170) {
      stage.due = 0;
      const place = smoke ? smoke[Math.floor(Math.random() * smoke.length)]! : { x: between(-20, 20), y: -40 };
      this.#bursts.smoke(at + place.x, place.y, burns ? 1 : ending === 'village_saved' ? 0.3 : black!);
    }
    stage.motes += step;
    if (!motes || stage.motes < 260) return;
    stage.motes = 0;
    this.#bursts.embers(at + motes.x, motes.y, motes.width, 1);
  }

  /** The moment it is decided. A loaded journey shows only what is left of it. */
  #turn(stage: Stage, ending: Ending | null, at: number, beastX: number): void {
    const before = stage.ending;
    stage.ending = ending;
    if (!ending || before === ending || Math.abs(at) > 700) return;
    switch (ending) {
      case 'shrine_smashed':
        this.#scene.quake(at, 0.8);
        this.#bursts.rubble('rock', at, -30, 40, 34, 190);
        this.#bursts.plume(at, 50, 14, 150);
        break;
      case 'surgeon_joined':
      case 'smith_joined':
      case 'deserters_joined':
      case 'toll_broken':
        this.#effects.dust(at, 2, 70, 16);
        break;
      case 'choir_thawed':
        this.#bursts.rubble('rock', at, -20, 70, 26, 120);
        this.#effects.dust(at, 2, 90, 16);
        break;
      case 'stag_hunted':
        stage.shot = 0;
        break;
      case 'deserters_slain':
      case 'hanged_robbed':
      case 'giant_carved':
      case 'calf_slaughtered':
        for (const offset of [-20, 4, 26]) {
          this.#blood.splash(at + offset, -10, 0.9, offset / 40);
          this.#blood.pool(at + offset, 4, 'large');
        }
        break;
      case 'plague_burnt':
        this.#bursts.sparks(at, -20, 24, 120);
        break;
      case 'horn_blown':
        this.#scene.quake(at, 1.4);
        this.#shock.strike(at, 0.7);
        this.#bursts.gust(at + 40, 80, 14);
        break;
      case 'voices_cried':
        this.#noises.make('cry', at, -30);
        break;
      case 'bell_rung':
        this.#procession.start(beastX);
        break;
      case 'bell_cut':
        stage.falling = this.#cut(stage, FALLS.bell_cut!);
        break;
      case 'dune_stayed':
      case 'dune_waved':
        this.#effects.sand(at + 4, -78, 26, 8);
        break;
      case 'sled_turned':
        this.#effects.dust(at, 2, 80, 14);
        break;
      case 'ship_stripped':
      case 'ship_stirred':
      case 'book_stripped':
      case 'stable_stripped':
        this.#bursts.scraps(at, -30, 60, 9, 130);
        this.#effects.dust(at, 2, 90, 14);
        break;
      case 'ring_burnt':
        this.#bursts.sparks(at, -14, 26, 120);
        this.#bursts.embers(at, -6, 110, 24);
        for (const offset of [-44, -18, 8, 36]) this.#bursts.smoke(at + offset, -8, 1);
        break;
      case 'ring_broken':
      case 'caps_picked':
      case 'beds_stocked':
      case 'table_taken':
        this.#effects.dust(at, 2, 110, 14);
        break;
      case 'ring_closed':
      case 'beds_risen':
      case 'caps_eaten':
      case 'caps_dreamt':
        this.#bursts.spores(at, -24, 60, 40);
        break;
      case 'sunk_raised':
      case 'sunk_given':
        // Up it comes, or down it goes.
        this.#effects.dust(at + BREATHS.at, 2, 60, 18);
        break;
      case 'table_sat':
      case 'beds_treated':
      case 'chair_taken':
      case 'light_fed':
      case 'voices_taken':
      case 'voices_hushed':
      case 'book_finished':
      case 'stable_slept':
      case 'giant_mourned':
      case 'spears_buried':
      case 'dream_shared':
        this.#effects.hearts(at, -40, 90, 6);
        break;
    }
    for (const crow of stage.crows) if (crow.flown < 0) crow.flown = 0;
  }

  /** Two arrows out of our town. It rears, staggers, and its legs fold under it. */
  #shoot(stage: Stage, at: number, step: number): void {
    const { body, arrows, leaving, clip, scenery } = stage;
    const before = stage.shot;
    const now = (stage.shot = before + step);
    const passes = (time: number) => before < time && now >= time;
    arrows.forEach((arrow, i) => {
      const lands = i ? SHOT.second : SHOT.first;
      const part = clamp(1 - (lands - now) / SHOT.first, 0, 1);
      arrow.visible = part > 0;
      const down = FOLDS * clamp((now - SHOT.staggers) / (SHOT.lies - SHOT.staggers), 0, 1) ** 2;
      arrow.position.set(Math.round(-RANGE * (1 - part) + 2 + 9 * i), Math.round(-38 - 7 * i - 30 * (1 - part) + down));
      if (!passes(lands)) return;
      this.#blood.splash(at + 4 + 9 * i, -38 - 7 * i, 0.6, 0.6);
      this.#scene.jolt(0.25);
    });
    const falls = clamp((now - SHOT.staggers) / (SHOT.lies - SHOT.staggers), 0, 1);
    if (now > SHOT.first && now < SHOT.staggers) body.show(leaving!.frames[now < SHOT.rears ? 0 : 3]!);
    else body.show(clip!.frames[falls > 0 ? 1 : 0]!);
    const struggles = now < SHOT.lies ? Math.sin(now * 0.035) * 3 * (1 - falls) : 0;
    const hit = now > SHOT.first;
    // Its last breaths grow weaker.
    const breath = scenery.breath! * Math.sin(now * 0.004) * Math.exp(-Math.max(0, now - SHOT.lies) / 1200);
    body.bend(hit ? 7 * falls + struggles : 0, 0, Number.isFinite(now) ? breath : 0);
    body.sink(FOLDS * falls * falls);
    if (passes(SHOT.lies)) {
      this.#scene.quake(at, 0.4);
      this.#effects.dust(at, 2, 60, 12);
      this.#blood.splash(at, -14, 0.8);
      for (const offset of [-18, 6, 24]) this.#blood.pool(at + offset, 4, 'large');
    }
  }

  /** The pieces of the picture that come loose, as they hung there. */
  #cut({ box, scenery: { art } }: Stage, pieces: readonly Piece[]): Stage['falling'] {
    const { source, frame } = this.#scene.textures.one(art);
    const loose = box.addChild(new Container());
    for (const [left, top, right, bottom] of pieces) {
      const cut = new Rectangle(frame.x + left, frame.y + top, right - left, bottom - top);
      loose.addChild(new Sprite(new Texture({ source, frame: cut }))).position.set(left - art.at[0], top - art.at[1]);
    }
    return { box: loose, ms: 0 };
  }

  /** Down it comes, and everybody within a mile hears where it lands. */
  #drop(stage: Stage, at: number, step: number): void {
    const { falling } = stage;
    if (!falling) return;
    falling.ms += step;
    falling.box.y = Math.round((GRAVITY / 2) * (falling.ms / 1000) ** 2);
    if (falling.box.y < BELL.falls) return;
    falling.box.destroy({ children: true, texture: true });
    stage.falling = null;
    this.#scene.freeze(60);
    this.#scene.quake(at, 1.5);
    this.#shock.strike(at, 0.7);
    this.#bursts.rubble('rock', at, -6, 60, 30, 240);
    this.#bursts.plume(at, 70, 16, 170);
    this.#noises.toll(at, -10);
  }

  #perch(crow: Crow, at: number, clock: number, step: number): void {
    const { sprite, x, y } = crow;
    if (crow.flown < 0 && at + x < FRIGHT && at + x > -200) crow.flown = 0;
    if (crow.flown < 0) {
      sprite.texture = frameAt(this.#crowSits, clock + x * 130);
      return;
    }
    crow.flown += step;
    const part = crow.flown / FLIGHT_MS;
    sprite.visible = part < 1;
    sprite.texture = frameAt(this.#crowFly, clock + x * 20);
    // Up and away over the beast.
    sprite.scale.x = -1;
    sprite.position.set(Math.round(x - 210 * part * part - 20 * part), Math.round(y - 230 * part));
  }

  // -------------------------------------------------------------- the calf

  /** Before it is adopted, and what becomes of it if it is not. */
  #showStray(stage: Stage, ending: Ending | null, seconds: number, { clock }: Moment): void {
    const { sprite } = this.#stray;
    sprite.visible = stage.kind === 'calf' && ending !== 'calf_fed';
    if (!sprite.visible) return;
    const flees = ending === 'calf_chased';
    const x = stage.x + (flees ? seconds * CALF_FLEES : 0);
    this.#stray.pose(ending === 'calf_slaughtered' ? 'lie' : flees ? 'walk' : 'stand', x, clock);
    sprite.position.set(this.#scene.groundX(x), 0);
    // It looks at us until it runs.
    sprite.scale.x = flees ? 1 : -1;
  }

  /** The adopted one trots under the belly of ours. */
  #walkAlong(moment: Moment, step: number): void {
    const { frame, beastX, clock } = moment;
    const { current, previous, alpha } = frame;
    const { sprite } = this.#calf;
    const near = this.#calfNear;
    near.visible = sprite.visible = current[Head.CompanionsLen]! > 0;
    if (!sprite.visible) {
      this.#mourned = false;
      this.#calfHere = 1;
      return;
    }
    const row = current[Head.CompanionsAt]!;
    const to = current[row + CompanionSlot.X]!;
    const from = previous[Head.CompanionsLen]! > 0 ? previous[previous[Head.CompanionsAt]! + CompanionSlot.X]! : to;
    const x = lerp(from, to, alpha) / 1000;
    const act = COMPANION_ACT[current[row + CompanionSlot.Act]!]!;
    this.#calf.pose(act, x, clock);
    sprite.position.set(this.#scene.groundX(x), Math.round(-this.#shock.lift(x - beastX) * 0.5));
    sprite.scale.x = current[row + CompanionSlot.Dir]! < 0 ? -1 : 1;
    this.#calfHere = approach(this.#calfHere, x - beastX > CALF_NEAR ? 0 : 1, step / CALF_STEPS);
    near.texture = sprite.texture;
    near.position.copyFrom(sprite.position);
    near.scale.x = sprite.scale.x;
    near.alpha = this.#calfHere;
    if (act === 'lie') {
      if (!this.#mourned) this.#blood.pool(x - beastX, 4, 'large');
      this.#mourned = true;
      return;
    }
    this.#hearts -= step;
    if (this.#hearts > 0 || Math.abs(x - beastX) > 300) return;
    this.#hearts = HEART_MS * between(0.7, 1.5);
    this.#effects.hearts(x - beastX + 34 * sprite.scale.x, -76, 16, 2);
  }

  // ------------------------------------------------------------ setting up

  #build(kind: Encounter, x: number): Stage {
    const { textures } = this.#scene;
    const scenery = SCENERY[kind];
    const box = (scenery.near ? this.#near : this.#far).addChild(new Container());
    const clip = scenery.tag ? clipOf(textures, scenery.art, scenery.tag) : null;
    const body = new Bent(clip ? clip.frames[0]! : textures.one(scenery.art));
    box.addChild(body.view);
    const sails = scenery.sails ? new Sails(textures, scenery.art, scenery.sails.pieces) : null;
    if (sails) box.addChild(sails.view);
    const flames = scenery.art === art.plagueCart ? [-20, 2, 18] : [];
    return {
      kind,
      x,
      scenery,
      box,
      body,
      clip,
      leaving: scenery.leaves ? clipOf(textures, scenery.art, scenery.leaves) : null,
      cast: (scenery.cast ?? []).map((figure) => this.#enter(figure, box)),
      crows: (scenery.crows ?? []).map((place) => {
        const sprite = box.addChild(new Sprite(this.#crowSits.frames[0]));
        sprite.anchor.set(0.5, 1);
        sprite.position.set(place.x, place.y);
        sprite.scale.x = scatter(place.x) < 0.5 ? -1 : 1;
        return { sprite, x: place.x, y: place.y, flown: -1 };
      }),
      flies: Array.from({ length: scenery.flies ? FLIES : 0 }, () => {
        const fly = box.addChild(new Sprite(Texture.WHITE));
        fly.tint = 0x231a2b;
        return fly;
      }),
      flames: flames.map((offset) => {
        const flame = box.addChild(new Sprite({ texture: this.#fire.frames[0]!, visible: false }));
        flame.anchor.set(0.5, 1);
        flame.position.set(offset, -8 - Math.abs(offset) / 4);
        return flame;
      }),
      arrows: Array.from({ length: kind === 'stag' ? 2 : 0 }, () => {
        const arrow = box.addChild(new Sprite({ texture: textures.one(foes.arrow), visible: false }));
        arrow.anchor.set(1, 0.5);
        return arrow;
      }),
      shot: Infinity,
      ending: null,
      due: 0,
      motes: 0,
      strikes: 0,
      falling: null,
      way: 0,
      sails,
      tow: null,
      away: 0,
      met: 0,
      fresh: true,
      pose: posesOf(textures, scenery.art),
    };
  }

  #enter(figure: Figure, box: Container): Actor {
    const { textures } = this.#scene;
    const clan = (foes as Readonly<Record<string, SpriteSpec>>)[figure.who];
    const dead = figure.ours ? this.#dead() : null;
    const ours = dead && outfitOf(dead.trade ? 1 + JOB.indexOf(dead.trade) : 0, dead.look);
    const everyday = ours?.daily ?? clan ?? clothes[figure.who]!;
    const grim = ours?.woe ?? clan ?? woe[figure.who]!;
    const [daily, other] = [posesOf(textures, everyday), posesOf(textures, grim)];
    const pose = (tag: string) => (tag in everyday.tags! ? daily : other)(tag);
    const sprite = box.addChild(new Sprite(pose(figure.tag).frames[0]));
    sprite.position.set(figure.x, figure.y ?? 3);
    sprite.scale.x = figure.dir;
    return { figure, sprite, pose, dead: textures.tag(grim, 'dead')[0]! };
  }

  #clear(): void {
    this.#scene.omens.dreams = false;
    this.#scene.shade.other = null;
    this.#shaded = 0;
    this.#stage?.box.destroy({ children: true });
    this.#stage = null;
    this.#stray.sprite.visible = false;
  }
}

/** World position of what stands there, between two ticks: some of it moves. */
function placeOf({ frame: { current, previous, alpha } }: Moment): number {
  const to = current[current[Head.WaysideAt]! + WaysideSlot.X]!;
  const from = previous[Head.WaysideLen]! > 0 ? previous[previous[Head.WaysideAt]! + WaysideSlot.X]! : to;
  return (Math.abs(to - from) > 1000 * JUMPS ? to : lerp(from, to, alpha)) / 1000;
}

/** The animations of a picture, each cut only once. One without the tag stands still. */
function posesOf(textures: TextureStore, spec: SpriteSpec): (tag: string) => Clip {
  const clips = new Map<string, Clip>();
  return (tag) => {
    let clip = clips.get(tag);
    if (!clip) {
      const [first] = Object.keys(spec.tags ?? {});
      const known = clipOf(textures, spec, tag in (spec.tags ?? {}) ? tag : first!);
      clip = tag in (spec.tags ?? {}) ? known : { ...known, frames: [known.frames[0]!], ends: [known.length] };
      clips.set(tag, clip);
    }
    return clip;
  };
}
