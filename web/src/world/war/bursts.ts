import { Texture } from 'pixi.js';
import { city, fx } from '../../assets/manifest';
import { tints } from '../land/dusk';
import { Particles, type ParticleKind } from '../life/particles';
import { between } from '../life/rows';
import type { Scene } from '../scene';

const EARTH = [0x64473f, 0x3b2b36, 0x93704f, 0x64473f, 0x568a45] as const;
const ROCK = [0xaebabb, 0x7f8c9c, 0x545f78, 0xdfe5d8] as const;
const SPLINTER = [0xc2a06c, 0x93704f, 0x64473f] as const;
const GLOW = [0xf7b733, 0xe8785a, 0xfff8e1, 0xf7b733] as const;
const SAND = [0xd5a863, 0xebc384, 0xba8b50, 0xf9e4b2] as const;
/** What the cloud on a roof is made of. */
const SPORES = [0xf6c983, 0xe8785a, 0xfff8e1, 0xf0deb4, 0xe39a54] as const;
const RUBBLE = { earth: EARTH, rock: ROCK, wood: SPLINTER, sand: SAND } as const;
type Rubble = keyof typeof RUBBLE;

/** From a thin grey thread to the black column over a burning house, each in a lit and a shaded tone. */
const SMOKE = [
  [0xb5abb0, 0x9a8f93],
  [0x6d5f68, 0x544751],
  [0x4b3d48, 0x33262f],
] as const;

/** Where flung earth comes to lie: a little nearer than the walking line. */
const LYING = 6;

const PLAIN: ParticleKind = {
  frames: [Texture.WHITE],
  play: 'span',
  life: 1000,
  gravity: 0,
  drag: 0,
  flutter: 0,
  spin: 0,
  floor: Infinity,
  follows: false,
};

/** Everything that flies about in battle, except for blood. All positions count from the beast's centre. */
export class Bursts {
  readonly #ground: Particles;
  readonly #air: Particles;
  readonly #scene: Scene;
  readonly #kinds;

