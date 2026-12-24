import type { Texture } from 'pixi.js';
import { pixelMesh, writeFrame, type PixelMesh } from '../pixels';

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
uniform sampler2D uAtlas;
uniform float uZoom;
/** Screen pixels this layer has moved, within one tile. */
uniform float uShift;
uniform vec4 uHere;
uniform vec4 uAhead;
/** How much of the whole layer shows the landscape ahead. */
uniform float uBlend;
/** Column where the landscape ahead begins, width of the ragged edge, how much of it has appeared. */
uniform vec3 uSeam;
/** Column up to which everything is frozen, and the frozen look of the layer. Width 0: only paler. */
uniform float uFrost;
uniform vec4 uRime;
uniform float uPale;
/** First and last column to draw, in art pixels from the beast's centre. */
uniform vec2 uSpan;
const vec3 ICE = vec3(0.80, 0.88, 0.93);

vec4 pick(vec4 place, vec2 cell) {
  vec2 inside = vec2(mod(cell.x, place.z), clamp(cell.y, 0.0, place.w - 1.0));
  return texelFetch(uAtlas, ivec2(place.xy + inside), 0);
}

/** Ordered dither, 0..1. */
float dither(vec2 cell) {
  vec2 a = mod(cell, 2.0);
  vec2 b = mod(floor(cell / 2.0), 2.0);
  float fine = a.x == a.y ? a.x : 3.0 - a.x;
  float coarse = b.x == b.y ? b.x : 3.0 - b.x;
  return (fine * 4.0 + coarse + 0.5) / 16.0;
}

void main() {
  vec2 cell = floor(vec2(vPixel.x + uShift, vPixel.y) / uZoom);
  float grain = dither(cell);
  float across = floor(vPixel.x / uZoom) + (grain - 0.5) * 48.0;
  if (across < uSpan.x || across >= uSpan.y) discard;
  vec4 color = pick(uHere, cell);
  if (uBlend > 0.0) color = mix(color, pick(uAhead, cell), uBlend);
  if (grain < uSeam.z && cell.x - uSeam.x > (grain - 0.5) * uSeam.y) color = pick(uAhead, cell);
  if (cell.x - uFrost < (grain - 0.5) * 70.0) {
    color = uRime.z > 0.0 ? pick(uRime, cell) : vec4(mix(color.rgb, ICE * color.a, uPale), color.a);
  }
  finalColor = color;
}`;

/** Screen pixels drawn beyond the edges, so that a jolt never uncovers them. */
const MARGIN = 24;

/**
 * One horizontal band of the landscape as a single quad. The shader repeats
 * the picture, moves it by whole screen pixels and switches from one
 * landscape to the next, so a layer costs one draw call and no work per tile.
 */
export class LandLayer {
  readonly view: PixelMesh;
  readonly #uniforms;
  readonly #tile: number;

  /**
   * `parallax`: how far the layer moves per unit the beast walks.
   * `pale`: how much of its color it loses behind the frost.
   */
  constructor(
    texture: Texture,
    readonly parallax: number,
    pale: number,
  ) {
    this.#tile = texture.frame.width;
    const { mesh, uniforms } = pixelMesh('land', fragment, texture.source, {
      uZoom: { value: 1, type: 'f32' },
      uShift: { value: 0, type: 'f32' },
      uHere: { value: new Float32Array(4), type: 'vec4<f32>' },
      uAhead: { value: new Float32Array(4), type: 'vec4<f32>' },
      uBlend: { value: 0, type: 'f32' },
      uSeam: { value: new Float32Array(3), type: 'vec3<f32>' },
      uRime: { value: new Float32Array(4), type: 'vec4<f32>' },
      uFrost: { value: 0, type: 'f32' },
      uPale: { value: pale, type: 'f32' },
      uSpan: { value: new Float32Array([-1e6, 1e6]), type: 'vec2<f32>' },
    });
    this.view = mesh;
    this.#uniforms = uniforms;
    this.show(texture, texture);
  }

  /** Pictures before and behind the seam. */
  show(here: Texture, ahead: Texture): void {
    writeFrame(this.#uniforms.uHere, here);
    writeFrame(this.#uniforms.uAhead, ahead);
  }

  /** A picture of its own for the part behind the frost. */
  freeze(rime: Texture): void {
    writeFrame(this.#uniforms.uRime, rime);
  }

  /** Draws only what lies between these units from the beast's centre, with ragged ends. */
  crop(from: number, to: number): void {
    this.#uniforms.uSpan[0] = from;
    this.#uniforms.uSpan[1] = to;
  }

  /**
   * Fills the width of the screen from the top edge of the picture down to
   * `bottom`. If the picture starts below the top of the screen and `skyward`
   * is set, its first row is repeated up to there.
   */
  place(width: number, centerX: number, zoom: number, top: number, bottom: number, skyward: boolean): void {
    const u = this.#uniforms;
    const above = skyward ? Math.max(0, top) + MARGIN : 0;
    this.view.position.set(centerX, top);
    u.uOrigin[0] = centerX + MARGIN;
    u.uOrigin[1] = above;
    u.uSize[0] = width + 2 * MARGIN;
    u.uSize[1] = bottom - top + above;
    u.uZoom = zoom;
  }

  /**
   * `seam` is the world position where the landscape ahead begins, `shown`
   * how much of it is visible yet. `blend` mixes the whole layer instead.
   * Behind the world position `frost` everything is frozen.
   */
  scroll(beastX: number, seam: number, softness: number, shown: number, blend: number, frost: number): void {
    const u = this.#uniforms;
    const period = this.#tile * u.uZoom;
    const moved = Math.round(beastX * this.parallax * u.uZoom);
    const wrapped = moved - Math.floor(moved / period) * period;
    u.uShift = wrapped;
    u.uBlend = blend;
    u.uSeam[0] = Math.round(seam * this.parallax - (moved - wrapped) / u.uZoom);
    // The frost is a wall across all layers, so it stands at the same place of the screen for each.
    u.uFrost = Math.round(frost - beastX + wrapped / u.uZoom);
    u.uSeam[1] = softness;
    u.uSeam[2] = shown;
  }
}
