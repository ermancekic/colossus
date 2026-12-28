import { Container, Rectangle, Sprite, Texture, type Particle } from 'pixi.js';
import { foes as foeArt, peopleExtras, war } from '../../assets/manifest';
import { Head, ROAD_FIRE_HALF, ROAD_FIRE_LASTS } from '../../generated/layout';
import type { Effects } from '../life/effects';
import { clipOf, frameAt, type Clip } from '../life/clips';
import { approach, between, scatter } from '../life/rows';
import { Firelight } from '../light/firelight';
import { ease, lerp, smoothstep } from '../math';
import { Specks, type Speck } from '../red/specks';
import type { Moment, Scene } from '../scene';
import type { Bursts } from './bursts';
import type { Foes } from './foes';

const TICK_MS = 100;
const TILE = war.roadfire.w;
/** Units from the middle of the fire to its ends. */
const HALF = ROAD_FIRE_HALF / 1000;

/** First wood and torches fly from the town, then the wood catches, then the flames stand. */
const THROWN_MS = 760;
const CATCHES_MS = 340;
/** The flames sink during the last moments in which they still hold anybody up. */
const SINKS_MS = 1500;
/** The wood glows on behind us for so long. */
const GLOWS_MS = 24_000;
/** Rows at the foot of the last picture: burnt wood without the smoke above it. */
const WOOD_ROWS = 15;

/** Three rows of flames across the road, back to front: steps towards the viewer, tiles, and when each catches. */
const ROWS = [
  { y: -7, tiles: 3, late: 210, frame: 2 },
  { y: 1, tiles: 2, late: 120, frame: 4 },
  { y: 9, tiles: 3, late: 0, frame: 0 },
] as const;

/** What is thrown: how much of it, when the first and every further one leaves the hand, and how long they fly. */
const LOGS = { count: 7, from: 0, every: 45, flies: 430 } as const;
const TORCHES = { count: 4, from: 190, every: 50, flies: 420 } as const;
/** They stand at the edge of the back, some a step further in. How high it flies on its way down. */
const HANDS = [-172, -138] as const;
const ARC = 34;

const SPARKS = [0xfff8e1, 0xf7b733, 0xe8785a, 0xbd3f43] as const;
/** The wind comes with the frost, from behind: units per second. */
const WIND = 17;

/** It steams while the wall is no further behind the fire than this. Milliseconds, and units per second. */
const STEAM = { within: 520, comes: 260, goes: 3200, follows: 90 } as const;
/** How long the ice may take to shy from the blood of the wyrm. */
const SCALDS_MS = 7_000;

/** Units above the road where the light comes from, and how far it reaches on the land and on the fur. */
const LIGHT_HEIGHT = 34;
const REACH_LAND = 300;
const REACH_FUR = 390;
/** The same in the light of a night, which knows no fur. */
const REACH_NIGHT = 170;
const FIRE = 0xff8a3c;

/** Units behind the beast at which its smoke no longer darkens the picture, and from which on it does so fully. */
const FAR = -800;
const NEAR = -430;

interface Row {
  readonly box: Container;
  readonly y: number;
  readonly tiles: readonly Sprite[];
  readonly late: number;
  readonly frame: number;
}

interface Thrown {
  readonly sprite: Sprite;
  readonly torch: boolean;
  readonly from: number;
  readonly to: number;
  readonly delay: number;
  readonly flies: number;
}

interface Bit extends Speck {
  /** World position and height, y down. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  seed: number;
}

/** Of the wall and of its two ends, one picture for each. */
interface Clips {
  readonly wall: Clip;
  readonly end: Clip;
}

/** The road behind us on fire: a wall of flames, its light and smoke, and what the frost makes of it. */
export class RoadFire {
  readonly #scene: Scene;
  readonly #bursts: Bursts;
  readonly #effects: Effects;
  readonly #foes: Foes;
  readonly #light: Clips;
  readonly #burn: Clips;
  readonly #die: Clips;
  readonly #ashes: { readonly wall: Texture; readonly end: Texture };
  readonly #flame: Clip;
  readonly #rows: readonly Row[];
  readonly #thrown: readonly Thrown[];
  readonly #torch: Clip;
  readonly #burning: Sprite[] = [];
  readonly #burningBox = new Container();
  readonly #onLand: Firelight;
  readonly #onFur: Firelight;
  readonly #sparks: Specks<Bit>;
  /** World position, `NaN` while there is none. */
  #x = NaN;
  /** Rows of water under it. The wood drifts, and burns all the same. */
  #up = 0;
  #age = 0;
  /** Milliseconds it still stands, and since it has gone down. */
  #left = 0;
  #out = 0;
  #leapt = false;
  /** Whether it was lit before our eyes. */
  #seen = false;
  #smoke = 0;
  #dueSparks = 0;
  #frost = NaN;
  #steam = 0;
  #steamX = 0;

