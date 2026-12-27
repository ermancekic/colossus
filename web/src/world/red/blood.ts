/**
 * All blood of the game: drops that fly, marks and pools on the path, stains
 * on fur, roofs and people. It is wet and bright at first and dries darker.
 * Behind the frost it stays bright on the snow.
 *
 * Positions count from the beast's centre and the walking line, y is negative
 * upwards. What flies or lies on the path belongs to the land, what sticks to
 * the beast walks along with it.
 */
import { Texture, type Particle } from 'pixi.js';
import { red } from '../../assets/manifest';
import type { Building } from '../life/building';
import { between } from '../life/rows';
import type { Town } from '../life/town';
import { clamp, mixColor } from '../math';
import type { Moment, Scene } from '../scene';
import { ON_TOP } from './on-top';
import { end, Specks, type Speck } from './specks';

/** Drops of a body, from bright to deep, and what becomes of them. */
const WET = [0xbd3f43, 0xa5343f, 0x7a2439] as const;
const DRY = [0x5c2434, 0x4f1f30, 0x3f1a2b] as const;
/** Laid over the drawn pools as they dry. */
const DRY_PICTURE = 0x876473;
const DRYING_STEPS = 10;
const DRYING_MS = 40_000;

const ramp = (wet: number, dry: number): readonly number[] =>
  Array.from({ length: DRYING_STEPS + 1 }, (_, i) => mixColor(wet, dry, i / DRYING_STEPS));
const SHADES = WET.map((wet, i) => ramp(wet, DRY[i]!));
const PICTURE = ramp(0xffffff, DRY_PICTURE);

const GRAVITY = 330;
/** The path is seen from slightly above: blood comes to lie on this strip of it. */
const NEAREST = 8;
/** Higher up something happens on the beast, not on the path. */
const GROUND = -20;
/** What falls past the back reaches the fur between these columns, down to the fringe. */
const FUR_LEFT = -158;
const FUR_RIGHT = 128;
const FUR_DEPTH = 58;

/** What a drop becomes in the water: milliseconds, units it gets wide, and rows it sinks. */
const CLOUD = { life: 5200, wide: 13, sinks: 7 } as const;
/** How many of them a pool of each size is, and over how many units. */
const CLOUDS = [
  [4, 12],
  [12, 26],
  [30, 46],
] as const;

const FADE_MS = 6000;
const DOT_LIFE = 60_000;
const POOL_LIFE = 90_000;
const STAIN_LIFE = 75_000;

/** Pools grow through the drawn pictures: single drops, a small pool, a large one. */
const SIZES = ['drops', 'small', 'large'] as const;
export type PoolSize = (typeof SIZES)[number];
const GROWTH = [0, 1, 3] as const;
const GROWTH_MS = [0, 700, 2400] as const;
const SMEAR = 2;
const SPREAD_MS = 500;

interface Drop extends Speck {
  /** World position, speed in units per second. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  shade: number;
  /** Where on the path it will land. */
  floor: number;
  /** Sticks to the first surface it has fallen past by this much, `Infinity` if it falls on in front. */
  stick: number;
}

interface Dot extends Speck {
  x: number;
  y: number;
  shade: number;
  frozen: boolean;
}

/** Blood in the water: it spreads, gets pale and is gone. */
interface Cloud extends Speck {
  /** World position, and rows below the surface. */
  x: number;
  y: number;
}

interface Pool extends Speck {
  /** World position on the path, from the beast's centre on its back. */
  x: number;
  y: number;
  on: 'path' | 'back' | 'deck';
  frozen: boolean;
  /** Index into GROWTH, and the last one it grows to. */
  stage: number;
  last: number;
}

interface Stain extends Speck {
  /** Building it sticks to, `null` for the fur. */
  on: Building | null;
  /** From the middle of the building's foot, or from the beast's centre and its back. */
  x: number;
  y: number;
  /** How far it runs down, in pixels. */
  run: number;
  shade: number;
}

interface Burst extends Speck {
  x: number;
  y: number;
}

export class Blood {
  readonly #scene: Scene;
  readonly #town: Town;
  readonly #drops: Specks<Drop>;
  readonly #dots: Specks<Dot>;
  readonly #pools: Specks<Pool>;
  readonly #backPools: Specks<Pool>;
  readonly #stains: Specks<Stain>;
  readonly #bursts: Specks<Burst>;
  readonly #clouds: Specks<Cloud>;
  readonly #poolArt: readonly Texture[];
  readonly #burstArt: readonly Texture[];
  readonly #burstMs: number;
  #beastX = 0;
  /** World position of the frost. */
  #frost = -Infinity;

