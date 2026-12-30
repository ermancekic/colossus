/** The beast with the town on its back: puts the parts together and moves them. */
import { Container, RenderTexture, Sprite, Texture, type Renderer } from 'pixi.js';
import { BEAST_JOINTS, beast as art, red, type SpriteSpec, war } from '../../assets/manifest';
import { Head, STOMP_HITS } from '../../generated/layout';
import type { Event, Hud } from '../../generated/types';
import { onGround, type Camera } from '../camera';
import { tints } from '../land/dusk';
import type { Breath } from '../light/breath';
import type { Shade } from '../light/shade';
import type { WeatherView } from '../light/weather';
import { clamp, lerp, mixColor, smoothstep, TAU } from '../math';
import { Skin } from '../red/skin';
import type { Tide } from '../red/tide';
import type { Back, BeastPose, Moment, Point, TextureStore } from '../scene';
import { Acting, type ActName } from './acts';
import { Dust } from './dust';
import type { Freezing } from './freezing';
import { Fur } from './fur';
import { Gait, type Foot } from './gait';
import { IceCoat, IceFloor } from './ice';
import { Leg } from './leg';
import { Part } from './part';
import { Pebbles } from './pebbles';
import { Settling } from './settling';
import { Shadows } from './shadows';
import { Spring } from './spring';
import { Temper, type Face } from './temper';
import { Trunk, type Strain } from './trunk';

/** Size of the beast's own 1x picture and where its centre on the ground lies in it. */
const WIDTH = 620;
const HEIGHT = 384;
const ORIGIN_X = 276;
const ORIGIN_Y = 344;

const [CENTER_X, CENTER_Y] = BEAST_JOINTS.backCenter;
/** From the trunk's canvas to units from the beast's centre on the ground. */
const LEFT = -CENTER_X;
const TOP = -CENTER_Y - BEAST_JOINTS.backHeight;

/** Near feet stand a little closer to the viewer than the walking line, far ones behind it. */
const NEAR_Y = 3;
/** Units above the road at which the shade on a leg is taken from. */
const HIGH_KNEE = 50;
const FAR_Y = -4;
const FAR_TINT = 0x8f7d99;

const DEGREE = Math.PI / 180;
/** Rows of water from which on it lifts its head, and at which it holds it as high as it can. */
const AFLOAT = { from: 55, to: 112, neck: -40 * DEGREE, head: -14 * DEGREE } as const;

/** Milliseconds from the command to stomp until the forelegs hit the ground; `Head.Stomp` counts from 1. */
const STOMP_LANDS = (STOMP_HITS - 1) * 100;
const STOMP_RISES = 380;
/** Pixels the forefeet are lifted and thrown forward at the top. */
const REAR_LIFT = 40;
const REAR_REACH = 16;
/**
 * All that is left of a stomp while it lies there worn out: the shoulders heave a
 * little, and one hoof shoots out from under the fur. Pixels, and part of a full rise.
 */
const KICK = { reach: 66, lift: 13, heave: 0.35 } as const;
/** In a lunge the feet follow the body by this part of the way, and are lifted this high in the middle of it. */
const LUNGE_STEP = { fore: 0.72, hind: 0.4, lift: 11 } as const;
/**
 * A wounded beast spares the near foreleg: it comes down harder on the other
 * one, in pixels per second, and its head sinks with that and rises again.
 */
const LIMP = { falls: 82, nods: 5 * DEGREE } as const;
/** How low neck and head can hang, and the part of that which is left when it lies on its belly. */
const NECK_LOWEST = 58 * DEGREE;
const HEAD_LOWEST = 62 * DEGREE;
const LYING_REACH = 0.5;
/** Pixels the neck stretches to look over the houses. */
const LOOKS_BACK = 18;
/** Where the forefeet stand, from the centre. */
const FORE_FEET = 118;
/** How much harder it hits the ground than the heaviest step. */
const STOMP_FORCE = 1.7;

/** Radians by which a full wind turns its ear and lifts its tail. */
const EAR_BLOWN = 0.55;
const TAIL_BLOWN = 38 * DEGREE;
const SPRAY = 0xa9c0cc;

/** Units from the centre over which the ice takes the neck, and the head. */
const STIFFENS = { neck: [128, 214], head: [196, 300] } as const;
/** Rows of a leg up to which it freezes, how many units before the hip it begins, and how much of that is only rime. */
const LEG_ICE = { up: 124, before: 34, over: 70, rime: 0.55 } as const;

/** On the head's canvas: where the tear comes from and how far it gets, and its colors. */
const TEAR = { from: [73, 66], to: [77, 87], drop: 0xf4fbff, trail: 0xa9d2ea } as const;

/** The light on a beast that has died, and the time it takes to get there. */
const COLD_TINT = 0x93a3c4;
const COOLING_MS = 9000;

type Faces = Readonly<Record<Face | 'blink', readonly Texture[]>>;
type Joint = readonly [number, number];
interface Movable {
  x: number;
  y: number;
}

