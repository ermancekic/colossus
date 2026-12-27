import { CanvasSource, Particle, ParticleContainer, Rectangle, Texture } from 'pixi.js';
import type { Weather } from '../../generated/types';
import type { Camera } from '../camera';
import { hash } from '../math';
import type { Moment } from '../scene';
import type { WeatherView } from './weather';

/** Pixels to the side per pixel down, from upright to nearly flat, and how many pixels long a streak is. */
const SLANTS = [0, 0.17, 0.34, 0.5, 0.75, 1, 1.6, 2.6, 5] as const;
const LENGTHS = [6, 10, 16] as const;
const CELL = 16;
/** What a drop leaves behind for a moment: a crown, or a ring that widens in a puddle. */
const CROWN = [
  ['.....', '#...#', '.#.#.'],
  ['#...#', '.....', '..#..'],
] as const;
const RING = [
  ['.....', '.###.', '.....'],
  ['.###.', '#...#', '.###.'],
  ['.#####.', '#.....#', '.#####.'],
] as const;

interface Kind {
  /** Drops or grains that are in the air at once. */
  readonly count: number;
  /** Units per second they fall, and how far a full wind carries them in that time. */
  readonly falls: number;
  readonly drifts: number;
  readonly tint: number;
  readonly alpha: number;
  readonly splashes: boolean;
}
/** What falls or flies in each weather. A fog brings nothing of the kind. */
const KINDS: Readonly<Partial<Record<Weather, Kind>>> = {
  rain: { count: 250, falls: 470, drifts: 950, tint: 0xdbe6ee, alpha: 0.6, splashes: true },
  storm: { count: 230, falls: 540, drifts: 1050, tint: 0xc3d1e2, alpha: 0.6, splashes: true },
  sandstorm: { count: 250, falls: 70, drifts: 1300, tint: 0xffe2a6, alpha: 0.75, splashes: false },
};
const MOST = 250;
/** This share of them flies close to the eye: longer, faster and paler, and lands somewhere below the picture. */
const NEAR = { share: 0.35, faster: 1.4, paler: 0.6 } as const;
/** The rows below the walking line on which the others land: first the road, then the grass before it. */
const LANDS = [-11, 30] as const;
const ROAD_ENDS = 13;
const SPLASH_MS = 85;
/** They come in from so far outside the picture. */
const MARGIN = 20;

interface Drop {
  readonly quad: Particle;
  readonly near: boolean;
  /** Its own part of the speed, and how strong a weather it takes to be there at all, 0..1. */
  readonly pace: number;
  readonly luck: number;
  /** World position and row, and the row on which it lands. */
  x: number;
  y: number;
  lands: number;
  /** Milliseconds since it landed, below 0 while it falls. */
  landed: number;
}

/** All streaks and splashes on one canvas, white: the weather gives them their color. */
function paint() {
  const canvas = document.createElement('canvas');
  const rows = LENGTHS.length + 1;
  [canvas.width, canvas.height] = [SLANTS.length * CELL, rows * CELL];
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(canvas.width, canvas.height);
  const dot = (x: number, y: number) => image.data.set([255, 255, 255, 255], 4 * (y * canvas.width + x));
  const source = new CanvasSource({ resource: canvas, scaleMode: 'nearest' });
  const cut = (x: number, y: number, width: number, height: number) =>
    new Texture({ source, frame: new Rectangle(x, y, width, height) });
  const streaks = LENGTHS.map((length, row) =>
    SLANTS.map((slant, column) => {
      for (let i = 0; i < length; i++) {
        // The upper end lies on the right, where the wind comes from.
        const [x, up] = slant < 1 ? [Math.floor(i * slant), i] : [i, Math.floor(i / slant)];
        dot(column * CELL + x, (row + 1) * CELL - 1 - up);
      }
      return cut(column * CELL, row * CELL, CELL, CELL);
    }),
  );
  const stamp = (signs: readonly string[], column: number) => {
    const top = (rows - 1) * CELL;
    signs.forEach((line, y) => [...line].forEach((sign, x) => sign === '#' && dot(column * CELL + x, top + y)));
    return cut(column * CELL, top, signs[0]!.length, signs.length);
  };
  const crown = CROWN.map(stamp);
  const ring = RING.map((signs, i) => stamp(signs, CROWN.length + i));
  context.putImageData(image, 0, 0);
  return { streaks, crown, ring };
}

/**
 * Rain and sand. A drop falls on its own spot of the road and leaves a ring
 * there, so the rain belongs to the land and not to the glass before the eye.
 * How many fall depends on the place: one sees a front come down the road.
 */
