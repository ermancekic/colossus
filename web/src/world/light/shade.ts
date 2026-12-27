/**
 * The only shade there is in the Dune Sea: cool light under the ribs of those who
 * have stopped there, strips of sun between them, and the white edge where all of
 * it ends. Whoever is under it takes on its color, with everything on their back.
 */
import { Container, type TextureSource } from 'pixi.js';
import { Head, MARKSLOT_STRIDE, MarkSlot } from '../../generated/layout';
import { MARK_KIND } from '../../generated/types';
import { onGround, type Camera } from '../camera';
import { DITHER } from '../land/paint';
import { approach, clamp, lerp, mixColor, smoothstep } from '../math';
import { pixelMesh, type PixelMesh } from '../pixels';
import { ON_TOP } from '../red/on-top';
import type { Tide } from '../red/tide';
import type { Moment } from '../scene';
import type { Hours } from './hours';
import type { WeatherView } from './weather';

const RIBS = MARK_KIND.indexOf('ribs');

/** The sun stands so high that the edge of a shade moves this far to the right for every unit further up. */
export const LEANS = 0.2;
/** Units from one rib to the next, and the strips of sun between two of them: where each begins, how wide and how bright it is. */
const RIB = 80;
const STRIPS = [
  [8, 15, 1],
  [33, 5, 0.7],
] as const;
/** The strips wander with the sun, units per tick of the day. */
const WANDERS = 0.05;
/** Units over which it grows dark where one comes in, and over which the light blinds whoever steps out. */
const SOFT = 16;
const BLINDS = 34;

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
/** The middle of the shade on the walking line, half of its width, and how dark it is. */
uniform vec3 uCast;
/** Columns it moves to the right for each row further up, how far the strips have wandered, and whether there are any. */
uniform vec3 uFalls;
/** How much is to be seen here of the shade, of the strips and of the edge. */
uniform vec3 uShows;
/** The light outside. */
uniform vec3 uSunlight;
/** Rows above the walking line between which it fades. */
uniform vec2 uHigh;
${DITHER}
const vec3 COOL = vec3(0.13, 0.15, 0.34);
void main() {
  vec2 cell = floor(vPixel);
  float high = -cell.y;
  float across = cell.x - uCast.x - floor(uFalls.x * high + 0.5);
  float inside = smoothstep(0.0, ${SOFT.toFixed(1)}, across + uCast.y) * step(across, uCast.y);
  float beyond = across - uCast.y;
  float edge = beyond <= 0.0 ? 0.0 : beyond < 5.0 ? 1.0 : 0.62 * exp((5.0 - beyond) / ${BLINDS.toFixed(1)});
  float at = mod(across + uFalls.y, ${RIB.toFixed(1)});
  float strip = 0.0;
${STRIPS.map(([from, wide, bright]) => `  strip += ${bright.toFixed(2)} * step(${from.toFixed(1)}, at) * step(at, ${(from + wide).toFixed(1)});`).join('\n')}
  strip *= uFalls.z * inside;
  float fades = 1.0 - smoothstep(uHigh.x, uHigh.y, high);
  vec3 amount = uCast.z * fades * uShows * vec3(inside * (1.0 - strip), strip, edge);
  // In few steps with broken edges, as it would be drawn.
  amount = floor(amount * 16.0 + dither(cell)) / 16.0;
  float light = amount.y + amount.z;
  if (amount.x + light <= 0.0) discard;
  finalColor = vec4(COOL * amount.x + uSunlight * light, min(1.0, amount.x + light));
}`;

/** By day, and under the red moon. */
const SUNLIGHT = [1, 0.97, 0.84] as const;
const MOONLIGHT = [1, 0.46, 0.36] as const;
/** Lies over whoever stands in it on the road and is a picture of their own, 0xrrggbb. */
const COOL = 0x9fabd8;

/** What there is of the hot air over the ground as long as nobody feels it. */
const COOLEST = 0.3;

/** What throws a shade, in units of the world. */
export interface Cast {
  readonly x: number;
  readonly half: number;
  /** How dark it is, 0..1. */
  readonly depth: number;
  /** The sun falls through it in strips. */
  readonly strips: boolean;
}

/** How it looks in one place: what shows of the shade, the strips and the edge, and the rows from which to which it fades. */
interface Plane {
  readonly leans: number;
  readonly shows: readonly [shade: number, strips: number, edge: number];
  readonly high: readonly [from: number, to: number];
  readonly top: number;
  readonly bottom: number;
}
/** On the road it falls towards us, and in the air it is hardly more than light in the dust. */
const ROAD: Plane = { leans: 0.75, shows: [0.36, 0.3, 0.5], high: [12, 27], top: 27, bottom: 50 };
const AIR: Plane = { leans: LEANS, shows: [0.2, 0.2, 0.3], high: [215, 300], top: 300, bottom: 6 };
const COAT: Plane = { leans: LEANS, shows: [0.44, 0.24, 0.85], high: [900, 901], top: 0, bottom: 0 };

class Plate {
  readonly view: PixelMesh;
  readonly #plane: Plane;
  readonly #uniforms;

  constructor(plane: Plane, atlas: TextureSource) {
    const { mesh, uniforms } = pixelMesh('shade', fragment, atlas, {
      uCast: { value: new Float32Array(3), type: 'vec3<f32>' },
      uFalls: { value: new Float32Array(3), type: 'vec3<f32>' },
      uShows: { value: new Float32Array(3), type: 'vec3<f32>' },
      uSunlight: { value: new Float32Array(3), type: 'vec3<f32>' },
      uHigh: { value: new Float32Array(plane.high), type: 'vec2<f32>' },
    });
    this.#plane = plane;
    this.view = mesh;
    this.#uniforms = uniforms;
    mesh.visible = false;
  }

  /** Columns to the left of its own middle and in all, rows above the walking line and in all. */
  fit(left: number, width: number, above: number, height: number): void {
    this.#uniforms.uOrigin.set([left, above]);
    this.#uniforms.uSize.set([width, height]);
  }

  /** Just large enough for a shade like this around its own middle. */
  frame({ half }: Cast): void {
    const { leans, top, bottom } = this.#plane;
    const left = half + leans * bottom + SOFT;
    this.fit(Math.ceil(left), Math.ceil(left + half + leans * top + 3 * BLINDS), top, top + bottom);
  }

  show({ half, depth, strips }: Cast, middle: number, { sun, drift, flare, sunlight }: Shade): void {
    const u = this.#uniforms;
    const [shade, strip, edge] = this.#plane.shows;
    u.uCast.set([middle, half, depth * sun]);
    u.uFalls.set([this.#plane.leans, drift, strips ? 1 : 0]);
    u.uShows.set([shade, strip, edge * flare]);
    u.uSunlight.set(sunlight);
  }
}

/** So many can be in the picture at once: two vaults, and a ship. */
const MOST = 3;

export class Shade {
  /** On the road and in the air behind the beast. Same space as `scene.layers.behind`. */
  readonly view = new Container({ label: 'shade' });
  /** The sun there is to throw it, 0..1. */
  sun = 0;
  /** How bright its edge is: it only blinds whoever moves. */
  flare = 0;
  drift = 0;
  /** How hot the Dune Sea has made us, 0..1. */
  heat = 0;
  /** How hot the air over its ground is, 0..1: by day never quite at rest. 0 in every other land. */
  swelter = 0;
  readonly sunlight = new Float32Array(3);
  /** Something else than ribs that throws one, as long as somebody says so. */
  other: Cast | null = null;
  readonly #plates: readonly { readonly road: Plate; readonly air: Plate }[];
  readonly #atlas: TextureSource;
  #coat: Plate | null = null;
  #casts: readonly Cast[] = [];
  #beastX = 0;

  constructor(atlas: TextureSource) {
    this.#atlas = atlas;
    this.#plates = Array.from({ length: MOST }, () => ({ road: new Plate(ROAD, atlas), air: new Plate(AIR, atlas) }));
    this.view.addChild(...this.#plates.flatMap(({ road, air }) => [road.view, air.view]));
  }

  /** Another journey is shown. */
  reset(): void {
    this.other = null;
    this.flare = 0;
  }

  /**
   * What lies over the own picture of a new beast and colors only what is there: so many
   * columns wide, with the middle of the beast and the walking line at `x` and `y`.
   */
  coat(x: number, y: number, width: number, height: number): PixelMesh {
    this.#coat = new Plate(COAT, this.#atlas);
    this.#coat.view.blendMode = ON_TOP;
    this.#coat.fit(x, width, y, height);
    return this.#coat.view;
  }

  /** `thrust`: units the beast has thrown itself forward. */
  update(moment: Moment, hours: Hours, { reign }: Tide, weather: WeatherView, camera: Camera, thrust = 0): void {
    const { beastX, frame, speed, dt } = moment;
    this.#beastX = beastX;
    const sand = weather.showing === 'sandstorm' ? weather.at(0) : 0;
    this.sun = (1 - hours.night) * (1 - sand);
    this.drift = Math.floor(hours.time * WANDERS);
    const heat = frame.current[Head.Heat]!;
    this.heat = Math.max(0, heat) / 1000;
    this.swelter = heat < 0 ? 0 : this.sun * lerp(COOLEST, 1, this.heat);
    this.flare = approach(this.flare, speed > 0 ? 1 : 0.4, dt / 600);
    for (let i = 0; i < 3; i++) this.sunlight[i] = lerp(SUNLIGHT[i]!, MOONLIGHT[i]!, reign);
    this.#casts = [...ribsIn(frame.current), ...(this.other ? [this.other] : [])].filter(({ depth }) => depth > 0);

    const seen = this.#casts.filter(
      ({ x, half }) => x + half + 3 * BLINDS > beastX + camera.left && x - 2 * half < beastX + camera.right,
    );
    this.#plates.forEach(({ road, air }, i) => {
      const cast = this.sun > 0 ? seen[i] : undefined;
      road.view.visible = air.view.visible = cast !== undefined;
      if (!cast) return;
      for (const plate of [road, air]) {
        plate.frame(cast);
        plate.show(cast, 0, this);
        plate.view.x = onGround(cast.x, beastX, camera.zoom);
      }
    });
    const near = seen.toSorted((a, b) => Math.abs(a.x - beastX) - a.half - Math.abs(b.x - beastX) + b.half)[0];
    if (!this.#coat) return;
    this.#coat.view.visible = this.sun > 0 && near !== undefined;
    if (near) this.#coat.show(near, Math.round(near.x - beastX - thrust), this);
  }

  /** How deep in the shade something is, 0..1, `x` units from the beast's centre and so high above the road. */
  at(x: number, high = 0): number {
    let deepest = 0;
    for (const { x: middle, half, depth, strips } of this.#casts) {
      const across = x + this.#beastX - middle - LEANS * high;
      const inside = smoothstep(0, SOFT, across + half) * (across < half ? 1 : 0);
      deepest = Math.max(deepest, depth * inside * (strips ? 1 - this.#lit(across) : 1));
    }
    return deepest * this.sun;
  }

  /** Whether something there is safe from the sun, also in a strip of it that falls between two ribs. */
  covers(x: number, high = 0): boolean {
    if (this.sun < 0.5) return true;
    return this.#casts.some((cast) => Math.abs(x + this.#beastX - cast.x - LEANS * high) < cast.half);
  }

  /** Units from the beast's centre to the edge at which the light begins, so high above the road. `null`: no shade reaches it. */
  edge(high: number): number | null {
    let nearest: number | null = null;
    for (const { x, half } of this.#casts) {
      const edge = x + half + LEANS * high - this.#beastX;
      if (nearest === null || Math.abs(edge) < Math.abs(nearest)) nearest = edge;
    }
    return this.sun > 0.5 ? nearest : null;
  }

  /** The color it lays over a picture there. */
  tint(x: number, high = 0): number {
    return mixColor(0xffffff, COOL, this.at(x, high));
  }

  /** How much sun falls between two ribs there. */
  #lit(across: number): number {
    const at = across + this.drift - RIB * Math.floor((across + this.drift) / RIB);
    return clamp(
      STRIPS.reduce((sum, [from, wide, bright]) => sum + (at >= from && at <= from + wide ? bright : 0), 0),
      0,
      1,
    );
  }
}

function ribsIn(current: Int32Array): Cast[] {
  const casts: Cast[] = [];
  for (let i = 0; i < current[Head.MarksLen]!; i++) {
    const row = current[Head.MarksAt]! + i * MARKSLOT_STRIDE;
    if (current[row + MarkSlot.Kind] !== RIBS) continue;
    casts.push({
      x: current[row + MarkSlot.X]! / 1000,
      half: current[row + MarkSlot.Width]! / 2000,
      depth: 1,
      strips: true,
    });
  }
  return casts;
}
