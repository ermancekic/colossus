/**
 * How one landscape gives way to the next at the horizon. The ground changes
 * at an exact spot, but the far planes hardly move while the beast walks by.
 * So a bank of cloud is blown across the picture against the walk: before it
 * lies the old landscape, behind it the new one.
 */
import type { TextureSource } from 'pixi.js';
import type { Camera } from '../camera';
import { approach, clamp } from '../math';
import { pixelMesh, type PixelMesh } from '../pixels';
import type { Color } from './backdrop';
import { DUSK, dusk } from './dusk';
import { DITHER } from './paint';

/** The bank moves this much faster than the ground. */
const WIND = 1.3;
/** Fastest move when the way is chosen late, in units per second. */
const RUSH = 170;
/** Half the width of the bank. */
const REACH = 330;
/** It stands behind the trees and follows the camera like them. */
const PARALLAX = 0.24;
const SINK = 0.6;
const HEIGHT = 470;
/** Its foot above the walking line. */
const FOOT = 34;

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
uniform float uZoom;
uniform float uTime;
uniform vec3 uAir;
uniform vec3 uShadow;
${DITHER}
${DUSK}

float hash(vec2 at) {
  return fract(sin(dot(at, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 at) {
  vec2 cell = floor(at);
  vec2 part = fract(at);
  part = part * part * (3.0 - 2.0 * part);
  return mix(
    mix(hash(cell), hash(cell + vec2(1.0, 0.0)), part.x),
    mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), part.x),
    part.y);
}
/** Heads of cloud: above 0 inside the bank. */
float density(vec2 at) {
  float height = -at.y / ${HEIGHT.toFixed(1)};
  float wide = mix(0.86, 0.42, smoothstep(0.1, 0.8, height)) * (1.0 - smoothstep(0.80, 1.0, height));
  vec2 blown = at + vec2(uTime * 5.0, uTime * 1.2);
  float heads = noise(blown / vec2(74.0, 58.0)) * 0.62 + noise(blown / vec2(31.0, 25.0)) * 0.26 + noise(blown / 12.0) * 0.12;
  return wide - abs(at.x) / ${REACH.toFixed(1)} + (heads - 0.55) * 0.62;
}
void main() {
  vec2 at = floor(vPixel / uZoom);
  float grain = dither(at);
  float here = density(at);
  // Thin at the rim, and lying on the land as a haze.
  float cover = smoothstep(0.0, 0.16, here) * (1.0 - smoothstep(-26.0, 0.0, at.y) * 0.85);
  if (cover < grain * 0.96 + 0.02) discard;
  // The light comes from the upper right: what faces it is bright.
  float lit = clamp(0.5 + (here - density(at + vec2(15.0, -13.0))) * 3.1 + at.x * 0.0006, 0.0, 1.0);
  float tone = floor(lit * 4.0 + grain) / 4.0;
  finalColor = dusky(vec4(mix(uShadow, uAir, tone), 1.0), 0.95);
}`;

export class Passage {
  readonly view: PixelMesh;
  /** Which landscapes lie left and right of the edge, as positions in the list of backdrops. */
  left = -1;
  right = -1;
  /** Where the new landscape begins on the screen, in units from the beast's resting place. */
  edge = Infinity;
  readonly #uniforms;
  /** The same edge without the camera, and how far out it has to be to be out of sight. */
  #at = 0;
  #out = 0;
  #time = 0;

  constructor(atlas: TextureSource) {
    const { mesh, uniforms } = pixelMesh(
      'passage',
      fragment,
      atlas,
      {
        uZoom: { value: 1, type: 'f32' },
        uTime: { value: 0, type: 'f32' },
        uAir: { value: new Float32Array(3), type: 'vec3<f32>' },
        uShadow: { value: new Float32Array(3), type: 'vec3<f32>' },
      },
      dusk,
    );
    this.view = mesh;
    this.#uniforms = uniforms;
    mesh.visible = false;
  }

  get passing(): boolean {
    return this.left !== this.right;
  }

  /** 0 before and 1 after the change. */
  get progress(): number {
    return this.passing ? clamp(0.5 - this.#at / (2 * this.#out), 0, 1) : 0;
  }

  /** Whether the bank for a seam `ahead` units before the beast has left the screen. */
  over(ahead: number): boolean {
    return ahead * WIND <= -this.#out;
  }

  reset(): void {
    this.left = this.right = -1;
  }

  fit({ width, height, zoom }: Camera): void {
    this.#out = width / zoom + REACH;
    const u = this.#uniforms;
    u.uZoom = zoom;
    u.uSize.set([2 * REACH * zoom, Math.min(HEIGHT * zoom, height)]);
    u.uOrigin.set([REACH * zoom, u.uSize[1]!]);
  }

  /**
   * The land asks for `next` behind a seam that is `ahead` units before the
   * beast, and for `here` in front of it.
   */
  update(here: number, next: number, ahead: number, ms: number, camera: Camera): void {
    const out = this.#out;
    const goal = ahead * WIND;
    // Far away from the seam only one side counts.
    const wantLeft = goal <= -out ? next : here;
    const wantRight = goal >= out ? here : next;
    if (this.left < 0) {
      this.left = wantLeft;
      this.right = wantRight;
      this.#at = goal;
    }
    if (!this.passing) {
      this.#at = out;
      if (this.left !== wantLeft) this.right = wantLeft;
      else if (wantRight !== wantLeft) this.right = wantRight;
    }
    if (this.passing) {
      this.#time += ms / 1000;
      // When the plan has changed on the way, it blows through and starts again.
      const planned = this.left === wantLeft && this.right === wantRight;
      this.#at = approach(this.#at, planned ? clamp(goal, -out, out) : -out, (RUSH * ms) / 1000);
      if (this.#at <= -out) this.left = this.right;
    }
    this.edge = this.passing ? this.#at - camera.x * PARALLAX : Infinity;
    this.#draw(camera);
  }

  tint(air: Color, shadow: Color): void {
    this.#uniforms.uAir.set(air);
    this.#uniforms.uShadow.set(shadow);
  }

  #draw(camera: Camera): void {
    const { zoom } = camera;
    const x = camera.homeX + Math.round(this.edge * zoom);
    this.view.visible = this.passing && Math.abs(this.edge) < this.#out && x > -REACH * zoom;
    if (!this.view.visible) return;
    this.view.position.set(x, camera.homeY - FOOT * zoom + camera.sink(SINK, PARALLAX));
    this.#uniforms.uTime = this.#time;
  }
}
