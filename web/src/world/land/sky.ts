import type { Texture, TextureSource } from 'pixi.js';
import type { Camera } from '../camera';
import { pixelMesh, writeFrame, type PixelMesh } from '../pixels';
import { DITHER } from './paint';

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
uniform sampler2D uAtlas;
uniform float uZoom;
uniform vec4 uHere;
uniform vec4 uAhead;
/** How much of the landscape ahead has come up. */
uniform float uBlend;
/** Row of the picture at the top edge of the screen, and columns it has moved. */
uniform vec2 uFrom;
/** Where the sun stands on the screen, in art pixels. */
uniform vec2 uSun;
uniform float uGlow;
/** Cold air from the frost, 0..1. */
uniform float uCold;
${DITHER}

vec3 pick(vec4 place, vec2 cell) {
  vec2 inside = vec2(mod(cell.x, place.z), clamp(cell.y, 0.0, place.w - 1.0));
  return texelFetch(uAtlas, ivec2(place.xy + inside), 0).rgb;
}

void main() {
  vec2 at = floor(vPixel / uZoom);
  vec2 cell = at + uFrom;
  vec3 color = pick(uHere, cell);
  if (uBlend > 0.0) color = mix(color, pick(uAhead, cell), uBlend);
  float grain = dither(at) - 0.5;
  // Deeper towards the top of the sky, so that the eye is drawn up.
  float deep = smoothstep(0.0, 1.0, 1.0 - (cell.y + grain * 6.0) / 430.0);
  color *= mix(vec3(1.0), vec3(0.62, 0.72, 0.88), deep * 0.75);
  // The low sun: a wide glow along the horizon and a round one around it.
  vec2 away = (at - uSun) / vec2(1.0, 0.62);
  float disc = exp(-dot(away, away) / 52000.0);
  float height = (at.y - uSun.y) / 86.0;
  float band = exp(-height * height) * smoothstep(-520.0, 40.0, at.x - uSun.x);
  float light = uGlow * (0.30 * disc + 0.24 * band) + grain * 0.03;
  color += vec3(1.0, 0.74, 0.42) * max(0.0, light) * (1.0 - 0.5 * color);
  color = mix(color, vec3(0.60, 0.70, 0.80), uCold * 0.5);
  finalColor = vec4(color, 1.0);
}`;

/** The dome of the sky ends this far above the walking line. */
const FOOT = 17;
/** It hardly moves when the camera rises. */
const SINK = 0.24;
/** Units below the walking line that the dome goes on when nothing covers it. */
const HIDDEN = 40;
/** The mountains of the range are solid up to this height above the walking line, and sink by this share. */
const RANGE = 106;
const RANGE_SINK = 0.42;

/** The dome behind everything: a painted sky, deeper at the top and glowing where the sun is. */
export class Sky {
  readonly view: PixelMesh;
  /** Where the sun stands, in units from the beast's resting place and the walking line. */
  sunX = 0;
  sunY = 0;
  glow = 1;
  cold = 0;
  /** The same on the screen, in art pixels. */
  readonly sun: Float32Array;
  readonly #uniforms;

  constructor(first: Texture, atlas: TextureSource) {
    const { mesh, uniforms } = pixelMesh('sky', fragment, atlas, {
      uZoom: { value: 1, type: 'f32' },
      uHere: { value: new Float32Array(4), type: 'vec4<f32>' },
      uAhead: { value: new Float32Array(4), type: 'vec4<f32>' },
      uBlend: { value: 0, type: 'f32' },
      uFrom: { value: new Float32Array(2), type: 'vec2<f32>' },
      uSun: { value: new Float32Array(2), type: 'vec2<f32>' },
      uGlow: { value: 1, type: 'f32' },
      uCold: { value: 0, type: 'f32' },
    });
    this.view = mesh;
    this.#uniforms = uniforms;
    this.sun = uniforms.uSun;
    this.show(first, first, 0);
  }

  show(here: Texture, ahead: Texture, blend: number): void {
    writeFrame(this.#uniforms.uHere, here);
    writeFrame(this.#uniforms.uAhead, ahead);
    this.#uniforms.uBlend = blend;
  }

  fit({ width, height, zoom }: Camera): void {
    this.#uniforms.uSize.set([width, height]);
    this.#uniforms.uZoom = zoom;
  }

  update(camera: Camera): void {
    const { zoom } = camera;
    const u = this.#uniforms;
    const home = camera.homeY / zoom;
    const sunk = camera.sink(SINK, 0) / zoom;
    u.uFrom[1] = Math.round(u.uHere[3]! - FOOT - home - sunk);
    u.uSun[0] = Math.round((camera.homeX - camera.slide(0.01)) / zoom + this.sunX);
    u.uSun[1] = Math.round(home + sunk + this.sunY);
    u.uGlow = this.glow;
    u.uCold = this.cold;
    // The range covers the lower part, no need to paint it. While landscapes change it has an open edge.
    const range = camera.homeY - RANGE * zoom + camera.sink(RANGE_SINK, 0);
    const open = camera.homeY + camera.sink(SINK, 0) + HIDDEN * zoom;
    u.uSize[1] = Math.min(camera.height, u.uBlend > 0 ? open : range);
  }
}
