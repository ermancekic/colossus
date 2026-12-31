import type { Texture } from 'pixi.js';
import type { Camera } from '../camera';
import { BLOTCHES, pixelMesh, writeFrame, type PixelMesh } from '../pixels';
import { lerp } from '../math';
import { DUSK, dusk } from './dusk';
import { DITHER, PALE_BEHIND_FROST } from './paint';
import { VEIL, veil } from './veil';

/**
 * `SEAM`: changes to the next landscape at an exact spot on the ground.
 * `LONE`: the picture is there only once, its ends go on mirrored.
 * `SHADE`: clouds throw their shadows on it. `QUAKE`: shivers under the feet.
 * `RARE`: single things are missing in most repetitions of the picture.
 * `WET`: the road, on which rain gathers in puddles.
 * `DEEP`: its last rows come again and again below it.
 */
type Feature = 'SEAM' | 'SHADE' | 'QUAKE' | 'LONE' | 'RARE' | 'WET' | 'DEEP';

/** So many rows at the foot of a picture that is `DEEP`. The last of them fits onto the first. */
export const DEEP_ROWS = 64;

/** A thing that would soon be known by heart if it came with every repetition of the picture. */
export interface Rare {
  /** Its first column, and the one behind its last. */
  readonly from: number;
  readonly to: number;
  /** It is there once in so many repetitions, and in the how manieth of them. */
  readonly every: number;
  readonly nth: number;
}
/** So many of them can be in one picture. */
const RARITIES = 3;

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
uniform sampler2D uAtlas;
uniform float uZoom;
/** Screen pixels this layer has moved, within one tile. */
uniform float uShift;
uniform vec4 uHere;
/** First and last column to draw, in art pixels from the middle. */
uniform vec2 uSpan;
/** Column up to which everything is frozen, and how many columns before it the first patches lie. */
uniform float uFrost;
uniform float uHoar;
/** Air in front of the layer: color, and how much of it at the foot. The last one is its share at the top. */
uniform vec4 uHaze;
uniform float uHazeTop;
/** How much of the darkness reaches it, and how much of the red light in it. */
uniform float uDusky;
uniform float uShine;
/** How near it is, 0 on the horizon and 1 on the road, and how high its last row lies above the walking line. */
uniform vec2 uDepth;
/** Pixels by which a storm bends what stands on it, at the top. */
uniform float uBend;
#ifdef SEAM
uniform vec4 uAhead;
/** Column where the landscape ahead begins, width of the ragged edge, how much of it has appeared. */
uniform vec3 uSeam;
/** The frozen look of the layer, and that of the landscape ahead. Width 0: only paler. */
uniform vec4 uRime;
uniform vec4 uRimeAhead;
#endif
#ifdef SHADE
/** Shadows of clouds: how dark, columns they have moved, columns of the land per unit. */
uniform vec3 uShade;
#endif
#if defined(LONE) || defined(RARE) || defined(WET)
/** Columns that have gone by before the current tile. */
uniform float uLap;
#endif
#ifdef RARE
/** Things that are only in some tiles, here and then ahead: first column, the one behind the last, every how many, which. */
uniform vec4 uRare[${2 * RARITIES}];
#endif
#if defined(RARE) || defined(DEEP)
/** Rows the picture lies lower, here and ahead. */
uniform vec2 uLower;
#endif
#ifdef QUAKE
/** Two footfalls: column, strength in pixels, phase. */
uniform vec3 uQuake[2];
#endif
${DITHER}
${PALE_BEHIND_FROST}
${DUSK}
${BLOTCHES}
${VEIL}

/** Whether this pixel is frozen: beyond the edge all of it, before it more and more patches. */
bool icy(vec2 cell, float grain) {
  float ahead = cell.x - uFrost;
  if (frozen(ahead, grain)) return true;
  return uHoar > 1.0 && ahead < uHoar && blotch(cell * vec2(0.5, 1.0)) > 0.12 + 0.88 * ahead / uHoar;
}

