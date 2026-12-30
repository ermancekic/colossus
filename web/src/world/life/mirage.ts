import type { Texture } from 'pixi.js';
import { DITHER } from '../land/paint';
import { BLOTCHES, pixelMesh, writeFrame, type PixelMesh } from '../pixels';
import { approach } from '../math';

/** Milliseconds it takes to come apart. */
const FADES_MS = 1700;
/** Pixels beside the picture for rows that slide away, and rows of bare air between it and what hangs above it. */
const ROOM = 26;
const AIR = 4;
/** Its waves rise by one radian in so many milliseconds. */
const RISES_MS = 210;

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
uniform sampler2D uAtlas;
uniform vec4 uFrame;
uniform vec2 uAnchor;
uniform vec3 uTint;
/** How far its waves have risen, and how much of it is gone, 0..1. */
uniform vec2 uState;
${DITHER}
${BLOTCHES}
const vec3 WATER = vec3(0.86, 0.95, 0.95);
void main() {
  vec2 cell = floor(vPixel);
  float grain = dither(cell);
  float high = -cell.y - 1.0;
  float wave = sin(high * 0.62 - uState.x) + 0.6 * sin(high * 0.23 - 0.7 * uState.x + 1.0);
  float gone = uState.y;
  // It comes apart from the top, and its rows slide away to both sides.
  if (blotch(cell * vec2(0.6, 1.0) + 31.0) * 0.75 + 0.25 * (1.0 - high / (2.0 * uFrame.w)) < gone) discard;
  float x = cell.x + floor((0.55 + 9.0 * gone * gone) * wave + 0.5);
  float hangs = uFrame.w + ${AIR.toFixed(1)};
  // What stands on the ground, and above it the same upside down.
  bool above = high >= hangs;
  float row = above ? high - hangs : uFrame.w - 1.0 - high;
  vec2 at = vec2(x + uAnchor.x, row);
  vec4 color = vec4(0.0);
  if (row >= 0.0 && row < uFrame.w && at.x >= 0.0 && at.x < uFrame.z) color = texelFetch(uAtlas, ivec2(uFrame.xy + at), 0);
  float there = above ? 0.5 * (1.0 - 0.6 * row / uFrame.w) : 0.92;
  there = there * (1.0 - 0.6 * gone) * color.a;
  // At its foot lies water that nobody ever gets to.
  float wide = 0.62 * uFrame.z - 5.0 * abs(high - 1.0) + 2.0 * wave;
  float shore = high >= 0.0 && high < 4.0 && abs(cell.x) < wide ? 1.0 : 0.0;
  float glitters = step(0.62, scatter(vec2(floor(cell.x / 5.0) + floor(uState.x), high)));
  vec3 lit = mix(color.rgb, WATER * color.a, shore * (0.5 + 0.35 * glitters));
  float water = shore * (0.4 + 0.3 * glitters) * (1.0 - gone);
  if (max(there, water) < 0.06 + 0.1 * grain) discard;
  finalColor = color.a > 0.0 ? vec4(lit * uTint * there, there) : vec4(WATER * uTint * water, water);
}`;

/** Something by the road that is not there: it quivers, and above it the same hangs upside down in the air. */
export class Mirage {
  readonly view: PixelMesh;
  readonly #uniforms;
  #gone = 0;

  constructor(texture: Texture) {
    const { mesh, uniforms } = pixelMesh('mirage', fragment, texture.source, {
      uFrame: { value: new Float32Array(4), type: 'vec4<f32>' },
      uAnchor: { value: new Float32Array(2), type: 'vec2<f32>' },
      uTint: { value: new Float32Array(3), type: 'vec3<f32>' },
      uState: { value: new Float32Array(2), type: 'vec2<f32>' },
    });
    const { width, height } = texture.frame;
    writeFrame(uniforms.uFrame, texture);
    uniforms.uAnchor[0] = Math.round(width / 2);
    uniforms.uSize.set([width + 2 * ROOM, 2 * height + AIR]);
    uniforms.uOrigin.set([uniforms.uAnchor[0]! + ROOM, 2 * height + AIR]);
    this.view = mesh;
    this.#uniforms = uniforms;
  }

  /** `calm`: whoever asked for less motion sees it stand still, but still upside down. */
  show(clock: number, tint: number, calm: boolean): void {
    const { uState, uTint } = this.#uniforms;
    uState[0] = calm ? 0 : (clock / RISES_MS) % (200 * Math.PI);
    uState[1] = this.#gone;
    for (let i = 0; i < 3; i++) uTint[i] = ((tint >> (16 - 8 * i)) & 255) / 255;
  }

  /** Comes apart. True once nothing is left of it. */
  fade(step: number): boolean {
    this.#gone = approach(this.#gone, 1, step / FADES_MS);
    return this.#gone === 1;
  }
}