export class Beast implements Back, BeastPose {
  /** In screen pixels around the beast's centre on the ground. */
  readonly view = new Container();
  readonly town = new Container({ label: 'town' });
  readonly aboveTown = new Container({ label: 'above town' });
  readonly horn = { x: 0, y: 0 };
  readonly nose = { x: 0, y: 0 };
  readonly mouth = { x: 0, y: 0 };
  /** Strength of a jolt since the last picture, 0..1. */
  impact = 0;
  readonly footfall = { x: 0, force: 0, count: 0 };

  readonly #body = picture();
  readonly #shadows: Shadows;
  readonly #dust: Dust;
  readonly #pebbles = new Pebbles();
  readonly #settling: Settling;
  readonly #crown: readonly Movable[] = CROWN.map(() => ({ x: 0, y: 0 }));
  /** How much warmth has gone out of it, 0..1; -1 before the first picture. */
  #cooled = -1;
  /** The color of each leg in the sun. */
  readonly #legTints: number[] = [];

  readonly #gait: Gait;
  readonly #trunk = new Trunk();
  readonly #temper = new Temper();
  readonly #acting: Acting;
  readonly #tide: Tide;
  readonly #breath: Breath;
  readonly #weather: WeatherView;
  readonly #shade: Shade;
  readonly #freezing: Freezing;
  readonly #ice: IceCoat;
  readonly #floor: IceFloor;
  readonly #tear = { trail: new Sprite(Texture.WHITE), drop: new Sprite(Texture.WHITE) };
  readonly #skin: Skin;
  /** Everything that takes on the color of the coat, but for the legs. Head, neck and ear have pictures of their own. */
  readonly #coat: readonly Container[];
  readonly #strain: Strain;
  readonly #legs: readonly Leg[];
  readonly #neck: Part;
  readonly #head: Part;
  readonly #ear: Part;
  readonly #tail: Part;
  readonly #tuft: Part;
  readonly #faces: Faces;
  readonly #redFaces: Faces;
  readonly #redNeck: Texture;
  readonly #redEar: Texture;
  readonly #chewTimes: readonly number[];

  readonly #neckTurn = new Spring(0, 0.75, 0.75);
  readonly #headTurn = new Spring(0, 1.05, 0.62);
  readonly #earTurn = new Spring(0, 3.2, 0.3);
  readonly #tailTurn = new Spring(0, 0.8, 0.35);
  readonly #tuftTurn = new Spring(0, 1.1, 0.3);
  readonly #eye = { x: 0, y: 0 };
  readonly #headAt = { x: 0, y: 0 };
  #lag = 0;
  #clock = -1;
  /** Milliseconds since the forelegs rose for a stomp, 0 while they do not. */
  #rearing = 0;

