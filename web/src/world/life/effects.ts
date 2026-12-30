import { Texture } from 'pixi.js';
import { city, fx } from '../../assets/manifest';
import type { SiteKind } from '../../generated/types';
import { tints } from '../land/dusk';
import { mixColor } from '../math';
import type { Scene } from '../scene';
import { Particles, type ParticleKind } from './particles';
import { between } from './rows';

/** What comes out of a mouth with the Gray Fever. */
const COUGH = 0xd8cf86;
/** Crumbs that fly when somebody works on something, in the colors of the material. */
const CRUMBS = {
  wood: [0xc2a06c, 0x93704f, 0xe6cf93],
  stone: [0xaebabb, 0x7f8c9c, 0xdfe5d8],
  berries: [0xbd3f43, 0xe8785a, 0x568a45],
  leaves: [0x8fb14a, 0x568a45, 0x76c1ae],
  cloth: [0xbd3f43, 0xf7b733, 0x76c1ae, 0xf0deb4],
  ice: [0xf4fbff, 0xbfe0ef, 0x7fb0d3],
} as const;
export type Crumb = keyof typeof CRUMBS;

export const CRUMB_OF_SITE: Record<SiteKind, Crumb> = {
  grove: 'wood',
  rock: 'stone',
  berries: 'berries',
  herbs: 'leaves',
  travellers: 'leaves',
};

/** In the light, and in the shade of the grain before it. */
const SAND = [0xf9e4b2, 0xd5a863, 0xba8b50] as const;

/** Where things come to lie: a little nearer than the walking line, but behind the grass in front. */
const LYING = 5;

const STILL: ParticleKind = {
  frames: [],
  play: 'span',
  life: 1000,
  gravity: 0,
  drag: 0,
  flutter: 0,
  spin: 0,
  floor: Infinity,
  follows: false,
};

/** Everything small that flies about. All positions count from the beast's centre. */
export class Effects {
  readonly #ground: Particles;
  readonly #air: Particles;
  readonly #scene: Scene;
  readonly #kinds;

