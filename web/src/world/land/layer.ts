/**
 * One horizontal band of the landscape as a single quad. The shader repeats
 * the picture, moves it by whole screen pixels and switches from one
 * landscape to the next, so a layer costs one draw call and no work per tile.
 */
import { GlProgram, Mesh, MeshGeometry, Shader, UniformGroup, type Texture } from 'pixi.js';

const vertex = /* glsl */ `#version 300 es
in vec2 aPosition;
out vec2 vPixel;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
uniform vec2 uSize;
uniform vec2 uOrigin;
void main() {
  vPixel = aPosition * uSize - uOrigin;
  mat3 toClip = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((toClip * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
}`;

const fragment = /* glsl */ `#version 300 es
precision highp float;
/** Screen pixels, x from the beast's centre, y from the top of the picture. */
in vec2 vPixel;
out vec4 finalColor;
uniform sampler2D uAtlas;
uniform float uZoom;
/** Screen pixels this layer has moved, within one tile. */
uniform float uShift;
/** Place in the atlas: x, y, width, height. */
uniform vec4 uHere;
uniform vec4 uAhead;
/** How much of the whole layer shows the landscape ahead. */
uniform float uBlend;
/** Column where the landscape ahead begins, width of the ragged edge, how much of it has appeared. */
uniform vec3 uSeam;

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
  vec4 color = pick(uHere, cell);
  if (uBlend > 0.0) color = mix(color, pick(uAhead, cell), uBlend);
  float grain = dither(cell);
  if (grain < uSeam.z && cell.x - uSeam.x > (grain - 0.5) * uSeam.y) color = pick(uAhead, cell);
  finalColor = color;
}`;

const quad = new MeshGeometry({
  positions: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
  indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
});

/** Screen pixels drawn beyond the edges, so that a jolt never uncovers them. */
const MARGIN = 24;

export class LandLayer {
  readonly view: Mesh<MeshGeometry, Shader>;
  readonly #uniforms;
  readonly #tile: number;

  /** `parallax`: how far the layer moves per unit the beast walks. */
  constructor(
    texture: Texture,
    readonly parallax: number,
  ) {
    this.#tile = texture.frame.width;
    this.#uniforms = new UniformGroup({
      uSize: { value: new Float32Array(2), type: 'vec2<f32>' },
      uOrigin: { value: new Float32Array(2), type: 'vec2<f32>' },
      uZoom: { value: 1, type: 'f32' },
      uShift: { value: 0, type: 'f32' },
      uHere: { value: new Float32Array(4), type: 'vec4<f32>' },
      uAhead: { value: new Float32Array(4), type: 'vec4<f32>' },
      uBlend: { value: 0, type: 'f32' },
      uSeam: { value: new Float32Array(3), type: 'vec3<f32>' },
    });
    const shader = new Shader({
      glProgram: GlProgram.from({ vertex, fragment, name: 'land' }),
      resources: { uAtlas: texture.source, land: this.#uniforms },
    });
    this.view = new Mesh({ geometry: quad, shader });
    this.show(texture, texture);
  }

  /** Pictures before and behind the seam. */
  show(here: Texture, ahead: Texture): void {
    const { uHere, uAhead } = this.#uniforms.uniforms;
    writeFrame(uHere, here);
    writeFrame(uAhead, ahead);
  }

  /** Fills the screen from the top of the picture, `top` screen pixels down, to `bottom`. */
  place(width: number, centerX: number, zoom: number, top: number, bottom: number): void {
    const u = this.#uniforms.uniforms;
    const above = Math.min(0, top) - MARGIN;
    const from = top > 0 ? top : above;
    this.view.position.set(-MARGIN, from);
    this.view.scale.set(width + 2 * MARGIN, bottom - from);
    u.uSize[0] = width + 2 * MARGIN;
    u.uSize[1] = bottom - from;
    u.uOrigin[0] = centerX + MARGIN;
    u.uOrigin[1] = top - from;
    u.uZoom = zoom;
  }

  /**
   * `seam` is the world position where the landscape ahead begins, `shown`
   * how much of it is visible yet. `blend` mixes the whole layer instead.
   */
  scroll(beastX: number, seam: number, softness: number, shown: number, blend: number): void {
    const u = this.#uniforms.uniforms;
    const period = this.#tile * u.uZoom;
    const moved = Math.round(beastX * this.parallax * u.uZoom);
    const wrapped = moved - Math.floor(moved / period) * period;
    u.uShift = wrapped;
    u.uBlend = blend;
    u.uSeam[0] = Math.round(seam * this.parallax - (moved - wrapped) / u.uZoom);
    u.uSeam[1] = softness;
    u.uSeam[2] = shown;
  }
}

function writeFrame(target: Float32Array, texture: Texture): void {
  const { x, y, width, height } = texture.frame;
  target[0] = x;
  target[1] = y;
  target[2] = width;
  target[3] = height;
}
