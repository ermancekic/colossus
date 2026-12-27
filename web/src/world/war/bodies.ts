import { Container, Sprite, type Texture } from 'pixi.js';
import { fx, type SpriteSpec, war } from '../../assets/manifest';
import { BodySlot, BODYSLOT_STRIDE } from '../../generated/layout';
import { FOE_KIND, type FoeKind, type Place } from '../../generated/types';
import { clipOf, frameAt, type Clip } from '../life/clips';
import type { Noises } from '../life/noises';
import { scatter } from '../life/rows';
import type { Ropes } from '../life/ropes';
import type { Town } from '../life/town';
import { mixColor } from '../math';
import type { Blood } from '../red/blood';
import type { Moment, Scene } from '../scene';
import type { Bursts } from './bursts';
import { FOE_LOOKS, figureOf, specOf } from './foe-looks';
import { Places, type Spot } from './place';
import type { Shock } from './shock';
import { put, Turned } from './turned';
import { Views } from './views';
import { outfitOf } from './woe';

/** In the table of bodies: 1 + `FoeKind`. */
const HOUND = FOE_KIND.indexOf('hound') + 1;
const TICK_MS = 100;
const TUMBLE = 6.5;
const DRIPS_MS = 80;
/** Half the width of a hoof and of what lies there. */
const HOOF = 18;
/** What is higher than this is too large for a lane of its own and lies in the middle of the road. */
const TALL = 60;
/** The moss on somebody we have not buried, and how far it has got when the first cap comes up. */
const MOSS = 0x8fb14a;
const SPROUTS = 0.55;
/** How far the cloud of a Host reaches between our houses, in units, and beside us. */
const CLOUD = { ours: 40, theirs: 14 } as const;
/** The wyrm dies this much slower than it is drawn, and hits the ground after this frame. */
const WYRM_DIES = 1.7;
const WYRM_DROPS = 2;

interface Body {
  readonly sprite: Sprite;
  readonly spec: SpriteSpec;
  readonly foe: FoeKind | null;
  readonly pool: 'small' | 'large' | null;
  /** `null` if it lies there already when it is first seen. */
  dies: Clip | null;
  readonly dead: Texture;
  readonly lane: number;
  x: number;
  y: number;
  place: Place;
  /** Milliseconds since death. */
  age: number;
  drips: number;
  landed: boolean;
  /** What grows on it in the Sporewood. */
  sprout: Sprite | null;
  /** Has been stepped on by the beast. */
  trodden: boolean;
  seen: number;
}

/** The dead: how they break down, fall, lie there, and how ours are lowered to the road. */
export class Bodies {
  readonly #scene: Scene;
  readonly #ropes: Ropes;
  readonly #blood: Blood;
  readonly #bursts: Bursts;
  readonly #shock: Shock;
  readonly #noises: Noises;
  readonly #places: Places;
  readonly #onGround = new Container();
  /** For whoever has died where nothing hides him. */
  readonly #before = new Container();
  readonly #onBack = new Container();
  readonly #onRope = new Container();
  readonly #inAir = new Container();
  readonly #shroud: Texture;
  /** From the first sprout to a cap that smiles. */
  readonly #caps: readonly Texture[];
  readonly #tumbling = new Map<Texture, Turned>();
  readonly #spot: Spot = { x: 0, y: 0 };
  readonly #views: Views<Body>;
  #footfalls = 0;