  constructor(scene: Scene, parts: { bursts: Bursts; effects: Effects; foes: Foes }) {
    this.#scene = scene;
    this.#bursts = parts.bursts;
    this.#effects = parts.effects;
    this.#foes = parts.foes;
    const { textures, layers } = scene;
    const clips = (tag: string): Clips => ({
      wall: clipOf(textures, war.roadfire, tag),
      end: clipOf(textures, war.roadfire, `${tag}_end`),
    });
    this.#light = clips('light');
    this.#burn = clips('burn');
    this.#die = clips('die');
    const wood = ({ frames }: Clip) => {
      const { source, frame } = frames.at(-1)!;
      const top = frame.height - WOOD_ROWS;
      return new Texture({ source, frame: new Rectangle(frame.x, frame.y + top, frame.width, WOOD_ROWS) });
    };
    this.#ashes = { wall: wood(this.#die.wall), end: wood(this.#die.end) };
    this.#flame = clipOf(textures, war.flames, 'small');

    const atlas = textures.one(war.roadfire).source;
    this.#onLand = new Firelight(atlas, REACH_LAND, false);
    this.#onFur = new Firelight(atlas, REACH_FUR, true);
    // Before the beast, but behind all that stands on the road.
    layers.front.addChildAt(this.#onLand.view, 0);
    layers.aboveTown.addChild(this.#onFur.view);

    this.#rows = ROWS.map(({ y, tiles, late, frame }) => {
      const box = (y < 0 ? layers.behind : layers.front).addChild(new Container({ visible: false }));
      const sprites = Array.from({ length: tiles }, (_, i) => {
        const tile = box.addChild(new Sprite());
        tile.anchor.set(0.5, 1);
        tile.x = (i - (tiles - 1) / 2) * TILE;
        // The end is drawn for the right side.
        if (i === 0) tile.scale.x = -1;
        return tile;
      });
      return { box, y, tiles: sprites, late, frame };
    });
    this.#torch = clipOf(textures, foeArt.torch, 'turn');
    const log = textures.tag(peopleExtras.load, 'wood')[0]!;
    const all = (torch: boolean, { count, from, every, flies }: typeof LOGS | typeof TORCHES): Thrown[] =>
      Array.from({ length: count }, (_, i) => {
        const sprite = layers.air.addChild(
          new Sprite({ texture: torch ? this.#torch.frames[0]! : log, visible: false }),
        );
        sprite.anchor.set(0.5);
        const hand = lerp(HANDS[0], HANDS[1], scatter(i, torch ? 1 : 2));
        const to = ((i * 3) % count) / (count - 1) - 0.5;
        return { sprite, torch, from: hand, to: to * 1.5 * HALF, delay: from + i * every, flies };
      });
    this.#thrown = [...all(false, LOGS), ...all(true, TORCHES)];
    layers.front.addChild(this.#burningBox);

    const bit = (quad: Particle): Bit => {
      quad.anchorX = quad.anchorY = 0.5;
      return { quad, age: 0, life: 0, x: 0, y: 0, vx: 0, vy: 0, seed: 0 };
    };
    this.#sparks = new Specks(layers.air, 170, Texture.WHITE, bit);
  }

  /** It is lit now, before our eyes. */
  light(): void {
    this.#seen = true;
    this.#effects.crumbs('wood', HANDS[0], this.#scene.back.surface(HANDS[0]) - 6, 1, 10);
  }

  /** The flames have caught somebody at `x`. */
  burnt(count: number, x: number): void {
    this.#bursts.sparks(x, -10 - this.#up, 10 + 6 * Math.min(4, count), 120);
    this.#bursts.embers(x, -14 - this.#up, 18, 8);
  }

  update(moment: Moment, step: number): void {
    const { frame, beastX, frost, clock } = moment;
    const { current, alpha } = frame;
    const ticks = current[Head.RoadFire]!;
    if (ticks > 0) {
      const x = current[Head.RoadFireX]! / 1000;
      if (x !== this.#x) {
        this.#x = x;
        // A saved journey may begin in the middle of it.
        this.#leapt = !this.#seen;
        this.#seen = false;
        this.#frost = frost;
      }
      this.#left = Math.max(0, (ticks - alpha) * TICK_MS);
      this.#age = ROAD_FIRE_LASTS * TICK_MS - this.#left;
      this.#out = 0;
    } else if (!Number.isNaN(this.#x)) {
      this.#left = 0;
      this.#out += step;
      // Its smoke can still be seen when the wood is far behind.
      const gone = this.#smoke === 0 && this.#x < beastX + this.#scene.left - 2 * TILE;
      if (this.#out > GLOWS_MS || gone) this.#x = NaN;
    }
    const x = this.#x - beastX;
    const burns = this.#left > 0;
    this.#up = this.#scene.water.surface(x, true);
    const heat = burns
      ? smoothstep(THROWN_MS, THROWN_MS + 2 * CATCHES_MS, this.#age) * smoothstep(0, 1.6 * SINKS_MS, this.#left)
      : 0;
    this.#throw(x, burns, clock);
    if (burns && !this.#leapt && this.#age > THROWN_MS + CATCHES_MS) this.#leap(x);
    this.#show(clock, step);
    this.#shine(x, heat, clock);
    this.#blacken(x, heat, step);
    this.#scatter(heat, step);
    this.#hiss(heat, frost, beastX, step);
    this.#catch(x, heat, clock);
  }

  destroy(): void {
    for (const { box } of this.#rows) box.destroy({ children: true });
    for (const { sprite } of this.#thrown) sprite.destroy();
    this.#burningBox.destroy({ children: true });
    this.#onLand.view.destroy();
    this.#onFur.view.destroy();
    this.#sparks.destroy();
    this.#ashes.wall.destroy();
    this.#ashes.end.destroy();
  }

  /** Wood and torches fly from the edge of the back down to the road. */
  #throw(x: number, burns: boolean, clock: number): void {
    for (const { sprite, torch, from, to, delay, flies } of this.#thrown) {
      const part = Math.min(1, (this.#age - delay) / flies);
      sprite.visible = burns && !this.#leapt && part > 0 && this.#age < THROWN_MS;
      if (!sprite.visible) continue;
      const top = this.#scene.back.surface(from) - 12;
      const y = lerp(top, -3 - this.#up, part * part) - ARC * 4 * part * (1 - part);
      sprite.position.set(Math.round(lerp(from, x + to, part)), Math.round(y));
      if (torch) {
        sprite.texture = frameAt(this.#torch, clock);
        this.#bursts.embers(sprite.x, y, 4, 1);
      } else sprite.rotation = (Math.floor(part * 5) * Math.PI) / 2;
    }
  }

  /** The wood has caught, and the flames leap up all at once. */
  #leap(x: number): void {
    this.#leapt = true;
    this.#scene.sound('fire/road', x);
    const { omens } = this.#scene;
    omens.wave.start('warmth', x, -LIGHT_HEIGHT - this.#up);
    this.#scene.jolt(0.7);
    this.#bursts.sparks(x, -30 - this.#up, 34, 190);
    for (let i = 0; i < 46; i++) this.#spark(1.6);
  }

  #show(clock: number, step: number): void {
    const there = !Number.isNaN(this.#x);
    for (const { box, y, tiles, late, frame } of this.#rows) {
      const age = this.#age - THROWN_MS - late;
      box.visible = there && (age > 0 || this.#left === 0);
      if (!box.visible) continue;
      box.position.set(this.#scene.groundX(this.#x), y - this.#up);
      const sinks = SINKS_MS - this.#left - late;
      const clips = age < CATCHES_MS ? this.#light : sinks > 0 ? this.#die : this.#burn;
      const shown = clips.wall;
      const time =
        clips === this.#light
          ? (age / CATCHES_MS) * shown.length
          : clips === this.#die
            ? (sinks / SINKS_MS) * shown.length
            : clock + (frame * shown.length) / shown.frames.length;
      const out = this.#left === 0;
      for (let i = 0; i < tiles.length; i++) {
        const tile = tiles[i]!;
        const last = i === 0 || i === tiles.length - 1;
        if (out) tile.texture = last ? this.#ashes.end : this.#ashes.wall;
        else
          tile.texture = frameAt(
            last ? clips.end : clips.wall,
            clips === this.#burn ? time : Math.min(time, shown.length - 1),
          );
      }
      box.alpha = Math.min(1, (GLOWS_MS - this.#out) / 3000);
    }
    if (this.#left > 0 || !there) return;
    // Now and then something still flares up in the wood.
    if (Math.random() < step / 420) this.#spark(0.4);
  }

  /** Its light on the land behind and on the fur, the tail and the houses nearest to it. */
  #shine(x: number, heat: number, clock: number): void {
    const flicker = this.#scene.calm ? 0.95 : 0.9 + 0.06 * Math.sin(clock * 0.019) + 0.05 * Math.sin(clock * 0.0083);
    const strength = Math.round(heat * flicker * 40) / 40;
    const y = -LIGHT_HEIGHT - this.#up;
    this.#onLand.shine(this.#scene.groundX(this.#x), y, 0.6 * strength);
    this.#scene.lamps.shine(x, y, REACH_NIGHT, FIRE, strength);
    this.#onFur.shine(Math.round(x), y - 26, 1.35 * strength);
  }

  /** Smoke climbs, lies down over the sky behind us and thins out long after the flames. */
  #blacken(x: number, heat: number, step: number): void {
    const { pall, gloom } = this.#scene.omens;
    gloom.heat = heat;
    const goal = this.#left > SINKS_MS && this.#age > THROWN_MS + CATCHES_MS ? 1 : 0;
    this.#smoke = approach(this.#smoke, goal, step / (goal > 0 ? 2600 : 7000));
    pall.thick = this.#smoke;
    pall.glow = heat;
    gloom.blaze = 0;
    if (this.#smoke === 0) return;
    // Farther ahead we walk out from under it.
    gloom.blaze = this.#smoke * (0.35 + 0.65 * heat) * smoothstep(FAR, NEAR, x);
    pall.x = gloom.blazeX = x;
  }

  #scatter(heat: number, step: number): void {
    this.#dueSparks += (step / 1000) * heat * (this.#scene.calm ? 14 : 42);
    for (; this.#dueSparks >= 1; this.#dueSparks--) this.#spark(1);
    this.#sparks.update(step, this.#fly);
  }

  #spark(force: number): void {
    const spark = this.#sparks.take();
    spark.life = between(1500, 4200);
    spark.x = this.#x + between(-0.9, 0.9) * HALF;
    spark.y = between(-60, -8) * Math.min(1, force) - this.#up;
    spark.vx = between(-26, 16) * force;
    spark.vy = between(-120, -46) * force;
    spark.seed = Math.random() * 100;
    const size = Math.random() < 0.18 ? 2 : 1;
    spark.quad.scaleX = spark.quad.scaleY = size;
  }

  readonly #fly = (spark: Bit, step: number): void => {
    const { quad, age, life, seed } = spark;
    const part = age / life;
    spark.vx += (WIND - spark.vx) * ease(step, 900);
    spark.vy += (-26 - spark.vy) * ease(step, 700);
    spark.x += ((spark.vx + 22 * Math.sin(age * 0.004 + seed)) * step) / 1000;
    spark.y += ((spark.vy + 9 * Math.sin(age * 0.0061 + seed)) * step) / 1000;
    quad.x = this.#scene.groundX(spark.x);
    quad.y = Math.round(spark.y * this.#scene.zoom) / this.#scene.zoom;
    quad.tint = SPARKS[Math.min(SPARKS.length - 1, Math.floor(part * SPARKS.length * 1.1))]!;
    quad.alpha = (1 - part * part) * (0.7 + 0.3 * Math.sin(age * 0.021 + seed));
  };

  /** Hot blood has run over the ice: it shies as from a fire. */
  scald(): void {
    this.#scalded = SCALDS_MS;
  }
  #scalded = 0;

  /** Where the heat meets the wall of the frost, it goes up in steam, and hides in it as it runs. */
  #hiss(heat: number, frost: number, beastX: number, step: number): void {
    const { pall } = this.#scene.omens;
    this.#scalded = Math.max(0, this.#scalded - step);
    const near = heat > 0 && frost > this.#x - STEAM.within;
    const shies = (near || this.#scalded > 0) && frost < this.#frost - 0.01;
    this.#frost = frost;
    if (shies && this.#steam === 0) this.#steamX = frost;
    this.#steam = approach(this.#steam, shies ? 1 : 0, step / (shies ? STEAM.comes : STEAM.goes));
    this.#steamX = approach(this.#steamX, Math.min(frost, this.#steamX), (step / 1000) * STEAM.follows);
    pall.steam = this.#steam;
    pall.steamX = this.#steamX - beastX;
  }

  /** Whoever comes through the flames carries some of them along. */
  #catch(x: number, heat: number, clock: number): void {
    let count = 0;
    if (heat > 0.3) {
      for (const foe of this.#foes.all()) {
        if (foe.place !== 'ground' || Math.abs(foe.x - x) > HALF + 4) continue;
        let flame = this.#burning[count];
        if (!flame) {
          flame = this.#burningBox.addChild(new Sprite());
          flame.anchor.set(0.5, 1);
          this.#burning.push(flame);
        }
        flame.visible = true;
        flame.texture = frameAt(this.#flame, clock + scatter(foe.id) * 900);
        flame.position.set(Math.round(foe.x), 4 - this.#up);
        count++;
      }
    }
    for (let i = count; i < this.#burning.length; i++) this.#burning[i]!.visible = false;
  }
}