  constructor(scene: Scene) {
    this.#ground = new Particles(scene, scene.layers.front, 160);
    this.#air = new Particles(scene, scene.layers.air, 300);
    this.#scene = scene;
    const { textures } = scene;
    const floating: ParticleKind = { ...STILL, follows: true, drag: 1.2, flutter: 5 };
    this.#kinds = {
      smoke: { ...STILL, frames: textures.tag(fx.puff, 'smoke'), life: 2600, drag: 0.5, flutter: 3, light: 0.35 },
      steam: { ...STILL, frames: textures.tag(fx.puff, 'smoke'), life: 1500, drag: 0.9, flutter: 9, light: 0.3 },
      dust: { ...STILL, frames: textures.tag(fx.puff, 'dust'), life: 750, drag: 3, light: 0.3 },
      leaf: {
        ...STILL,
        frames: textures.tag(fx.leaf, 'turn'),
        play: 'loop',
        life: 9000,
        gravity: 4,
        drag: 0.25,
        flutter: 14,
        floor: LYING,
        floats: true,
        light: 1,
      },
      debris: {
        ...STILL,
        frames: textures.tag(city.debris, 'piece'),
        play: 'pick',
        life: 2600,
        gravity: 320,
        spin: 7,
        floor: LYING,
        floats: true,
      },
      confetti: {
        ...STILL,
        frames: [Texture.WHITE],
        life: 1800,
        gravity: 70,
        drag: 1.6,
        flutter: 22,
        follows: true,
        light: 0.6,
      },
      crumb: { ...STILL, frames: [Texture.WHITE], life: 650, gravity: 260, floor: LYING },
      grain: {
        ...STILL,
        frames: [Texture.WHITE],
        life: 1500,
        gravity: 130,
        drag: 0.3,
        flutter: 3,
        floor: LYING,
        light: 0.4,
      },
      crumbOnBack: { ...STILL, frames: [Texture.WHITE], life: 500, gravity: 220, follows: true },
      ember: { ...STILL, frames: [Texture.WHITE], life: 1300, gravity: -6, drag: 0.4, flutter: 11, light: 0.45 },
      heart: { ...floating, frames: textures.tag(fx.heart, 'rise'), play: 'loop', life: 1700 },
      note: { ...floating, frames: textures.tag(fx.note, 'kind'), play: 'pick', life: 1900 },
      anger: { ...floating, frames: textures.tag(fx.anger, 'pulse'), play: 'loop', life: 800, flutter: 0 },
      breath: { ...STILL, frames: textures.tag(fx.breath, 'blow'), life: 1100, drag: 1, follows: true },
      mist: { ...STILL, frames: textures.tag(fx.puff, 'smoke').slice(0, 2), life: 700, drag: 1.2, follows: true },
    } satisfies Record<string, ParticleKind>;
  }

  update(milliseconds: number, beastX: number): void {
    this.#ground.update(milliseconds, beastX);
    this.#air.update(milliseconds, beastX);
  }

  smoke(x: number, y: number): void {
    const puff = this.#air.emit(this.#kinds.smoke, x, y, between(-7, -2), between(-17, -12));
    if (puff) puff.sprite.tint = tints.smoke;
  }

  /** Rain on something hot: white, quick and gone at once. */
  steam(x: number, y: number, width: number): void {
    const puff = this.#air.emit(
      this.#kinds.steam,
      x + between(-0.5, 0.5) * width,
      y,
      between(-9, 9),
      between(-34, -20),
    );
    if (puff) puff.sprite.tint = mixColor(tints.smoke, 0xffffff, 0.5);
  }

  ember(x: number, y: number): void {
    const ember = this.#air.emit(this.#kinds.ember, x + between(-6, 6), y, between(-3, 3), between(-20, -10));
    if (ember) ember.sprite.tint = Math.random() < 0.6 ? 0xf7b733 : 0xe8785a;
  }

  /** A flat cloud, `width` wide, that spreads from the middle. At sea it is water that flies. */
  dust(x: number, y: number, width: number, count: number): void {
    if (y > -20 && this.#scene.water.wet(x)) return this.#ground.spray(x, width, 2 * count, 70);
    const layer = y > -20 ? this.#ground : this.#air;
    for (let i = 0; i < count; i++) {
      const part = between(-0.5, 0.5);
      const puff = layer.emit(this.#kinds.dust, x + part * width, y - between(1, 5), part * 60, between(-14, -4));
      if (puff) puff.sprite.tint = tints.dust;
    }
  }

  /** Sand that trickles down from an edge so many units wide. */
  sand(x: number, y: number, width: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const at = x + between(-0.5, 0.5) * width;
      const grain = this.#air.emit(this.#kinds.grain, at, y, between(-5, 3), between(0, 26));
      if (!grain) return;
      grain.sprite.tint = SAND[i % SAND.length]!;
      grain.sprite.scale.set(1, 1 + (i % 2));
    }
  }

  leaves(x: number, y: number, width: number, height: number, count: number): void {
    if (this.#scene.calm) return;
    for (let i = 0; i < count; i++) {
      const dx = between(-0.5, 0.5);
      this.#air.emit(this.#kinds.leaf, x + dx * width, y - between(0, height), dx * 30, between(-12, 6));
    }
  }

  /** Scraps of colored cloth, thrown up when something is finished. */
  confetti(x: number, y: number, width: number, count = 22): void {
    if (this.#scene.calm) return;
    for (let i = 0; i < count; i++) {
      const dx = between(-0.5, 0.5);
      const scrap = this.#air.emit(this.#kinds.confetti, x + dx * width, y, dx * 130, between(-95, -45));
      if (!scrap) return;
      scrap.sprite.tint = CRUMBS.cloth[i % CRUMBS.cloth.length]!;
      scrap.sprite.scale.set((i % 2) + 1, 1);
    }
  }

  debris(x: number, y: number, width: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const dx = between(-0.5, 0.5);
      this.#ground.emit(this.#kinds.debris, x + dx * width, y, dx * 130, between(-150, -60));
    }
  }

  /** `side`: direction the tool strikes, crumbs fly back from there. */
  crumbs(crumb: Crumb, x: number, y: number, side: number, count: number): void {
    const onBack = y < -20;
    const colors = CRUMBS[crumb];
    for (let i = 0; i < count; i++) {
      const [layer, kind] = onBack ? [this.#air, this.#kinds.crumbOnBack] : [this.#ground, this.#kinds.crumb];
      const bit = layer.emit(kind, x, y, -side * between(-10, 45), between(-75, -30));
      if (!bit) return;
      bit.sprite.tint = colors[i % colors.length]!;
      bit.sprite.scale.set(i % 3 === 0 ? 2 : 1);
    }
  }

  hearts(x: number, y: number, width: number, count: number): void {
    for (let i = 0; i < count; i++) {
      this.#air.emit(this.#kinds.heart, x + between(-0.5, 0.5) * width, y + between(-6, 6), 0, between(-42, -24));
    }
  }

  note(x: number, y: number): void {
    this.#air.emit(this.#kinds.note, x, y, between(-14, 6), between(-34, -24));
  }

  anger(x: number, y: number): void {
    this.#air.emit(this.#kinds.anger, x + between(-14, 14), y + between(-8, 8), 0, -12);
  }

  breath(x: number, y: number): void {
    this.#air.emit(this.#kinds.breath, x, y, 16, 3);
  }

  /** The breath of a person: a little cloud before the mouth. */
  mist(x: number, y: number, direction: number): void {
    this.#air.emit(this.#kinds.mist, x, y, 5 * direction, -5);
  }

  /** Two yellow clouds before a mouth, not white like breath in the cold. */
  cough(x: number, y: number, direction: number): void {
    for (const [ahead, speed] of [
      [0, 9],
      [3, 15],
    ] as const) {
      const cloud = this.#air.emit(this.#kinds.mist, x + ahead * direction, y - ahead / 3, speed * direction, -4);
      if (cloud) cloud.sprite.tint = COUGH;
    }
  }

  destroy(): void {
    this.#ground.destroy();
    this.#air.destroy();
  }
}