  constructor(
    scene: Scene,
    town: Town,
    parts: { ropes: Ropes; blood: Blood; bursts: Bursts; shock: Shock; noises: Noises },
  ) {
    this.#scene = scene;
    this.#ropes = parts.ropes;
    this.#blood = parts.blood;
    this.#bursts = parts.bursts;
    this.#shock = parts.shock;
    this.#noises = parts.noises;
    this.#places = new Places(scene, town);
    this.#shroud = scene.textures.one(war.shroud);
    this.#caps = (['sprout', 'grown', 'ripe'] as const).map((tag) => scene.textures.tag(fx.cap, tag)[0]!);
    scene.layers.behind.addChild(this.#onGround);
    scene.layers.front.addChild(this.#before);
    scene.layers.town.addChild(this.#onBack);
    scene.layers.aboveTown.addChild(this.#onRope);
    scene.layers.air.addChild(this.#inAir);
    this.#views = new Views(
      {
        at: 'BodiesAt',
        count: 'BodiesLen',
        stride: BODYSLOT_STRIDE,
        // The pack is at home in world/red.
        skips: (buffer, row) => buffer[row + BodySlot.Foe] === HOUND,
      },
      (buffer, row, id) => this.#make(buffer, row, id),
      ({ sprite, sprout }) => {
        sprite.destroy();
        sprout?.destroy();
      },
    );
  }

  update(moment: Moment, step: number): void {
    this.#views.update(moment.frame, (body, row, before) => this.#show(body, moment, step, row, before));
    const { x, count } = this.#scene.beast.footfall;
    if (count !== this.#footfalls) this.#tread(x - moment.beastX);
    this.#footfalls = count;
  }

  /** Our beast does not look where it steps. */
  #tread(x: number): void {
    for (const body of this.#views.all()) {
      const under = body.landed && body.place === 'ground' && Math.abs(body.x - x) < HOOF;
      if (!under || body.trodden || !body.pool) continue;
      body.trodden = true;
      this.#blood.splash(body.x, body.lane, 0.5);
      this.#blood.smear(body.x + 6, body.lane);
    }
  }

  /** Those who lie on the road, for the crows. */
  *lying(): Generator<{ readonly x: number; readonly y: number; readonly age: number }> {
    for (const body of this.#views.all()) if (body.place === 'ground' && body.landed) yield body;
  }

  destroy(): void {
    const boxes = [this.#onGround, this.#before, this.#onBack, this.#onRope, this.#inAir];
    for (const box of boxes) box.destroy({ children: true });
    for (const turned of this.#tumbling.values()) turned.destroy();
  }

  #show(body: Body, moment: Moment, step: number, row: number, before: number): void {
    const { current } = moment.frame;
    const { sprite, foe } = body;
    const place = this.#places.find(moment, row, before, BodySlot, this.#spot);
    body.age = (current[row + BodySlot.Age]! + moment.frame.alpha) * TICK_MS;
    const first = !sprite.parent;
    if (place !== body.place || first) this.#enter(body, place);
    body.x = this.#spot.x;
    body.y = this.#spot.y;
    if (first && foe && body.dies) this.#falls(body);

    // Whoever carries it is drawn with it in their arms.
    sprite.visible = current[row + BodySlot.Borne] === 0;
    if (!sprite.visible) return this.#overgrow(body, 0);
    const shrouded = current[row + BodySlot.Shrouded]! > 0;
    const direction = current[row + BodySlot.Dir]! < 0 ? -1 : 1;
    if (place === 'rope') this.#lower(body, current[row + BodySlot.H]! / 1000, moment.clock);
    else if (place === 'air') this.#tumble(body, shrouded ? this.#shroud : body.dead, moment.clock, step);
    else {
      put(sprite, shrouded ? this.#shroud : this.#picture(body));
      sprite.scale.x = foe === 'wyrm' ? 1 : foe && figureOf(foe)?.stilts ? -direction : direction;
      if (place === 'ground') {
        const hop = this.#shock.lift(body.x) - body.y;
        sprite.position.set(this.#scene.groundX(body.x + moment.beastX), body.lane - Math.round(hop));
      } else sprite.position.set(Math.round(body.x), Math.round(body.y) + 1);
      if (!body.landed && !shrouded) this.#bleed(body);
    }
    this.#overgrow(body, current[row + BodySlot.Moss]! / 1000);
  }

  /** It takes back whoever we leave lying: green first, then a hat. */
  #overgrow(body: Body, moss: number): void {
    const { sprite } = body;
    sprite.tint = moss > 0 ? mixColor(0xffffff, MOSS, moss) : 0xffffff;
    const cap = this.#caps[Math.floor(((moss - SPROUTS) / (1 - SPROUTS)) * this.#caps.length)];
    if (cap && !body.sprout) {
      body.sprout = new Sprite();
      body.sprout.anchor.set(12 / 24, 17 / 18);
    }
    const { sprout } = body;
    if (!sprout) return;
    sprout.visible = cap !== undefined && sprite.visible;
    if (!cap) return;
    if (sprout.parent !== sprite.parent) sprite.parent!.addChild(sprout);
    sprout.texture = cap;
    sprout.position.set(sprite.x, sprite.y - 3);
  }

  /** Breaks down first, unless it has fallen from the air: then it just lies there. */
  #picture(body: Body): Texture {
    const { dies, foe } = body;
    const time = foe === 'wyrm' ? body.age / WYRM_DIES : body.age;
    if (!dies || time >= dies.length) return body.dead;
    return frameAt(dies, time);
  }

  /** The pool begins to spread once the body lies. */
  #bleed(body: Body): void {
    const { dies, foe, pool } = body;
    const lies = !dies ? 0 : foe === 'wyrm' ? dies.ends[WYRM_DROPS]! * WYRM_DIES : dies.length * 0.7;
    if (body.age < lies) return;
    body.landed = true;
    // The sea takes the blood as well.
    if (!pool || this.#afloat(body)) return;
    if (foe === 'wyrm') return this.#collapse(body);
    this.#blood.pool(body.x, body.place === 'ground' ? body.lane : body.y, pool);
    if (pool !== 'large' || body.place !== 'ground') return;
    this.#scene.quake(body.x, 0.7);
    this.#bursts.dust(body.x, 2, 70, 10);
    if (foe && figureOf(foe)?.bell) this.#toll(body.x);
  }

  /** It drifts, and nothing lies on a road there. */
  #afloat({ place, x }: Body): boolean {
    return place === 'ground' && this.#scene.water.wet(x);
  }

  /** The bell goes down with him, and sounds once more. */
  #toll(x: number): void {
    this.#scene.freeze(60);
    this.#scene.quake(x, 1.9);
    this.#shock.strike(x, 0.8);
    this.#bursts.ring(x, 0.7);
    this.#bursts.rubble('rock', x, -10, 80, 34, 210);
    this.#noises.toll(x, -30);
  }

  /** The end of the wyrm: the ground takes the whole weight of it. */
  #collapse({ x }: Body): void {
    this.#scene.freeze(80);
    this.#scene.quake(x, 2.6);
    this.#shock.strike(x, 1);
    this.#bursts.ring(x - 40, 1);
    this.#bursts.plume(x - 30, 240, 46, 300);
    this.#bursts.rubble('earth', x - 20, 0, 170, 40, 260);
    for (const offset of [-70, -30, 10, 44]) this.#blood.splash(x + offset, -6, 1, offset / 90);
    this.#blood.pool(x - 50, 4, 'large');
    this.#blood.pool(x - 6, 5, 'large');
    this.#blood.pool(x + 32, 4, 'large');
  }

  #tumble(body: Body, texture: Texture, clock: number, step: number): void {
    const { sprite } = body;
    let turned = this.#tumbling.get(texture);
    if (!turned) {
      turned = new Turned(texture);
      this.#tumbling.set(texture, turned);
    }
    put(sprite, turned.at((clock / 1000) * TUMBLE + body.lane));
    sprite.scale.x = 1;
    const { zoom } = this.#scene;
    sprite.position.set(Math.round(body.x * zoom) / zoom, Math.round((body.y - 7) * zoom) / zoom);
    body.drips -= step;
    if (body.drips > 0) return;
    body.drips = DRIPS_MS;
    this.#blood.drip(body.x, body.y - 4);
  }

  /** Slowly down along the rope of the lift, turning a little in the wind. */
  #lower(body: Body, height: number, clock: number): void {
    const { sprite } = body;
    put(sprite, this.#shroud);
    const x = this.#ropes.at(body.x, height);
    const sway = this.#scene.calm ? 0 : Math.sin(clock * 0.0011) * 1.5 * (1 - height);
    sprite.position.set(Math.round(x + sway), Math.round(body.y));
  }

  /** The blow that has killed a foe. Ours are told about by an event. */
  #falls({ foe, x, y, place }: Body): void {
    const sheds = foe && FOE_LOOKS[foe].sheds;
    if (sheds === 'wood') {
      this.#bursts.scraps(x, y - 20, 60, 12, 210);
      this.#bursts.rubble('wood', x, y - 16, 60, 30, 230);
      this.#scene.quake(x, 0.8);
    } else if (sheds === 'feathers') this.#bursts.feathers(x, y, 12);
    else if (sheds === 'spores') {
      const ours = place === 'back';
      this.#bursts.spores(x, y - 9, ours ? CLOUD.ours : CLOUD.theirs, ours ? 70 : 20);
    } else this.#blood.splash(x, y - 6, 1);
  }

  #enter(body: Body, place: Place): void {
    const { sprite } = body;
    const landed = body.place === 'air' && place === 'ground' && sprite.parent;
    body.place = place;
    // Whoever has stepped forward falls where he stands.
    const seen = this.#afloat(body) || (body.foe && figureOf(body.foe)?.far === 'asleep');
    const road = seen ? this.#before : this.#onGround;
    const box =
      place === 'ground' ? road : place === 'rope' ? this.#onRope : place === 'air' ? this.#inAir : this.#onBack;
    if (sprite.parent !== box) box.addChild(sprite);
    if (!landed) return;
    // It has died in the air or on the way down.
    body.dies = null;
    this.#blood.splash(this.#spot.x, body.lane, 1);
    this.#blood.pool(this.#spot.x, body.lane, 'large');
    this.#bursts.dust(this.#spot.x, body.lane, 30, 6);
    body.landed = true;
    this.#scene.jolt(0.15);
  }