#ifdef LONE
float swing(float along, float reach) {
  float at = mod(along, 2.0 * reach);
  return at < reach ? at : 2.0 * reach - 1.0 - at;
}
/** Beyond the ends only the outer parts are repeated, so that there is never a second sun. */
float tile(float column, float width) {
  column += uLap;
  if (column < 0.0) return swing(-column - 1.0, 300.0);
  if (column >= width) return width - 1.0 - swing(column - width, 140.0);
  return column;
}
#else
float tile(float column, float width) {
  // From the middle of the column: at its edge rounding could end up one tile too far.
  return floor(mod(column + 0.5, width));
}
#endif

vec4 pick(vec4 place, vec2 cell) {
#ifdef DEEP
  float below = cell.y - place.w;
  float row = below < 0.0 ? cell.y : place.w - ${DEEP_ROWS}.0 + mod(below, ${DEEP_ROWS}.0);
#else
  float row = clamp(cell.y, 0.0, place.w - 1.0);
#endif
  return texelFetch(uAtlas, ivec2(place.xy + vec2(tile(cell.x, place.z), row)), 0);
}

#ifdef RARE
bool lacking(vec2 cell, float width, int first) {
  float column = tile(cell.x, width);
  float lap = floor((cell.x + uLap + 0.5) / width);
  for (int i = first; i < first + ${RARITIES}; i++) {
    if (column >= uRare[i].x && column < uRare[i].y && mod(lap, uRare[i].z) != uRare[i].w) return true;
  }
  return false;
}
#endif

#ifdef WET
/** Smooth hills and hollows, wider than high. */
float hollow(vec2 at) {
  vec2 corner = floor(at);
  vec2 part = fract(at);
  part *= part * (3.0 - 2.0 * part);
  return mix(
    mix(scatter(corner), scatter(corner + vec2(1.0, 0.0)), part.x),
    mix(scatter(corner + vec2(0.0, 1.0)), scatter(corner + vec2(1.0, 1.0)), part.x),
    part.y);
}
/** The first rows of the road and the last ones. */
const vec2 ROAD = vec2(3.0, 27.0);
/** Wet earth is darker and shines, and in the hollows of the road the water stands. */
vec3 flooded(vec3 color, vec2 cell, float wet) {
  vec2 spot = vec2(cell.x + uLap, cell.y);
  color *= 1.0 - 0.3 * wet;
  float road = smoothstep(ROAD.x - 2.0, ROAD.x + 3.0, cell.y) * (1.0 - smoothstep(ROAD.y - 4.0, ROAD.y + 2.0, cell.y));
  float deep = 0.78 * hollow(spot / vec2(42.0, 5.5)) + 0.22 * hollow(spot / vec2(9.0, 2.0) + 40.0);
  deep = deep * road - 1.0 + 0.4 * wet;
  float glitter = scatter(vec2(floor(spot.x / 5.0), spot.y + 0.37 * uWet.z));
  if (deep < 0.0) return deep > -0.035 ? color * 0.72 : color + uSheen * wet * road * 0.16 * step(0.9, scatter(floor(spot / vec2(4.0, 1.0))));
  // The far bank lies in the water as a dark line, further in it is only sky.
  vec3 water = mix(color * 0.6, uSheen, 0.42 + 0.3 * smoothstep(0.0, 0.1, deep));
  return water + 0.22 * step(0.93, glitter) * step(0.04, deep);
}
#endif