  constructor(textures: TextureStore, moment: Moment, { tide, breath, weather, shade, freezing }: Surroundings) {
    this.#tide = tide;
    this.#breath = breath;
    this.#weather = weather;
    this.#shade = shade;
    this.#freezing = freezing;
    this.#acting = new Acting(textures);
    this.#gait = new Gait(
      {
        hindNear: BEAST_JOINTS.hindNear[0] + LEFT,
        foreNear: BEAST_JOINTS.foreNear[0] + LEFT,
        hindFar: BEAST_JOINTS.hindFar[0] + LEFT,
        foreFar: BEAST_JOINTS.foreFar[0] + LEFT,
      },
      moment.beastX,
    );
    this.#strain = {
      gait: this.#gait,
      speed: 0,
      lying: false,
      bow: 0,
      lean: 0,
      load: 0,
      breathRate: 0,
      breathDepth: 0,
      tremble: 0,
      shake: 0,
      rear: 0,
      thrust: 0,
      slump: 0,
      wind: 0,
      ice: -Infinity,
      calm: false,
    };

    // ----------------------------------------------------------- pieces
    const { shift, furShift, hang } = this.#trunk;
    const blanketCorner: Joint = [
      BEAST_JOINTS.blanket[0] - art.blanket.at[0],
      BEAST_JOINTS.blanket[1] - art.blanket.at[1],
    ];
    const fur = (spec: SpriteSpec, corner: Joint, loose: number, late: boolean) => {
      const piece = new Fur(textures.one(spec), corner, loose, late ? furShift : shift, hang);
      piece.view.position.set(corner[0] + LEFT, corner[1] + TOP);
      return piece;
    };
    this.#skin = new Skin(textures, fur);
    const torso = fur(art.torso, [0, 0], 0.25, false).view;
    const fringe = fur(art.fringe, BEAST_JOINTS.fringe, 1, true).view;
    // The moss at its upper edge has to stay the color of the moss around it.
    const blanket = fur(art.blanket, blanketCorner, 0.5, true).view;
    const ridge = fur(art.ridge, BEAST_JOINTS.ridge, 0, false).view;
    this.#neck = new Part(textures.one(art.neck), art.neck.at, 0.75);
    this.#head = new Part(textures.one(art.head), art.head.at);
    this.#ear = new Part(textures.one(art.ear), art.ear.at);
    this.#tail = new Part(textures.one(art.tail), art.tail.at);
    this.#tuft = new Part(textures.one(art.tuft), art.tuft.at);
    this.#faces = facesOf(textures, art.head, war.headFight);
    this.#redFaces = facesOf(textures, red.head, war.headFightRed);
    this.#redNeck = textures.one(red.neck);
    this.#redEar = textures.one(red.ear);
    this.#chewTimes = textures.times(art.head, 'chew');

    this.#body.root.addChild(
      this.#tail.view,
      this.#tuft.view,
      torso,
      this.#skin.marks.view,
      this.#neck.view,
      this.#head.view,
      this.#ear.view,
      this.town,
      fringe,
      this.#skin.fringe.view,
      blanket,
      this.#skin.blanket.view,
      ridge,
      this.#tear.trail,
      this.#tear.drop,
      this.aboveTown,
    );
    this.#tear.trail.tint = TEAR.trail;
    this.#tear.drop.tint = TEAR.drop;
    this.#settling = new Settling(textures);
    // It lies over the whole town, too.
    this.#body.root.addChild(this.#settling.view, shade.coat(ORIGIN_X, ORIGIN_Y, WIDTH, HEIGHT));

    // ------------------------------------------------------------- legs
    // All legs come out from under the fur, so they stay behind the trunk.
    const legs = new Container();
    const fore = {
      hip: art.foreUpper.at,
      knee: BEAST_JOINTS.kneeFore,
      ankle: art.foreLower.at,
      sole: BEAST_JOINTS.sole,
    };
    const hind = {
      hip: art.hindUpper.at,
      knee: BEAST_JOINTS.kneeHind,
      ankle: art.hindLower.at,
      sole: BEAST_JOINTS.sole,
    };
    this.#legs = this.#gait.feet.map((foot) => {
      const leg = foot.fore
        ? new Leg(textures.one(art.foreUpper), textures.one(art.foreLower), fore, 1)
        : new Leg(textures.one(art.hindUpper), textures.one(art.hindLower), hind, -1);
      if (foot.near) legs.addChild(leg.view);
      else legs.addChildAt(leg.view, 0);
      return leg;
    });
    this.#coat = [torso, fringe, ridge, blanket, this.#skin.blanket.view, this.#tail.view, this.#tuft.view];

    this.#shadows = new Shadows();
    this.#dust = new Dust(textures);
    this.#ice = new IceCoat(this.#body.sprite.texture.source, [ORIGIN_X, ORIGIN_Y], [WIDTH, HEIGHT]);
    this.#floor = new IceFloor(textures.one(art.torso).source);
    this.view.addChild(
      this.#shadows.view,
      this.#floor.behind,
      legs,
      this.#body.sprite,
      this.#ice.view,
      this.#floor.before,
      this.#dust.view,
      this.#pebbles.view,
    );

    this.#think(moment, 0, null);
    this.#trunk.start(this.#strain);
    this.#neckTurn.value = this.#temper.neck;
    this.#headTurn.value = this.#temper.head;
  }

  fit(camera: Camera): void {
    const { zoom } = camera;
    const { behind, before } = this.#floor;
    const pieces = [this.#shadows.view, this.#body.sprite, this.#ice.view, behind, before];
    for (const child of [...pieces, this.#dust.view, this.#pebbles.view]) child.scale.set(zoom);
    this.#body.sprite.position.y = -ORIGIN_Y * zoom;
    for (const leg of this.#legs) leg.zoom(zoom);
    this.#zoom = zoom;
  }
  #zoom = 1;

  hear = (events: readonly Event[]): void => {
    for (const event of events) this.#temper.hear(event);
  };

  onPerform: (act: ActName) => void = () => {};
  perform(act: ActName, power?: number): void {
    this.onPerform(act);
    this.#acting.start(act, power);
    if (act === 'hurt') this.#trunk.fore.kick(-34);
  }

  /** While it looks back over the town, its head is in front of the houses. */
  #turnHead(facing: number): void {
    this.#head.face(facing);
    this.#ear.face(facing);
    this.#facing = facing;
    const back = facing < 1;
    if (back === this.#looksBack) return;
    this.#looksBack = back;
    const { root } = this.#body;
    const front = back ? this.aboveTown : this.town;
    for (const { view } of [this.#head, this.#ear]) {
      root.removeChild(view);
      root.addChildAt(view, root.getChildIndex(front));
    }
  }
  #facing = 1;
  #looksBack = false;

  // ------------------------------------------------------------- for the town

  get lag(): number {
    return this.#lag;
  }

  /** All of it but the legs, for whatever turns it upside down. */
  get picture() {
    return { texture: this.#body.sprite.texture, x: ORIGIN_X, y: ORIGIN_Y };
  }

  /** Where its hooves are, units from its centre. */
  readonly hooves: [number, number, number, number] = [0, 0, 0, 0];
  /** So many rows of water stand above the road, 0 where it is dry: no dust flies, no shadow falls, and in a deep it holds up its head. */
  set wades(rows: number) {
    for (const view of [this.#dust.view, this.#pebbles.view, this.#shadows.view]) view.visible = rows === 0;
    this.#depth = smoothstep(AFLOAT.from, AFLOAT.to, rows);
  }
  /** 1 in a deep, where only its head and its back are above the water. */
  #depth = 0;

  get asleep(): boolean {
    return this.#temper.asleep;
  }

  /** On its belly, with the head on the road. */
  get lies(): boolean {
    return this.#strain.lying;
  }

  get strides(): number {
    return this.#gait.phase;
  }

  get thrust(): number {
    return this.#thrust;
  }
  #thrust = 0;

  surface = (x: number): number => this.#trunk.surface(x);

  partAt(x: number, y: number): 'head' | 'body' | null {
    const dx = x - this.#headAt.x;
    const dy = y - this.#headAt.y;
    const cos = Math.cos(this.#headTurn.value);
    const sin = Math.sin(this.#headTurn.value);
    const onHeadX = dx * cos + dy * sin + art.head.at[0];
    const onHeadY = dy * cos - dx * sin + art.head.at[1];
    if (onHeadX > 10 && onHeadX < 122 && onHeadY > 16 && onHeadY < 104) return 'head';
    if (x > LEFT + 12 && x < -LEFT - 4 && y > this.surface(x) && y < 0) return 'body';
    return null;
  }

  // ---------------------------------------------------------------- movement

  update(moment: Moment, mouse: Point | null, calm: boolean, { beast, alerts, deeds, war }: Hud): void {
    this.#temper.wronged = beast.causes.some(({ cause, weight }) => cause === 'cruelty' && weight < 0);
    this.#temper.enraged = alerts.some(({ code }) => code === 'beast_angry');
    this.#temper.appalled = deeds.offering !== null || war.fires > 0;
    // The animation clock already runs faster at 2x and 3x and stands still while paused.
    const ms = this.#clock < 0 ? 0 : moment.clock - this.#clock;
    this.#clock = moment.clock;
    this.#strain.calm = calm;
    this.impact = 0;

    this.#gait.update(moment.beastX, moment.speed, ms);
    this.#feelCold();
    this.#think(moment, ms, mouse);
    this.#acting.update(ms);
    this.#lunge(moment.beastX, calm);
    this.#rear(moment);
    this.#trunk.update(this.#strain, ms);
    this.#land(moment);
    this.#moveHead(ms);
    this.#moveTail(this.#breath.slows(ms));
    this.#moveLegs(moment.beastX);
    this.#shadows.update(this.#gait.feet, moment.beastX, this.#zoom, this.#trunk.hind.sunk);
    this.#gait.feet.forEach((foot, i) => (this.hooves[i] = Math.round(foot.x - moment.beastX)));
    this.#dust.update(moment.beastX, ms, this.#zoom);
    this.#pebbles.update(moment.beastX, ms, this.#zoom);
    this.#fade(moment);
    this.#freeze(moment, calm);
    const sway = moment.frame.current[Head.Sway]! / 1000;
    this.#lag = calm ? 0 : this.#trunk.lag(sway);
  }

  /** The ice bites, or it is the end. */
  #feelCold(): void {
    const { cues, age, throes } = this.#freezing;
    this.#temper.throes = throes;
    if (age < 0) {
      if (cues.includes('bites') && !this.#acting.busy && this.#rearing === 0) this.perform('cry');
      return;
    }
    if (!cues.includes('grips')) return;
    this.#acting.stop();
    this.#trunk.fore.kick(-60);
  }

  /** Draws the ice as far as it has come. */
  #freeze(moment: Moment, calm: boolean): void {
    const { front, solid, sheen, cues } = this.#freezing;
    this.#ice.update(front, solid, calm ? 0 : moment.clock, calm ? null : sheen);
    this.#floor.update(front, solid);
    this.#weep();
    if (!cues.includes('slams')) return;
    // It comes down on its forelegs again, and has not got free.
    this.#trunk.fore.kick(110);
    for (const { fore, x } of this.#gait.feet) if (fore) this.#dust.step(x, NEAR_Y, 8, 60);
    this.footfall.x = moment.beastX + FORE_FEET;
    this.footfall.force = 1.2;
    this.footfall.count++;
    this.impact = 0.9;
  }

  #weep(): void {
    const { tear } = this.#freezing;
    const { trail, drop } = this.#tear;
    trail.visible = drop.visible = tear > 0;
    if (tear === 0) return;
    const { from, to } = TEAR;
    this.#onHead(EAR, from);
    this.#onHead(TUFT, [lerp(from[0], to[0], tear), lerp(from[1], to[1], tear)]);
    trail.position.set(Math.round(EAR.x), Math.round(EAR.y));
    trail.setSize(1, Math.max(1, Math.round(TUFT.y - EAR.y)));
    drop.position.set(Math.round(TUFT.x), Math.round(TUFT.y));
    drop.setSize(2, 3);
  }

  /** When it has died, the warmth goes out of it, and what falls from the sky stays on it. */
  #fade(moment: Moment): void {
    const { motion, motionAge, throes } = this.#temper;
    const age = motion === 'dead' ? motionAge : 0;
    // The ice has a color of its own.
    const gone = throes ? 0 : smoothstep(0, COOLING_MS, age);
    this.#dye(gone);
    this.#dust.view.tint = this.#pebbles.view.tint = tints.dust;
    // On a wet road no dust rises. What is left is spray.
    const wet = this.#weather.wet.from < 0 ? this.#weather.wet.amount : 0;
    if (wet > 0) this.#dust.view.tint = mixColor(tints.dust, SPRAY, Math.min(1, 2 * wet));
    this.#dust.view.alpha = 1 - 0.55 * wet;
    if (age > 0) this.#crown.forEach((spot, i) => this.#onHead(spot, CROWN[i]!));
    this.#settling.update(age, moment.frame.current[Head.Cold]! > 200, this.surface, this.#crown);
  }

  #think(moment: Moment, ms: number, mouse: Point | null): void {
    const { current } = moment.frame;
    const temper = this.#temper;
    const strain = this.#strain;
    temper.update(moment, ms, this.#eye, mouse);
    strain.speed = moment.speed;
    // In a deep the water carries it.
    strain.lying = temper.lying && this.#depth < 0.5;
    strain.bow = temper.bow;
    strain.lean = current[Head.Lean]! / 1000;
    strain.load = current[Head.Load]! / 1000;
    // It holds its breath as well.
    strain.breathRate = this.#breath.slows(temper.breathRate);
    strain.breathDepth = temper.breathDepth;
    strain.tremble = temper.tremble;
    strain.shake = temper.shake;
    strain.slump = temper.motion === 'dead' && !temper.throes ? smoothstep(1800, 6000, temper.motionAge) : 0;
    strain.ice = temper.throes ? this.#freezing.front : -Infinity;
    strain.wind = this.#breath.slows(this.#weather.blows(0));
  }

  /** The coat darkens as the Red Way takes hold of the beast, and pales when it is dead. */
  #dye(cooled: number): void {
    const before = this.#skin.tint;
    this.#skin.update(this.#tide);
    const { tint } = this.#skin;
    if (tint === before && cooled === this.#cooled) return;
    this.#cooled = cooled;
    for (const piece of this.#coat) piece.tint = tint;
    this.#body.sprite.tint = mixColor(0xffffff, COLD_TINT, cooled);
    this.#gait.feet.forEach(({ near }, i) => {
      const own = near ? tint : through(FAR_TINT, tint);
      this.#legTints[i] = mixColor(own, COLD_TINT, cooled);
    });
  }

  /** Throws its whole weight forward, and the town with it. */
  #lunge(beastX: number, calm: boolean): void {
    const strain = this.#strain;
    const before = strain.thrust;
    strain.thrust = this.#acting.thrust * (calm ? 0.5 : 1);
    this.#thrust = Math.round(strain.thrust);
    this.#body.sprite.position.x = (this.#thrust - ORIGIN_X) * this.#zoom;
    const plunges = strain.thrust > 0 && strain.thrust > before;
    // The forefeet come down where it has thrown itself.
    if (this.#plunging && !plunges) this.#dust.step(beastX + FORE_FEET + strain.thrust, NEAR_Y, 9, 70);
    this.#plunging = plunges;
  }
  #plunging = false;

  /** Both forelegs go up, hang in the air for a moment and come down with all the weight. */
  #rear({ frame: { current, alpha }, beastX }: Moment): void {
    const before = this.#rearing;
    const stomp = current[Head.Stomp]!;
    // Not a tick late, as positions are: whoever is hit goes down in this very moment.
    this.#rearing = stomp === 0 ? 0 : (stomp - 1 + alpha) * 100;
    const fall = clamp((this.#rearing - STOMP_RISES - 40) / (STOMP_LANDS - STOMP_RISES - 40), 0, 1);
    const kicks = this.#temper.motion === 'exhausted';
    this.#strain.rear = smoothstep(0, STOMP_RISES, this.#rearing) * (1 - fall * fall) * (kicks ? KICK.heave : 1);
    if (this.#temper.throes) this.#strain.rear = this.#temper.throes.rear;
    const drawn = smoothstep(STOMP_LANDS + 140, STOMP_LANDS + 560, this.#rearing);
    this.#kick = kicks ? smoothstep(STOMP_RISES, STOMP_LANDS, this.#rearing) * (1 - drawn) : 0;
    if (this.#rearing < STOMP_LANDS || before >= STOMP_LANDS || before === 0) return;
    if (kicks) {
      this.#dust.step(beastX + FORE_FEET + KICK.reach / 2, NEAR_Y, 9, 70);
      this.impact = 0.4;
      return;
    }
    this.#trunk.fore.kick(95);
    for (const { fore, x } of this.#gait.feet) if (fore) this.#dust.step(x + REAR_REACH, NEAR_Y, 8, 60);
    this.#dust.belly(beastX + 100);
    this.footfall.x = beastX + FORE_FEET;
    this.footfall.force = STOMP_FORCE;
    this.footfall.count++;
    this.impact = 1;
  }

  /** How far the hoof is out in a kick, 0..1. */
  #kick = 0;

  /** Every footfall is felt: in the body, in the dust and a little in the picture. */
  #land(moment: Moment): void {
    const { speed, beastX } = moment;
    const { hind, fore } = this.#trunk;
    for (const foot of this.#gait.feet) {
      if (!foot.landed || this.#strain.lying) continue;
      // It lets itself down hard on the leg that does not hurt.
      const spares = this.#temper.limps && foot.fore && !foot.near;
      (foot.fore ? fore : hind).kick(14 + 0.5 * speed + (spares ? LIMP.falls : 0));
      this.footfall.x = foot.x;
      this.footfall.force = clamp(0.3 + speed / 45, 0, 1);
      this.footfall.count++;
      const y = foot.near ? NEAR_Y : FAR_Y;
      if (foot.near) this.#dust.stomp(foot.x, y, speed);
      else this.#dust.step(foot.x, y, 5, speed);
      this.#pebbles.step(foot.x, y, speed);
      this.impact = Math.max(this.impact, 0.1 + 0.008 * speed);
    }
    this.#thud(hind.thud, beastX - 100);
    this.#thud(fore.thud, beastX + 100);
  }

  /** The belly comes down on the ground. */
  #thud(velocity: number, x: number): void {
    if (velocity < 12) return;
    this.impact = Math.max(this.impact, clamp(velocity / 90, 0, 1));
    if (velocity > 40) this.#dust.belly(x);
  }

  #moveHead(ms: number): void {
    const temper = this.#temper;
    const { phase, vigor } = this.#gait;
    const whip = this.#strain.shake * (this.#strain.calm ? 0.3 : 1);
    const wave = this.#trunk.whip;
    // The head goes down as each fore foot takes the weight, the skull a moment later.
    const nod = Math.cos(TAU * 2 * (phase - 0.32));
    const nodLate = Math.cos(TAU * 2 * (phase - 0.4));
    const limp = temper.limps ? LIMP.nods * vigor * Math.cos(TAU * (phase - 0.82)) : 0;
    const acting = this.#acting;
    const { rear } = this.#strain;
    const neckGoal =
      lerp(temper.neck, AFLOAT.neck, this.#depth) +
      acting.neck -
      12 * DEGREE * rear +
      3.6 * DEGREE * vigor * nod +
      limp +
      13 * DEGREE * whip * Math.sin(wave + 1);
    const headGoal =
      lerp(temper.head, AFLOAT.head, this.#depth) +
      acting.head -
      9 * DEGREE * rear -
      2.4 * DEGREE * vigor * nodLate +
      24 * DEGREE * whip * Math.sin(wave + 0.2);
    // Whatever it does with its head while it lies there, the muzzle stays above the ground.
    const lowest = acting.busy && this.#strain.lying ? LYING_REACH : 1;
    const hasty = whip > 0 || rear > 0 || acting.busy || temper.throes ? ms * 4 : ms;
    // The stiffer they are, the less they still get to where they want to be.
    const [neckGives, headGives] = [this.#gives(STIFFENS.neck), this.#gives(STIFFENS.head)];
    this.#neckTurn.follow(Math.min(neckGoal, NECK_LOWEST * lowest), hasty * neckGives);
    this.#headTurn.follow(Math.min(headGoal, HEAD_LOWEST * lowest), hasty * headGives);

    this.#turnHead(acting.facing);
    const neck = this.#neckTurn.value;
    const head = this.#headTurn.value;
    const [neckX, neckY] = BEAST_JOINTS.neck;
    const baseX = neckX + LEFT;
    const baseY = neckY + TOP + this.#trunk.height(baseX) - (LOOKS_BACK * (1 - acting.facing)) / 2;
    place(this.#neck, baseX, baseY);
    this.#neck.turn(neck);
    reach(this.#headAt, baseX, baseY, art.neck.at, BEAST_JOINTS.headOnNeck, neck);
    place(this.#head, this.#headAt.x, this.#headAt.y);
    this.#head.turn(head);
    this.#head.show(this.#acting.picture(false) ?? this.#face(this.#faces));
    this.#head.become(this.#acting.picture(true) ?? this.#face(this.#redFaces), this.#skin.head);
    this.#neck.become(this.#redNeck, this.#skin.head);
    this.#ear.become(this.#redEar, this.#skin.head);

    this.#onHead(this.#eye, BEAST_JOINTS.eyeOnHead);
    this.#onHead(this.horn, HORN);
    this.#onHead(this.nose, NOSE);
    this.#onHead(this.mouth, BEAST_JOINTS.mouthOnHead);
    for (const point of [this.horn, this.nose, this.mouth]) point.x += this.#thrust;
    const drag = -this.#headTurn.velocity * 0.12 - this.#neckTurn.velocity * 0.1;
    this.#earTurn.velocity += temper.twitch > 0.95 && headGives > 0 ? -9 : 0;
    this.#earTurn.follow(temper.ear + head * 0.4 + drag - EAR_BLOWN * this.#strain.wind, ms * headGives);
    this.#onHead(EAR, BEAST_JOINTS.earOnHead);
    place(this.#ear, EAR.x, EAR.y);
    this.#ear.turn(this.#earTurn.value);
  }

  /** How much a part between these two places can still move, 1 as long as it is alive. */
  #gives([from, to]: readonly [number, number]): number {
    return this.#temper.throes ? 1 - smoothstep(from, to, this.#freezing.front) : 1;
  }

  #onHead(target: Movable, spot: Joint): void {
    reach(target, this.#headAt.x, this.#headAt.y, art.head.at, spot, this.#headTurn.value);
    target.x = this.#headAt.x + (target.x - this.#headAt.x) * this.#facing;
  }

  #face(faces: Faces): Texture {
    // In the middle of a stomp there is no other face to make.
    if (this.#rearing > 0) return faces.angry[0]!;
    const { face, blinking } = this.#temper;
    if (blinking && !OPEN_EYED.includes(face)) return faces.blink[0]!;
    if (face === 'chew') return frameAt(faces.chew, this.#chewTimes, this.#clock);
    if (face === 'call' || face === 'pant' || face === 'scream')
      return faces[face][Math.floor(this.#clock / BEATS[face]) % 2]!;
    return faces[face][0]!;
  }

  #moveTail(ms: number): void {
    const { tail } = this.#temper;
    const { phase, vigor } = this.#gait;
    // Swings with the hips, and lashes out now and then, more often in anger.
    const lash = Math.max(0, Math.sin((this.#clock / 1000) * lerp(0.9, 4.2, tail))) ** 6 * lerp(20, 46, tail);
    const swing = 7 * vigor * Math.sin(TAU * phase);
    if (this.#temper.throes) ms = 0;
    const blown = TAIL_BLOWN * this.#strain.wind * (0.8 + 0.2 * Math.sin(this.#clock * 0.007));
    this.#tailTurn.follow((4 + swing + lash * Math.min(1, tail * 3)) * DEGREE - blown, ms);
    this.#tuftTurn.follow(this.#tailTurn.value * 1.7 - this.#tailTurn.velocity * 0.12, ms);
    const x = BEAST_JOINTS.tail[0] + LEFT;
    const y = BEAST_JOINTS.tail[1] + TOP + this.#trunk.height(x);
    place(this.#tail, x, y);
    this.#tail.turn(this.#tailTurn.value);
    reach(TUFT, x, y, art.tail.at, BEAST_JOINTS.tuftOnTail, this.#tailTurn.value);
    place(this.#tuft, TUFT.x, TUFT.y);
    this.#tuft.turn(this.#tuftTurn.value);
  }

  #moveLegs(beastX: number): void {
    this.#gait.feet.forEach((foot, i) => {
      const joint = HIPS[i]!;
      const hipX = joint[0] + LEFT;
      const hipY = joint[1] + TOP + this.#trunk.height(hipX);
      const { x, lift } = this.#raised(foot);
      this.#legs[i]!.pose(
        hipX + this.#thrust,
        hipY,
        onGround(x, beastX, this.#zoom),
        (foot.near ? NEAR_Y : FAR_Y) - lift,
        lift,
      );
      this.#legs[i]!.view.tint = through(this.#legTints[i] ?? 0xffffff, this.#shade.tint(x - beastX, HIGH_KNEE));
      // From the hoof up, as soon as the ice above comes near.
      const { front, solid } = this.#freezing;
      const share = clamp((front - foot.hip + LEG_ICE.before) / LEG_ICE.over, 0, 1);
      this.#legs[i]!.freeze(share * LEG_ICE.up * lerp(LEG_ICE.rime, 1, solid), solid);
    });
  }

  /** An angry bull paws the ground with the near fore foot. For a stomp it rears up, or kicks from where it lies. */
  #raised(foot: Foot): { x: number; lift: number } {
    SCRAPED.x = foot.x;
    SCRAPED.lift = foot.lift;
    if (foot.fore && foot.near && this.#kick > 0) {
      SCRAPED.x += KICK.reach * this.#kick;
      SCRAPED.lift = KICK.lift * this.#kick;
      return SCRAPED;
    }
    if (foot.fore && this.#strain.rear > 0) {
      SCRAPED.x += REAR_REACH * this.#strain.rear;
      SCRAPED.lift = Math.max(foot.lift, (foot.near ? REAR_LIFT : REAR_LIFT - 7) * this.#strain.rear);
      return SCRAPED;
    }
    const { lunge } = this.#acting;
    if (lunge > 0) {
      const { fore, hind, lift } = LUNGE_STEP;
      SCRAPED.x += this.#strain.thrust * (foot.fore ? fore : hind);
      SCRAPED.lift = Math.max(foot.lift, (foot.fore ? lift : lift / 3) * Math.sin(Math.PI * lunge));
      return SCRAPED;
    }
    if (!this.#temper.scrape || !foot.fore || !foot.near || foot.swing >= 0) return SCRAPED;
    const beat = (this.#temper.motionAge / 1100) % 1;
    const back = beat < 0.35 ? beat / 0.35 : 1 - (beat - 0.35) / 0.65;
    SCRAPED.x += 12 - 26 * back;
    SCRAPED.lift = beat < 0.35 ? 0 : 7 * Math.sin((Math.PI * (beat - 0.35)) / 0.65);
    if (beat < 0.3 && Math.random() < 0.12) this.#dust.step(SCRAPED.x, NEAR_Y, 1, 24);
    return SCRAPED;
  }

  /** Draws the 1x picture. Call after the town has been updated. */
  draw(renderer: Renderer): void {
    this.#body.draw(renderer);
  }

  destroy(): void {
    this.#body.destroy();
    this.view.destroy({ children: true });
  }
}

/** What is around it. */
interface Surroundings {
  readonly tide: Tide;
  readonly breath: Breath;
  readonly weather: WeatherView;
  readonly shade: Shade;
  readonly freezing: Freezing;
}

/** Milliseconds between the two pictures of a face that moves. */
const BEATS = { call: 260, pant: 340, scream: 110 } as const;
/** With these it does not blink: a shut eye would put a smile into them, or the mouth would have to close for it. */
const OPEN_EYED: readonly Face[] = ['sleep', 'happy', 'angry', 'pain', 'pant', 'scream', 'gasp'];

/** Same order as the feet of the gait. */
const HIPS: readonly Joint[] = [
  BEAST_JOINTS.hindNear,
  BEAST_JOINTS.foreNear,
  BEAST_JOINTS.hindFar,
  BEAST_JOINTS.foreFar,
];
/** On the head's canvas. */
const HORN: Joint = [115, 5];
const NOSE: Joint = [120, 72];
/** Along the top of the skull and the muzzle. */
const CROWN: readonly Joint[] = [
  [52, 24],
  [62, 19],
  [72, 17],
  [82, 18],
  [92, 24],
  [106, 58],
  [114, 60],
];

// Scratch values, so that nothing is allocated per picture.
const EAR = { x: 0, y: 0 };
const TUFT = { x: 0, y: 0 };
const SCRAPED = { x: 0, lift: 0 };

const facesOf = (textures: TextureStore, head: typeof art.head, fight: SpriteSpec): Faces => ({
  calm: textures.tag(head, 'calm'),
  blink: textures.tag(head, 'blink'),
  happy: textures.tag(head, 'happy'),
  tired: textures.tag(head, 'tired'),
  sleep: textures.tag(head, 'sleep'),
  angry: textures.tag(head, 'angry'),
  // The second picture of a blow: eyes pressed shut.
  pain: textures.has(fight) ? textures.tag(fight, 'hurt').slice(1) : textures.tag(head, 'angry'),
  chew: textures.tag(head, 'chew'),
  call: textures.tag(head, 'call'),
  // The mouth opens, and the tongue comes out.
  pant: [textures.tag(head, 'tired')[0]!, textures.tag(head, 'call')[0]!],
  // With its jaws wide open, and at last with hardly any voice left.
  scream: textures.has(fight) ? textures.tag(fight, 'roar').slice(1, 3) : textures.tag(head, 'call'),
  gasp: textures.tag(head, 'call'),
});

/** A color seen through another one. */
function through(a: number, b: number): number {
  let mixed = 0;
  for (const shift of [16, 8, 0]) {
    mixed |= Math.round((((a >> shift) & 255) * ((b >> shift) & 255)) / 255) << shift;
  }
  return mixed;
}

function place(part: Part, x: number, y: number): void {
  part.view.position.set(Math.round(x), Math.round(y));
}

/** Where a point of a picture ends up when it is turned around its anchor at (x, y). */
function reach(target: Movable, x: number, y: number, anchor: Joint, spot: Joint, angle: number): void {
  const dx = spot[0] - anchor[0];
  const dy = spot[1] - anchor[1];
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  target.x = x + dx * cos - dy * sin;
  target.y = y + dx * sin + dy * cos;
}

function frameAt(frames: readonly Texture[], times: readonly number[], clock: number): Texture {
  let total = 0;
  for (const time of times) total += time;
  let left = clock % total;
  for (let i = 0; i < frames.length; i++) {
    left -= times[i]!;
    if (left < 0) return frames[i]!;
  }
  return frames[0]!;
}

/** A small texture that is filled anew for every picture and shown enlarged. */
function picture() {
  const root = new Container();
  root.position.set(ORIGIN_X, ORIGIN_Y);
  const target = RenderTexture.create({ width: WIDTH, height: HEIGHT, scaleMode: 'nearest' });
  const sprite = new Sprite(target);
  const stage = new Container();
  stage.addChild(root);
  const options = { container: stage, target, clear: true, clearColor: [0, 0, 0, 0] };
  return {
    root,
    sprite,
    draw: (renderer: Renderer) => renderer.render(options),
    destroy: () => {
      stage.destroy({ children: true });
      target.destroy(true);
    },
  };
}
