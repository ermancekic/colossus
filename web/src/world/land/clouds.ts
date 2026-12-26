import { Container, Sprite } from 'pixi.js';
import { landExtras } from '../../assets/manifest';
import type { Camera } from '../camera';
import type { WeatherView } from '../light/weather';
import { hash } from '../math';
import type { TextureStore } from '../scene';
import { Distant } from './distant';
import type { Color } from './backdrop';
import { overcast } from './veil';

interface Kind {
  readonly spec: (typeof landExtras)['cloud-0'];
  /** Units per second against the walk. */
  readonly drift: number;
  /** Lowest and highest place of its upper edge above the walking line. */
  readonly low: number;
  readonly high: number;
}

/** High up, behind the mountains. */
const HIGH: readonly Kind[] = [
  { spec: landExtras['cloud-0'], drift: 2.2, low: 380, high: 455 },
  { spec: landExtras['cloud-1'], drift: 1.7, low: 330, high: 440 },
  { spec: landExtras['cloud-2'], drift: 1.2, low: 270, high: 400 },
  { spec: landExtras['cloud-3'], drift: 0.9, low: 250, high: 350 },
];
/** Small ones pass before the highest mountains, that is what makes those so large. */
const LOW: readonly Kind[] = [
  { spec: landExtras['cloud-2'], drift: 3.4, low: 160, high: 270 },
  { spec: landExtras['cloud-3'], drift: 2.8, low: 150, high: 310 },
  { spec: landExtras['cloud-3'], drift: 3.8, low: 190, high: 240 },
];

/** A row of clouds that sail by themselves, also while the game is paused. */
export class Clouds {
  readonly view = new Container();
  readonly #parallax: number;
  readonly #sink: number;
  readonly #span: number;
  readonly #clouds;
  #time = 0;

  constructor(
    textures: TextureStore,
    kinds: readonly Kind[],
    count: number,
    span: number,
    parallax: number,
    sink: number,
  ) {
    this.#parallax = parallax;
    this.#sink = sink;
    this.#span = span;
    this.#clouds = Array.from({ length: count }, (_, i) => {
      const kind = kinds[i % kinds.length]!;
      const sprite = new Sprite(textures.one(kind.spec));
      sprite.y = -Math.round(kind.high + (kind.low - kind.high) * hash(i, 1));
      this.view.addChild(sprite);
      return { sprite, drift: kind.drift * (0.8 + 0.4 * hash(i, 2)), start: ((i + hash(i, 3) * 0.7) / count) * span };
    });
  }

  static high = (textures: TextureStore) => new Clouds(textures, HIGH, 9, 1900, 0.014, 0.31);
  static low = (textures: TextureStore) => new Clouds(textures, LOW, 7, 2100, 0.028, 0.36);

  update(beastX: number, ms: number, camera: Camera): void {
    this.#time += ms / 1000;
    const { zoom } = camera;
    this.view.scale.set(zoom);
    this.view.position.set(camera.homeX, camera.homeY + camera.sink(this.#sink, this.#parallax));
    const far = beastX * this.#parallax + camera.x * this.#parallax;
    for (const { sprite, drift, start } of this.#clouds) {
      const x = start - drift * this.#time - far;
      sprite.x = Math.round((x - Math.floor(x / this.#span) * this.#span - this.#span / 2) * zoom) / zoom;
    }
  }

  /** Those before a front are lost in it. */
  dissolve(weather: WeatherView): void {
    for (const { sprite } of this.#clouds) sprite.alpha = 1 - overcast(weather, sprite.x + sprite.width / 2);
  }
}

/** Cloud mountains on the horizon: kind, start in units, height of the foot above the walking line, drift. */
const TOWERS = [
  { kind: 'tower-0', start: 160, foot: 150, drift: 0.5 },
  { kind: 'tower-1', start: 820, foot: 128, drift: 0.72 },
  { kind: 'tower-0', start: 1430, foot: 118, drift: 0.44 },
  { kind: 'tower-1', start: 1880, foot: 170, drift: 0.6 },
] as const;
const TOWER_SPAN = 2300;
const TOWER_PARALLAX = 0.01;
const TOWER_SINK = 0.29;

/** Clouds as large as mountains, behind the mountains. */
export class Towers {
  readonly view = new Container();
  readonly #towers;
  #time = 0;

  constructor(textures: TextureStore) {
    this.#towers = TOWERS.filter(({ kind }) => textures.has(landExtras[kind])).map((tower) => {
      const picture = new Distant(textures.one(landExtras[tower.kind]), 0.3);
      this.view.addChild(picture.view);
      return { ...tower, picture };
    });
  }

  tint(air: Color): void {
    for (const { picture } of this.#towers) picture.haze(air, 0.12, 0.5, 40);
  }

  update(beastX: number, ms: number, frost: number, camera: Camera): void {
    this.#time += ms / 1000;
    for (const { start, foot, drift, picture } of this.#towers) {
      const x = start - drift * this.#time - beastX * TOWER_PARALLAX;
      const wrapped = x - Math.floor(x / TOWER_SPAN) * TOWER_SPAN - TOWER_SPAN / 2;
      picture.place(wrapped, -foot, TOWER_PARALLAX, TOWER_SINK, 1, frost, camera);
    }
  }
}

/**
 * Clouds right before the eye, so high up that they are only met on the way
 * down at the beginning of a journey. `foot`: height above the walking line.
 */
const NEAR = [
  { kind: 'cloud-0', x: 60, foot: 900, share: 1.5 },
  { kind: 'tower-1', x: -300, foot: 1090, share: 2 },
  { kind: 'tower-0', x: 430, foot: 1180, share: 2.3 },
  { kind: 'cloud-1', x: -120, foot: 700, share: 1.7 },
] as const;

export class NearClouds {
  readonly view = new Container();
  readonly #clouds;

  constructor(textures: TextureStore) {
    this.#clouds = NEAR.map((cloud) => ({
      ...cloud,
      sprite: this.view.addChild(new Sprite(textures.one(landExtras[cloud.kind]))),
    }));
  }

  update(camera: Camera): void {
    const { zoom, homeX, homeY } = camera;
    this.view.visible = camera.y > 60;
    if (!this.view.visible) return;
    this.view.scale.set(zoom);
    for (const { sprite, x, foot, share } of this.#clouds) {
      sprite.position.set((homeX - camera.slide(share)) / zoom + x, (homeY + camera.sink(share, 0)) / zoom - foot);
    }
  }
}