export class Downfall {
  readonly view: ParticleContainer;
  readonly #pictures = paint();
  readonly #drops: readonly Drop[];

  constructor() {
    const texture = this.#pictures.streaks[0]![0]!;
    this.#drops = Array.from({ length: MOST }, (_, i) => ({
      quad: new Particle({ texture, alpha: 0 }),
      near: hash(i, 31) < NEAR.share,
      pace: 0.85 + 0.3 * hash(i, 32),
      luck: hash(i, 33),
      x: NaN,
      y: 0,
      lands: 0,
      landed: -1,
    }));
    this.view = new ParticleContainer({
      particles: this.#drops.map(({ quad }) => quad),
      dynamicProperties: { vertex: true, position: true, uvs: true, color: true },
      visible: false,
    });
    // What never changes about them is handed over only this once.
    this.view.update();
  }

  update(weather: WeatherView, { beastX, dt }: Moment, camera: Camera): void {
    const kind = weather.shown > 0 && weather.road.from < camera.right ? KINDS[weather.showing!] : undefined;
    this.view.visible = kind !== undefined;
    if (!kind) return;
    this.view.scale.set(camera.zoom);
    this.view.position.set(camera.centerX, camera.groundY);
    this.#drops.forEach((drop, i) => {
      if (Number.isNaN(drop.x)) this.#enter(drop, kind, weather, beastX, camera, true);
      if (drop.landed >= 0) this.#splash(drop, dt);
      else this.#fall(drop, kind, weather, beastX, dt / 1000);
      const x = drop.x - beastX;
      if (drop.landed > RING.length * SPLASH_MS || x < camera.left - MARGIN) {
        this.#enter(drop, kind, weather, beastX, camera, false);
        this.#fall(drop, kind, weather, beastX, 0);
      }
      const { quad } = drop;
      const there = i < kind.count && drop.luck < weather.at(x);
      quad.alpha = there ? kind.alpha * (drop.near ? NEAR.paler : 1) : 0;
      quad.tint = kind.tint;
      quad.x = Math.round((x - quad.texture.width / 2) * camera.zoom) / camera.zoom;
      quad.y = Math.round((drop.y - quad.texture.height) * camera.zoom) / camera.zoom;
    });
  }

  /** Comes in at the upper edge, or from ahead if the wind is strong. `anywhere`: it has been falling for a while. */
  #enter(drop: Drop, kind: Kind, weather: WeatherView, beastX: number, camera: Camera, anywhere: boolean): void {
    const [left, right] = [camera.left - MARGIN, camera.right + MARGIN];
    const top = -camera.groundY / camera.zoom;
    const bottom = top + camera.height / camera.zoom + MARGIN;
    const across = kind.drifts * Math.abs(weather.drives(right)) * (bottom - top);
    const above = kind.falls * (right - left);
    const ahead = !anywhere && Math.random() * (across + above) < across;
    drop.x = beastX + (ahead ? right : left + Math.random() * (right - left));
    drop.y = ahead || anywhere ? top + Math.random() * (bottom - top) : top;
    drop.lands = drop.near || !kind.splashes ? bottom : LANDS[0] + (LANDS[1] - LANDS[0]) * Math.random();
    drop.landed = -1;
  }

  #fall(drop: Drop, { falls, drifts, splashes }: Kind, weather: WeatherView, beastX: number, seconds: number): void {
    const pace = drop.pace * (drop.near ? NEAR.faster : 1);
    const wind = drifts * weather.drives(drop.x - beastX);
    drop.x += wind * pace * seconds;
    drop.y += falls * pace * seconds;
    if (drop.y < drop.lands) {
      const slant = Math.abs(wind) / falls;
      let column = 0;
      while (column < SLANTS.length - 1 && slant > (SLANTS[column]! + SLANTS[column + 1]!) / 2) column++;
      // Grains are short, and no two drops are alike.
      const length = splashes ? (drop.near ? 2 : drop.luck * 7 < 3 ? 0 : 1) : drop.near ? 1 : 0;
      drop.quad.texture = this.#pictures.streaks[length]![column]!;
      return;
    }
    drop.y = drop.lands;
    drop.landed = 0;
  }

  #splash(drop: Drop, ms: number): void {
    const { crown, ring } = this.#pictures;
    // Every other one falls into a puddle.
    const frames = drop.lands < ROAD_ENDS && (drop.luck * 10) % 1 < 0.6 ? ring : crown;
    drop.quad.texture = frames[Math.floor(drop.landed / SPLASH_MS)] ?? frames.at(-1)!;
    drop.landed += ms;
  }
}