  constructor(scene: Scene, town: Town) {
    this.#scene = scene;
    this.#town = town;
    const { layers, textures } = scene;
    this.#poolArt = textures.tag(red.pool, 'kind');
    this.#burstArt = textures.tag(red.splash, 'burst');
    this.#burstMs = textures.times(red.splash, 'burst').reduce((sum, time) => sum + time, 0);

    const dot = (quad: Particle): Dot => ({ quad, age: 0, life: 0, x: 0, y: 0, shade: 0, frozen: false });
    const pool = (quad: Particle): Pool => {
      center(quad, this.#poolArt[0]!);
      return { quad, age: 0, life: 0, x: 0, y: 0, on: 'path', frozen: false, stage: 0, last: 0 };
    };
    this.#pools = new Specks(layers.behind, 60, this.#poolArt[0]!, pool);
    this.#dots = new Specks(layers.behind, 260, Texture.WHITE, dot);
    this.#backPools = new Specks(layers.town, 16, this.#poolArt[0]!, pool, ON_TOP);
    this.#stains = new Specks(
      layers.town,
      180,
      Texture.WHITE,
      (quad): Stain => ({ quad, age: 0, life: 0, on: null, x: 0, y: 0, run: 0, shade: 0 }),
      ON_TOP,
    );
    this.#drops = new Specks(layers.front, 220, Texture.WHITE, (quad): Drop => ({
      quad,
      age: 0,
      life: 0,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 1,
      shade: 0,
      floor: 0,
      stick: 0,
    }));
    this.#clouds = new Specks(layers.front, 160, Texture.WHITE, (quad): Cloud => ({
      quad,
      age: 0,
      life: 0,
      x: 0,
      y: 0,
    }));
    this.#bursts = new Specks(layers.front, 14, this.#burstArt[0]!, (quad): Burst => {
      center(quad, this.#burstArt[0]!);
      return { quad, age: 0, life: 0, x: 0, y: 0 };
    });
  }

  // ------------------------------------------------------------ what happens

  /**
   * Somebody or something is hit. `force` 0..1 from a scratch to a crushed
   * body, `side` -1..1 is where the blow drives the blood.
   */
  splash(x: number, y: number, force: number, side = 0): void {
    const { water } = this.#scene;
    if (water.wet(x)) y = Math.min(y, -water.surface(x));
    if (force > 0.35) {
      const burst = this.#bursts.take();
      burst.life = this.#burstMs;
      burst.x = x + this.#beastX;
      burst.y = y;
      burst.quad.scaleX = side < 0 ? -1 : 1;
    }
    for (let i = Math.round(6 + force * 26); i > 0; i--) {
      const angle = between(-1.25, 1.25) + side * 0.6;
      const speed = between(0.35, 1) * (70 + 150 * force);
      this.#fling(x, y - 2, Math.sin(angle) * speed, -Math.cos(angle) * speed);
    }
  }

  /** A jet with this speed in units per second. Call again and again while it lasts. */
  spurt(x: number, y: number, vx: number, vy: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const strength = between(0.75, 1.1);
      const drop = this.#fling(x, y + between(-1, 1), vx * strength + between(-7, 7), vy * strength + between(-7, 7));
      // Most of a jet falls clear of the fur, or it would soon be one red patch.
      if (Math.random() < 0.6) drop.stick = Infinity;
    }
  }

  /** A single heavy drop. */
  drip(x: number, y: number): void {
    const drop = this.#fling(x, y, between(-3, 3), 0);
    drop.size = 2;
    drop.stick = Infinity;
  }

  /** Spreads slowly under something that lies there, on the path as well as up in the town. */
  pool(x: number, y: number, size: PoolSize): void {
    this.#spread(x, y, 0, SIZES.indexOf(size), false);
  }

  /** Something was crushed or dragged along the path. */
  smear(x: number, y = 3): void {
    this.#spread(x, y, 0, 0, true);
  }

  /** Marks a spot of the beast or of a building. `run`: how many pixels it trickles down. */
  stain(x: number, y: number, run: number): void {
    const stain = this.#stains.take();
    stain.life = STAIN_LIFE * between(0.8, 1.2);
    stain.on = this.#town.at(x, y);
    stain.x = Math.round(x - (stain.on?.root.x ?? 0));
    stain.y = Math.round(y - (stain.on?.root.y ?? this.#scene.back.surface(x)));
    stain.run = run;
    stain.shade = shade();
    stain.quad.scaleX = Math.random() < 0.5 ? 2 : 1;
  }

  update({ frost, beastX }: Moment, step: number): void {
    this.#beastX = beastX;
    this.#frost = frost;
    this.#drops.update(step, this.#fall);
    this.#bursts.update(step, this.#burst);
    this.#dots.update(step, this.#dryDot);
    this.#clouds.update(step, this.#thin);
    this.#pools.update(step, this.#dryPool);
    this.#backPools.update(step, this.#dryPool);
    this.#stains.update(step, this.#trickle);
  }

  destroy(): void {
    const flying = [this.#drops, this.#bursts, this.#clouds];
    const lying = [this.#dots, this.#pools, this.#backPools, this.#stains];
    for (const specks of [...flying, ...lying]) specks.destroy();
  }

  // ------------------------------------------------------------------ flying

  #fling(x: number, y: number, vx: number, vy: number): Drop {
    const drop = this.#drops.take();
    drop.life = 6000;
    drop.x = x + this.#beastX;
    drop.y = y;
    drop.vx = vx;
    drop.vy = vy;
    drop.size = Math.random() < 0.45 ? 2 : 1;
    drop.shade = shade();
    const { water } = this.#scene;
    drop.floor = water.wet(x) ? -water.surface(x) : Math.max(y, between(0, NEAREST));
    // What spurts from a wound in the flank sticks below it, not at once.
    const start = Math.max(0, y - this.#scene.back.surface(x));
    drop.stick = Math.random() < 0.6 ? start + between(1, FUR_DEPTH) : Infinity;
    return drop;
  }

  readonly #fall = (drop: Drop, step: number): void => {
    const seconds = step / 1000;
    drop.vy += GRAVITY * seconds;
    drop.x += drop.vx * seconds;
    drop.y += drop.vy * seconds;
    if (drop.y >= drop.floor) {
      this.#mark(drop);
      return end(drop);
    }
    if (drop.vy > 0 && this.#sticks(drop)) return end(drop);

    const { quad } = drop;
    const { zoom } = this.#scene;
    // Fast drops are drawn as streaks along their way.
    const fast = Math.abs(drop.vy) > Math.abs(drop.vx) ? Math.abs(drop.vy) : 0;
    quad.scaleX = drop.size;
    quad.scaleY = Math.round(clamp(fast / 90, drop.size, 3 + drop.size));
    quad.x = this.#scene.groundX(drop.x);
    quad.y = Math.round(drop.y * zoom) / zoom;
    quad.tint = SHADES[drop.shade]![0]!;
    quad.alpha = 1;
  };

  /** On its way down past the town and the flank a drop may stick to them. */
  #sticks({ x: worldX, y, stick, size }: Drop): boolean {
    const x = worldX - this.#beastX;
    if (stick === Infinity || x < FUR_LEFT || x > FUR_RIGHT) return false;
    const depth = y - this.#scene.back.surface(x);
    if (depth > FUR_DEPTH) return false;
    if (depth > stick) {
      this.stain(x, y, between(2, 5) * size);
      return true;
    }
    const roof = depth < 0 ? this.#town.at(x, y) : null;
    if (!roof || y < roof.root.y - roof.height + stick * 0.6) return false;
    this.stain(x, y, between(0, 3));
    return true;
  }

  readonly #burst = (burst: Burst): void => {
    const { quad } = burst;
    const { zoom } = this.#scene;
    quad.texture = this.#burstArt[Math.floor((burst.age / burst.life) * this.#burstArt.length)]!;
    quad.x = this.#scene.groundX(burst.x);
    quad.y = Math.round(burst.y * zoom) / zoom;
    quad.alpha = 1;
  };

  // ------------------------------------------------------------- on the path

  #mark(drop: Drop): void {
    if (this.#scene.water.wet(drop.x - this.#beastX)) return this.#cloud(drop.x - this.#beastX, 3, 1);
    const dot = this.#dots.take();
    dot.life = DOT_LIFE * between(0.8, 1.2);
    dot.x = Math.round(drop.x);
    dot.y = Math.round(drop.floor);
    dot.shade = drop.shade;
    dot.frozen = drop.x < this.#frost;
    dot.quad.scaleX = drop.size + (Math.random() < 0.5 ? 1 : 0);
  }

  readonly #dryDot = (dot: Dot): void => {
    const { quad } = dot;
    quad.x = this.#scene.groundX(dot.x);
    quad.y = dot.y;
    quad.tint = SHADES[dot.shade]![dryness(dot, dot.frozen)]!;
    quad.alpha = fading(dot);
  };

  /** `count` drops that mix with the water within so many units. */
  #cloud(x: number, width: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const cloud = this.#clouds.take();
      const side = between(-0.5, 0.5);
      cloud.life = CLOUD.life * between(0.6, 1.4);
      cloud.x = x + side * width + this.#beastX;
      cloud.y = between(0, width / 6) * (1 - Math.abs(side));
      cloud.quad.tint = WET[Math.floor(Math.random() * WET.length)]!;
    }
  }

  readonly #thin = (cloud: Cloud): void => {
    const part = cloud.age / cloud.life;
    const { quad, x, y } = cloud;
    const wide = Math.round(2 + (CLOUD.wide - 2) * Math.sqrt(part));
    quad.scaleX = wide;
    quad.scaleY = part < 0.35 ? 1 : 2;
    quad.x = this.#scene.groundX(x) - (wide >> 1);
    quad.y = Math.round(y + CLOUD.sinks * part) - this.#scene.water.surface(x - this.#beastX);
    quad.alpha = 0.7 * (1 - part);
  };

  #spread(x: number, y: number, stage: number, last: number, smear: boolean): void {
    const onPath = y > GROUND;
    if (onPath && this.#scene.water.wet(x)) return this.#cloud(x, CLOUDS[last]![1], CLOUDS[last]![0]);
    const pool = (onPath ? this.#pools : this.#backPools).take();
    pool.life = POOL_LIFE;
    pool.x = Math.round(onPath ? x + this.#beastX : x);
    pool.y = onPath ? Math.round(y) : 0;
    const { back } = this.#scene;
    pool.on = onPath ? 'path' : Math.abs(y - this.#town.floor(x)) < Math.abs(y - back.surface(x)) ? 'deck' : 'back';
    pool.frozen = onPath && pool.x < this.#frost;
    pool.stage = stage;
    pool.last = last;
    pool.quad.texture = this.#poolArt[smear ? SMEAR : GROWTH[stage]!]!;
    pool.quad.scaleX = Math.random() < 0.5 ? -1 : 1;
  }

  readonly #dryPool = (pool: Pool): void => {
    const { quad, on, x } = pool;
    if (on === 'path') {
      quad.x = this.#scene.groundX(x);
      quad.y = pool.y;
    } else {
      quad.x = on === 'deck' ? x + this.#town.deckShift : x;
      quad.y = (on === 'deck' ? this.#town.floor(x) : this.#scene.back.surface(x)) + 2;
    }
    quad.tint = PICTURE[dryness(pool, pool.frozen)]!;
    quad.alpha = Math.min(1, pool.age / SPREAD_MS) * fading(pool);
    // The next larger picture appears on top of this one.
    if (pool.stage === pool.last || pool.age < GROWTH_MS[pool.stage + 1]!) return;
    this.#spread(on === 'path' ? x - this.#beastX : x, quad.y, pool.stage + 1, pool.last, false);
    pool.last = pool.stage;
  };

  // ------------------------------------------------------------ on the beast

  readonly #trickle = (stain: Stain): void => {
    const { quad, on } = stain;
    if (on?.root.destroyed) return end(stain);
    quad.x = stain.x + (on ? on.root.x : 0);
    quad.y = stain.y + (on ? on.root.y : this.#scene.back.surface(stain.x));
    // Runs quickly at first and slower and slower as it dries.
    quad.scaleY = 1 + Math.round(stain.run * (1 - 1 / (1 + stain.age / 900)));
    quad.tint = SHADES[stain.shade]![dryness(stain, false)]!;
    quad.alpha = fading(stain);
  };
}

const shade = (): number => Math.floor(Math.random() ** 1.5 * WET.length);

const dryness = ({ age }: Speck, frozen: boolean): number =>
  frozen ? 0 : Math.floor(Math.min(1, age / DRYING_MS) * DRYING_STEPS);

const fading = ({ age, life }: Speck): number => Math.min(1, (life - age) / FADE_MS);

/** Particles do not take over the anchor of their picture. */
function center(quad: Particle, texture: Texture): void {
  quad.anchorX = texture.defaultAnchor?.x ?? 0.5;
  quad.anchorY = texture.defaultAnchor?.y ?? 0.5;
}
