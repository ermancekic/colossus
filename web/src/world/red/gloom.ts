import type { TextureSource } from 'pixi.js';
import type { Camera } from '../camera';
import { DITHER } from '../land/paint';
import { pixelMesh, type PixelMesh } from '../pixels';
import type { Tide } from './tide';

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
uniform float uZoom;
uniform vec2 uScreen;
/** What is left of the light in the middle of the picture, and at its edges. */
uniform vec3 uMiddle;
uniform vec3 uEdge;
/** A spot that stays bright while everything around it falls silent: place, radius, how dark it is outside. */
uniform vec4 uHush;
${DITHER}
void main() {
  vec2 cell = floor(vPixel / uZoom);
  float grain = dither(cell);
  vec2 at = cell / uScreen * 2.0 - 1.0;
  float out_ = clamp(dot(at * vec2(0.72, 0.8), at * vec2(0.72, 0.8)), 0.0, 1.0);
  out_ = floor(out_ * 10.0 + grain) / 10.0;
  vec3 light = mix(uMiddle, uEdge, out_);
  float away = length((cell - uHush.xy) * vec2(1.0, 1.25)) / uHush.z;
  float dark = floor(smoothstep(0.55, 2.4, away) * 8.0 + grain) / 8.0;
  light *= 1.0 - uHush.w * dark;
  finalColor = vec4(light, 1.0);
}`;

type Light = readonly [number, number, number];
const DAY: Light = [1, 1, 1];
/** Stage 2: rust. Stage 3: a blood red dusk that still lets the town be read. */
const RUST: { middle: Light; edge: Light } = { middle: [1, 0.87, 0.82], edge: [0.86, 0.62, 0.58] };
const NIGHT: { middle: Light; edge: Light } = { middle: [0.94, 0.7, 0.67], edge: [0.62, 0.34, 0.37] };
/** At every beat of the heart a red light runs over the picture. */
const BEAT: Light = [1, 0.72, 0.7];

/** Takes light away from the whole picture: more and more the redder the beast, and for a moment when a life is given. */
export class Gloom {
  readonly view: PixelMesh;
  /** Where it stays bright while everything holds its breath, from the beast's centre and the walking line. */
  spotX = 0;
  spotY = 0;
  /** How dark it is around that spot, 0..1. */
  hush = 0;
  /** A heartbeat, 0..1. */
  beat = 0;
  readonly #uniforms;

  constructor(atlas: TextureSource) {
    const { mesh, uniforms } = pixelMesh('gloom', fragment, atlas, {
      uZoom: { value: 1, type: 'f32' },
      uScreen: { value: new Float32Array(2), type: 'vec2<f32>' },
      uMiddle: { value: new Float32Array(3), type: 'vec3<f32>' },
      uEdge: { value: new Float32Array(3), type: 'vec3<f32>' },
      uHush: { value: new Float32Array(4), type: 'vec4<f32>' },
    });
    this.view = mesh;
    this.view.blendMode = 'multiply';
    this.view.visible = false;
    this.#uniforms = uniforms;
  }

  reset(): void {
    this.hush = this.beat = 0;
  }

  update({ crimson, reign }: Tide, camera: Camera): void {
    this.view.visible = crimson + reign + this.hush + this.beat > 0.004;
    if (!this.view.visible) return;
    const { width, height, zoom, centerX, groundY } = camera;
    const u = this.#uniforms;
    u.uZoom = zoom;
    u.uSize[0] = width;
    u.uSize[1] = height;
    u.uScreen[0] = width / zoom;
    u.uScreen[1] = height / zoom;
    for (let i = 0; i < 3; i++) {
      const pulse = 1 - (1 - BEAT[i]!) * this.beat;
      u.uMiddle[i] = shade(i, RUST.middle, NIGHT.middle, crimson, reign) * pulse;
      u.uEdge[i] = shade(i, RUST.edge, NIGHT.edge, crimson, reign) * pulse * pulse;
    }
    u.uHush[0] = centerX / zoom + this.spotX;
    u.uHush[1] = groundY / zoom + this.spotY;
    u.uHush[2] = 64;
    // At night there is less light left to take.
    u.uHush[3] = (0.72 - 0.24 * reign) * this.hush;
  }
}

function shade(i: number, rust: Light, night: Light, crimson: number, reign: number): number {
  const dusk = DAY[i]! + (rust[i]! - DAY[i]!) * crimson;
  return dusk + (night[i]! - dusk) * reign;
}