void main() {
  vec2 cell = floor(vec2(vPixel.x + uShift, vPixel.y) / uZoom);
  float grain = dither(cell);
  float across = floor(vPixel.x / uZoom) + (grain - 0.5) * 48.0;
  if (across < uSpan.x || across >= uSpan.y) discard;
  vec2 from = cell;
  float reach = clamp(1.0 - cell.y / uHere.w, 0.0, 1.0);
  float column = vPixel.x / uZoom;
  if (uBend > 0.0) from.x -= floor(uBend * reach * blown(column) + 0.5);
  if (uSwelter.x > 0.0) from.x += floor(swims(uDepth.y + uHere.w - cell.y, uDepth.x) + 0.5);
#ifdef QUAKE
  // What stands on the ground trembles more the higher it reaches.
  for (int i = 0; i < 2; i++) {
    float away = cell.x - uQuake[i].x;
    float force = uQuake[i].y * exp(-away * away / 2600.0) * reach;
    from.x += floor(force * sin(uQuake[i].z - abs(away) * 0.11 + floor(cell.x / 5.0)) + 0.5);
  }
#endif
#ifdef SEAM
  bool beyond = grain < uSeam.z && cell.x - uSeam.x > (grain - 0.5) * uSeam.y;
#endif
#ifdef RARE
  if (lacking(cell, beyond ? uAhead.z : uHere.z, beyond ? ${RARITIES} : 0)) discard;
#endif
#if defined(RARE) || defined(DEEP)
  from.y -= beyond ? uLower.y : uLower.x;
#endif
#ifdef DEEP
  if (from.y < 0.0) discard;
#endif
  vec4 color = pick(uHere, from);
#ifdef SEAM
  if (beyond) color = pick(uAhead, from);
  if (uRime.z > 0.0 && icy(cell, grain)) color = pick(beyond ? uRimeAhead : uRime, from);
#endif
  if (color.a == 0.0) discard;
#ifdef SHADE
  float along = (cell.x + uShade.y) * uShade.z;
  float cloud = sin(along * 0.0095 + 1.6 * sin(along * 0.0031)) + 0.55 * sin(along * 0.021 + cell.y * 0.045 + 2.0);
  color.rgb *= 1.0 - uShade.x * floor(3.0 * smoothstep(0.25, 1.1, cloud) + grain) / 3.0;
#endif
  float wet = soaked(column);
#ifdef WET
  if (wet > 0.0) color.rgb = flooded(color.rgb, cell, wet);
#else
  color.rgb *= 1.0 - 0.16 * wet * uDepth.x;
#endif
  color.rgb = mix(color.rgb, uHaze.rgb * color.a, uHaze.a * mix(1.0, uHazeTop, reach));
  if (uVeil.a > 0.0) {
    float thick = veiled(vec2(column, uDepth.y + uHere.w - cell.y), uDepth.x);
    color.rgb = mix(color.rgb, uVeil.rgb * color.a, floor(thick * 40.0 + grain) / 40.0);
    if (uRain.z > 0.0) color.rgb += color.a * thick * drizzle(vec2(column, uDepth.y + uHere.w - cell.y));
  }
#ifdef SEAM
  if (uRime.z == 0.0) color = pale(color, icy(cell, grain) ? -1e4 : 1e4, grain);
#else
  color = pale(color, cell.x - uFrost, grain);
#endif
  finalColor = smouldering(color, uDusky, uShine);
}`;

/** What stands near keeps more of its colors in the dark. */
const DUSKY_NEAR = 0.5;

/** Screen pixels drawn beyond the sides, so that rounding never uncovers them. */
const MARGIN = 8;

export interface LayerOptions {
  /** How far the layer moves per unit the beast walks. */
  parallax: number;
  /** How far it sinks per unit the camera rises. */
  sink: number;
  /** Lower edge of the picture above the walking line, in units. */
  foot: number;
  /** How much of its color it loses behind the frost. */
  pale?: number;
  /** Rows it goes on below the picture, so that a high camera sees no gap. Nothing is drawn below the edge of the screen. */
  below?: number;
  /** It is so near that it stays at the lower edge of the screen when the picture rises. */
  clings?: boolean;
  /** Height above the walking line up to which nearer planes hide it while the camera is low. Saves painting it. */
  covered?: number;
  /** How much its bright sides shine under the red moon, 0..1. */
  shine?: number;
  features?: readonly Feature[];
  /** Units per second it drifts by itself, against the walk. */
  drift?: number;
  /** Pixels by which a storm bends what stands on it, at the top. */
  bends?: number;
}

const NOWHERE = 1e6;
/** Up to this height of the camera the planes in front cover the feet of those behind. */
const LOW = 30;

/**
 * One plane of the landscape as a single quad. The shader repeats the
 * picture, moves it by whole screen pixels and switches from one landscape to
 * the next, so a layer costs one draw call and no work per tile.
 */
export class LandLayer {
  readonly view: PixelMesh;
  /** Units it lies lower than usual. */
  sunk = 0;
  readonly #options: LayerOptions;
  readonly #uniforms;
  readonly #tile: number;
  readonly #height: number;
  #drifted = 0;
  /** Columns in the whole tiles that have gone by, and within the current one. */
  #offset = 0;
  #shift = 0;

  constructor(texture: Texture, options: LayerOptions) {
    this.#options = options;
    this.#tile = texture.frame.width;
    this.#height = texture.frame.height;
    const { features = [] } = options;
    const defines = features.map((feature) => `#define ${feature}\n`).join('');
    const name = `land ${features.join(' ')}`;
    const { mesh, uniforms } = pixelMesh(
      name,
      defines + fragment,
      texture.source,
      {
        uZoom: { value: 1, type: 'f32' },
        uShift: { value: 0, type: 'f32' },
        uHere: { value: new Float32Array(4), type: 'vec4<f32>' },
        uSpan: { value: new Float32Array([-NOWHERE, NOWHERE]), type: 'vec2<f32>' },
        uFrost: { value: -NOWHERE, type: 'f32' },
        uHoar: { value: 0, type: 'f32' },
        uPale: { value: options.pale ?? 0.55, type: 'f32' },
        uHaze: { value: new Float32Array(4), type: 'vec4<f32>' },
        uHazeTop: { value: 0.3, type: 'f32' },
        uAhead: { value: new Float32Array(4), type: 'vec4<f32>' },
        uSeam: { value: new Float32Array([NOWHERE, 0, 0]), type: 'vec3<f32>' },
        uRime: { value: new Float32Array(4), type: 'vec4<f32>' },
        uRimeAhead: { value: new Float32Array(4), type: 'vec4<f32>' },
        uShade: { value: new Float32Array([0, 0, 1]), type: 'vec3<f32>' },
        uQuake: { value: new Float32Array(6), type: 'vec3<f32>', size: 2 },
        uLap: { value: 0, type: 'f32' },
        uRare: { value: new Float32Array(8 * RARITIES), type: 'vec4<f32>', size: 2 * RARITIES },
        uLower: { value: new Float32Array(2), type: 'vec2<f32>' },
        uDusky: { value: lerp(1, DUSKY_NEAR, Math.min(1, options.parallax)), type: 'f32' },
        uShine: { value: options.shine ?? 0, type: 'f32' },
        uDepth: { value: new Float32Array([Math.min(1, options.parallax), options.foot]), type: 'vec2<f32>' },
        uBend: { value: options.bends ?? 0, type: 'f32' },
      },
      { dusk, veil },
    );
    this.view = mesh;
    this.#uniforms = uniforms;
    this.show(texture, texture);
  }

  get parallax(): number {
    return this.#options.parallax;
  }

  /** Pictures before and behind the seam. */
  show(here: Texture, ahead: Texture): void {
    writeFrame(this.#uniforms.uHere, here);
    writeFrame(this.#uniforms.uAhead, ahead);
  }

  /** What is only now and then in the pictures before and behind the seam. */
  thin(here: readonly Rare[], ahead: readonly Rare[]): void {
    const { uRare } = this.#uniforms;
    uRare.fill(0);
    [here, ahead].forEach((things, side) =>
      things.forEach(({ from, to, every, nth }, i) => uRare.set([from, to, every, nth], 4 * (side * RARITIES + i))),
    );
  }

  /** Units by which the pictures before and behind the seam lie lower. */
  lower(here: number, ahead: number): void {
    this.#uniforms.uLower.set([Math.round(here), Math.round(ahead)]);
  }

  /** Pictures of their own for the part behind the frost, before and behind the seam. */
  freeze(here: Texture, ahead: Texture): void {
    writeFrame(this.#uniforms.uRime, here);
    writeFrame(this.#uniforms.uRimeAhead, ahead);
  }

  /** Patches of hoarfrost lie so many units before the wall of the frost. */
  freezeAhead(units: number): void {
    this.#uniforms.uHoar = units;
  }

  /** Air in front of it, `amount` at the foot, `top` of that at the upper edge. */
  haze(color: ArrayLike<number>, amount: number, top: number): void {
    const { uHaze } = this.#uniforms;
    for (let i = 0; i < 3; i++) uHaze[i] = color[i]!;
    uHaze[3] = amount;
    this.#uniforms.uHazeTop = top;
  }

  /** Draws only what lies between these units from the middle of the walk, with ragged ends. */
  crop(from: number, to: number): void {
    this.#uniforms.uSpan[0] = from;
    this.#uniforms.uSpan[1] = to;
  }

  /** The width of the screen from the top edge of the picture down to its foot. */
  fit({ width, homeX, zoom }: Camera): void {
    const u = this.#uniforms;
    this.view.position.x = homeX;
    u.uOrigin[0] = homeX + MARGIN;
    u.uSize[0] = width + 2 * MARGIN;
    u.uZoom = zoom;
  }

  /** Follows the beast and the camera. `slip` moves the picture ahead by some units. */
  scroll(beastX: number, camera: Camera, ms: number, frost: number, slip = 0): void {
    const { parallax, sink, foot, below = 0, covered = 0, drift = 0, clings } = this.#options;
    const { zoom } = camera;
    const u = this.#uniforms;
    this.#drifted += (drift * ms) / 1000;
    const period = this.#tile * zoom;
    const moved = Math.round((beastX * parallax - slip + this.#drifted) * zoom) + camera.slide(parallax);
    const wrapped = moved - Math.floor(moved / period) * period;
    this.#offset = (moved - wrapped) / zoom;
    this.#shift = wrapped / zoom;
    u.uShift = wrapped;
    u.uLap = this.#offset;
    // The frost is a wall across all layers, so it stands at the same place of the screen for each.
    u.uFrost = Math.round(frost - beastX - camera.x + this.#shift);
    const sinks = clings ? Math.max(0, camera.sink(sink, parallax)) : camera.sink(sink, parallax);
    const y = Math.round(camera.homeY - (foot + this.#height - Math.round(this.sunk)) * zoom) + sinks;
    this.view.position.y = y;
    const rows = covered && camera.y < LOW ? foot - covered : below;
    u.uSize[1] = Math.min((this.#height + rows) * zoom, camera.height - y);
    this.view.visible = y < camera.height;
  }

  /** The world position `x` is where the landscape ahead begins, `shown` how much of it is visible yet. */
  part(x: number, softness: number, shown: number): void {
    const { uSeam } = this.#uniforms;
    uSeam[0] = Math.round(x * this.#options.parallax - this.#offset);
    uSeam[1] = softness;
    uSeam[2] = shown;
  }

  /** Shadows of clouds that have moved `along` units over the land. */
  shade(amount: number, along: number): void {
    const { uShade } = this.#uniforms;
    // Far away the same clouds look smaller.
    const scale = 1 / (0.3 + 0.7 * this.#options.parallax);
    uShade[0] = amount;
    uShade[1] = this.#offset + along / scale;
    uShade[2] = scale;
  }

  /** A footfall `x` units from the middle of the walk on the screen. Two of them can last at the same time. */
  shiver(slot: number, x: number, strength: number, phase: number): void {
    const { uQuake } = this.#uniforms;
    uQuake[slot * 3] = x + this.#shift;
    uQuake[slot * 3 + 1] = strength;
    uQuake[slot * 3 + 2] = phase;
  }
}
