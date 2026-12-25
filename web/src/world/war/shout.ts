import type { TextureSource } from 'pixi.js';
import { DITHER } from '../land/paint';
import { pixelMesh, type PixelMesh } from '../pixels';
import type { Scene } from '../scene';

/** Units the sound reaches, and how far it gets per second. */
const REACH = 460;
const PACE = 620;
const LASTS_MS = 1500;
/** Radians the cone hangs below the line straight ahead. */
const AIM = 0.12;

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
/** How far the first ring has come, how far the last one, and the strength 0..1. */
uniform vec3 uRings;
${DITHER}
void main() {
  vec2 cell = floor(vPixel) + 0.5;
  float away = length(cell * vec2(1.0, 1.15));
  float aside = abs(atan(cell.y, cell.x) - ${AIM.toFixed(2)});
  float cone = 1.0 - smoothstep(0.42, 0.78, aside + 0.05 * sin(away * 0.09));
  float within = step(away, uRings.x) * step(uRings.y, away);
  float swing = sin((uRings.x - away) * 0.125);
  // Hoarse: no ring is equally strong all along.
  float hoarse = 0.6 + 0.4 * sin(aside * 17.0 + away * 0.021);
  float strength = cone * within * hoarse * uRings.z * (1.0 - away / ${REACH.toFixed(1)});
  float grain = dither(cell);
  // Every ring is followed by a shadow, or it would be lost before a bright sky.
  float light = floor(smoothstep(0.55, 1.0, swing) * strength * 6.0 + grain) / 6.0;
  float shade = floor(smoothstep(0.5, 1.0, -swing) * strength * 6.0 + grain) / 6.0;
  if (light + shade <= 0.0) discard;
  finalColor = vec4(vec3(1.0, 0.95, 0.8) * light * 0.34 + vec3(0.2, 0.15, 0.25) * shade * 0.3, shade * 0.3);
}`;

/** The roar as it can be seen: rings of beaten air that run out from the mouth. */
export class Shout {
  readonly #scene: Scene;
  readonly #view: PixelMesh;
  readonly #uniforms;
  #age = Infinity;

  constructor(scene: Scene, atlas: TextureSource) {
    this.#scene = scene;
    const { mesh, uniforms } = pixelMesh('shout', fragment, atlas, {
      uRings: { value: new Float32Array(3), type: 'vec3<f32>' },
    });
    uniforms.uSize.set([REACH, REACH * 1.6]);
    uniforms.uOrigin.set([0, REACH * 0.8]);
    mesh.visible = false;
    this.#view = mesh;
    this.#uniforms = uniforms;
    scene.layers.air.addChild(mesh);
  }

  start(): void {
    this.#age = 0;
  }

  update(step: number): void {
    this.#age += step;
    this.#view.visible = this.#age < LASTS_MS;
    if (!this.#view.visible) return;
    const { nose } = this.#scene.beast;
    this.#view.position.set(Math.round(nose.x - 6), Math.round(nose.y + 8));
    const front = (this.#age * PACE) / 1000;
    this.#uniforms.uRings.set([front, Math.max(8, front - 330), 1 - (this.#age / LASTS_MS) ** 2]);
  }

  destroy(): void {
    this.#view.destroy();
  }
}
