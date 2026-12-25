import type { TextureSource } from 'pixi.js';
import type { Camera } from '../camera';
import { DITHER } from '../land/paint';
import { pixelMesh, type PixelMesh } from '../pixels';

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
uniform float uZoom;
/** Middle on the screen in art pixels, radius, width of the front. */
uniform vec4 uRing;
uniform vec3 uColor3;
uniform float uStrength;
${DITHER}
void main() {
  vec2 cell = floor(vPixel / uZoom);
  vec2 away = (cell - uRing.xy) * vec2(1.0, 1.35);
  float behind = uRing.z - length(away);
  // A sharp front, and a long glow that it drags behind.
  float light = behind < 0.0 ? smoothstep(-uRing.w * 0.25, 0.0, behind) : exp(-behind / uRing.w);
  light *= uStrength * (0.86 + 0.14 * sin(atan(away.y, away.x) * 23.0 + behind * 0.09));
  light = floor(light * 9.0 + dither(cell)) / 9.0;
  if (light <= 0.0) discard;
  finalColor = vec4(uColor3 * light, 0.0);
}`;

/** How each boon goes through the land: color, units per second, width of the front, how bright, milliseconds. */
const KINDS = {
  /** A breath that lies down on everything. */
  calm: { color: [0.36, 0.4, 0.36], speed: 330, width: 150, strength: 0.5, life: 2600 },
  /** A wall of heat that runs against the frost. */
  warmth: { color: [0.95, 0.42, 0.16], speed: 760, width: 210, strength: 0.85, life: 2100 },
  /** Strength runs through the body of the beast. */
  flesh: { color: [0.7, 0.07, 0.09], speed: 420, width: 90, strength: 0.7, life: 1700 },
} as const;
export type WaveKind = keyof typeof KINDS;

/** A ring of light that runs out from a spot over the whole picture. */
export class Wave {
  readonly view: PixelMesh;
  readonly #uniforms;
  #kind: (typeof KINDS)[WaveKind] = KINDS.calm;
  #age = Infinity;
  #x = 0;
  #y = 0;

  constructor(atlas: TextureSource) {
    const { mesh, uniforms } = pixelMesh('wave', fragment, atlas, {
      uZoom: { value: 1, type: 'f32' },
      uRing: { value: new Float32Array(4), type: 'vec4<f32>' },
      uColor3: { value: new Float32Array(3), type: 'vec3<f32>' },
      uStrength: { value: 0, type: 'f32' },
    });
    this.view = mesh;
    this.view.visible = false;
    this.#uniforms = uniforms;
  }

  /** From the beast's centre and the walking line. */
  start(kind: WaveKind, x: number, y: number): void {
    this.#kind = KINDS[kind];
    this.#age = 0;
    this.#x = x;
    this.#y = y;
    this.#uniforms.uColor3.set(this.#kind.color);
  }

  stop(): void {
    this.#age = Infinity;
  }

  update(ms: number, camera: Camera): void {
    this.#age += ms;
    const { speed, width, strength, life } = this.#kind;
    this.view.visible = this.#age < life;
    if (!this.view.visible) return;
    const u = this.#uniforms;
    u.uZoom = camera.zoom;
    u.uSize[0] = camera.width;
    u.uSize[1] = camera.height;
    u.uRing[0] = camera.centerX / camera.zoom + this.#x;
    u.uRing[1] = camera.groundY / camera.zoom + this.#y;
    u.uRing[2] = (speed * this.#age) / 1000;
    u.uRing[3] = width;
    const part = this.#age / life;
    u.uStrength = strength * (1 - part * part);
  }
}