  constructor(scene: Scene) {
    this.#scene = scene;
    this.#ground = new Particles(scene, scene.layers.front, 240);
    this.#air = new Particles(scene, scene.layers.air, 360);
    const { textures } = scene;
    const smoke = textures.tag(fx.puff, 'smoke');
    this.#kinds = {
      // The last picture of a puff is only its outline. Thick smoke stays whole until it fades.
      smoke: {
        ...PLAIN,
        frames: [1, 2, 2, 2, 2, 2, 2].map((i) => smoke[i]!),
        life: 4600,
        drag: 0.2,
        flutter: 6,
        thins: true,
        light: 0.3,
      },
      dust: { ...PLAIN, frames: textures.tag(fx.puff, 'dust'), life: 1150, drag: 2.6, light: 0.3 },
      cloud: { ...PLAIN, frames: textures.tag(fx.puff, 'dust'), life: 1900, drag: 3.2, light: 0.3 },
      spark: { ...PLAIN, life: 520, gravity: 150, drag: 0.8 },
      ember: { ...PLAIN, life: 1700, gravity: -9, drag: 0.5, flutter: 16, light: 0.4 },
      clod: { ...PLAIN, life: 2400, gravity: 340, floor: LYING },
      scrap: {
        ...PLAIN,
        frames: textures.tag(city.debris, 'piece'),
        play: 'pick',
        life: 2600,
        gravity: 320,
        spin: 7,
        floor: LYING,
        floats: true,
      },
      feather: { ...PLAIN, life: 2600, gravity: 26, drag: 1.4, flutter: 18, floor: LYING, floats: true, light: 0.8 },
      // They hang in the air for as long as it takes to breathe in.
      spore: { ...PLAIN, life: 3200, gravity: -3, drag: 1.7, flutter: 14, light: 0.6 },
    } satisfies Record<string, ParticleKind>;
  }

  update(milliseconds: number, beastX: number): void {
    this.#ground.update(milliseconds, beastX);
    this.#air.update(milliseconds, beastX);
  }

  /** A billow, lit from the right. `black`: 0 a thin thread, 1 what burning beams give off. */
  smoke(x: number, y: number, black: number): void {
    const [lit, shaded] = SMOKE[Math.min(2, Math.floor(black * 3))]!;
    const vx = between(-9, -1);
    const vy = between(-28, -16);
    const back = this.#air.emit(this.#kinds.smoke, x - between(0, 5), y + between(0, 5), vx, vy);
    const front = this.#air.emit(this.#kinds.smoke, x + between(0, 4), y - between(0, 3), vx, vy);
    if (back) back.sprite.tint = shaded;
    if (front) front.sprite.tint = lit;
  }

  embers(x: number, y: number, width: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const bit = this.#air.emit(
        this.#kinds.ember,
        x + between(-0.5, 0.5) * width,
        y,
        between(-6, 6),
        between(-34, -14),
      );
      if (!bit) return;
      bit.sprite.tint = GLOW[i % 2]!;
    }
  }

  /** Short sparks in all directions, as of iron on iron or a burst torch. */
  sparks(x: number, y: number, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const spark = this.#air.emit(this.#kinds.spark, x, y, between(-speed, speed), between(-speed, speed * 0.3));
      if (!spark) return;
      spark.sprite.tint = GLOW[i % GLOW.length]!;
    }
  }

  /** Lumps thrown up from a spot, `power` in units per second. */
  rubble(kind: Rubble, x: number, y: number, width: number, count: number, power: number): void {
    if (kind === 'earth' && this.#atSea(x, y)) return this.#ground.spray(x, width, count, power);
    const colors = RUBBLE[kind];
    for (let i = 0; i < count; i++) {
      const side = between(-0.5, 0.5);
      const lump = this.#ground.emit(
        this.#kinds.clod,
        x + side * width,
        y,
        side * power * 1.1 + between(-12, 12),
        -power * between(0.35, 1),
      );
      if (!lump) return;
      lump.sprite.tint = colors[i % colors.length]!;
      // A few large ones among many crumbs.
      const size = i % 6 === 0 ? 4 : 1 + (i % 3);
      lump.sprite.scale.set(size, Math.ceil(size * 0.7));
    }
  }

  /** Broken boards and stones, as when a building bursts. */
  scraps(x: number, y: number, width: number, count: number, power: number): void {
    for (let i = 0; i < count; i++) {
      const side = between(-0.5, 0.5);
      this.#ground.emit(this.#kinds.scrap, x + side * width, y, side * power, -power * between(0.4, 1));
    }
  }

  dust(x: number, y: number, width: number, count: number): void {
    if (this.#atSea(x, y)) return this.#ground.spray(x, width, 2 * count, 70);
    const layer = y > -20 ? this.#ground : this.#air;
    for (let i = 0; i < count; i++) {
      const side = between(-0.5, 0.5);
      this.#puff(layer, 'dust', x + side * width, y - between(0, 5), side * 70, between(-18, -4));
    }
  }

  /** Dust that rushes along the ground to both sides of a blow. */
  ring(x: number, strength: number): void {
    const count = Math.round(12 + 14 * strength);
    if (this.#atSea(x)) return this.#ground.spray(x, 60, 3 * count, 110 + 110 * strength);
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? 1 : -1;
      const reach = between(0.25, 1);
      const layer = i % 3 ? this.#ground : this.#air;
      this.#puff(
        layer,
        'dust',
        x + side * between(4, 22),
        between(-3, 6),
        side * reach * (120 + 190 * strength),
        -between(2, 34) * (1.1 - reach) * (0.6 + strength),
      );
    }
  }

  /** A cloud that shoots up from a blow and hangs there for a while. */
  plume(x: number, width: number, count: number, power: number): void {
    if (this.#atSea(x)) return this.#ground.spray(x, width, 3 * count, 2 * power);
    for (let i = 0; i < count; i++) {
      const side = between(-0.5, 0.5);
      const layer = i % 2 ? this.#ground : this.#air;
      this.#puff(layer, 'cloud', x + side * width, between(-6, 4), side * power * 1.2, -power * between(0.3, 1));
    }
  }

  /** Dust that a roar drives along the path before it. */
  gust(x: number, width: number, count: number): void {
    if (this.#atSea(x)) return this.#ground.spray(x + width / 2, width, 2 * count, 50, 260);
    for (let i = 0; i < count; i++) {
      this.#puff(this.#ground, 'dust', x + Math.random() * width, between(-4, 6), between(160, 330), between(-22, -2));
    }
  }

  /** The breath of somebody who is below the water, just under its surface. */
  bubbles(x: number, y: number, width: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const bubble = this.#air.emit(
        this.#kinds.spark,
        x + between(-0.5, 0.5) * width,
        y,
        between(-3, 3),
        between(-26, -12),
      );
      if (bubble) bubble.sprite.tint = 0xdfe5d8;
    }
  }

  spittle(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const drop = this.#air.emit(this.#kinds.spark, x, y + between(-6, 6), between(120, 260), between(-60, 50));
      if (drop) drop.sprite.tint = 0xdfe5d8;
    }
  }

  feathers(x: number, y: number, count: number): void {
    if (this.#scene.calm) return;
    for (let i = 0; i < count; i++) {
      const feather = this.#air.emit(this.#kinds.feather, x, y, between(-50, 50), between(-50, 10));
      if (!feather) return;
      feather.sprite.tint = i % 3 ? 0x231a2b : 0x343a50;
      feather.sprite.scale.set(2, 1);
    }
  }

  /** What was a face a moment ago. `reach`: how far to both sides. */
  spores(x: number, y: number, reach: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const [side, up] = [between(-1, 1), between(-1, 0.35)];
      const spore = this.#air.emit(this.#kinds.spore, x, y, side * reach * 1.7, up * reach * 0.8);
      if (!spore) return;
      spore.sprite.tint = SPORES[i % SPORES.length]!;
      spore.sprite.scale.set(i % 5 ? 1 : 2);
    }
  }

  /** There is no earth to be thrown up there, only water. Higher up everything is as it is on land. */
  #atSea(x: number, y = 0): boolean {
    return y > -20 && this.#scene.water.wet(x);
  }

  /** Dust takes on the darkness of the land. */
  #puff(layer: Particles, kind: 'dust' | 'cloud', x: number, y: number, vx: number, vy: number): void {
    const puff = layer.emit(this.#kinds[kind], x, y, vx, vy);
    if (puff) puff.sprite.tint = tints.dust;
  }

  destroy(): void {
    this.#ground.destroy();
    this.#air.destroy();
  }
}