  #make(buffer: Int32Array, row: number, id: number): Body {
    const { textures } = this.#scene;
    const kind = buffer[row + BodySlot.Foe]!;
    const foe = kind > 0 ? FOE_KIND[kind - 1]! : null;
    const look = buffer[row + BodySlot.Look]!;
    const spec = foe ? specOf(foe, look) : outfitOf(buffer[row + BodySlot.Job]!, look).woe;
    const has = (tag: string) => tag in spec.tags!;
    const dies = clipOf(textures, spec, (['die', 'topple', 'wreck'] as const).find(has)!);
    // Of the cart, the crow and the wyrm the last picture of their end stays.
    const dead = has('dead') ? textures.tag(spec, 'dead')[0]! : dies.frames.at(-1)!;
    const fresh = buffer[row + BodySlot.Age]! <= 3;
    if (foe === 'wyrm' && fresh) this.#scene.freeze(420);
    return {
      sprite: new Sprite(dead),
      spec,
      foe,
      pool: foe ? FOE_LOOKS[foe].pool : 'small',
      dies: fresh ? dies : null,
      dead,
      lane: spec.h > TALL ? 2 : 3 + Math.round(scatter(id) * 4),
      x: 0,
      y: 0,
      place: 'ground',
      age: 0,
      drips: 0,
      landed: !fresh,
      trodden: !fresh,
      sprout: null,
      seen: 0,
    };
  }
}
