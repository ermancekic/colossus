import type { TextureSource } from 'pixi.js';
import { DITHER } from '../land/paint';
import { pixelMesh, type PixelMesh } from '../pixels';
import { ON_TOP } from '../red/on-top';

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
uniform float uReach;
uniform float uStrength;
${DITHER}
void main() {
  vec2 cell = floor(vPixel);
  float near = 1.0 - length(cell * vec2(1.0, 1.25)) / uReach;
  if (near <= 0.0) discard;
  float light = uStrength * near * sqrt(near);
  light = floor(light * 11.0 + dither(cell)) / 11.0;
  if (light <= 0.0) discard;
  // Yellow close to it, red where it ends. It only adds up.
  finalColor = vec4(mix(vec3(0.72, 0.16, 0.05), vec3(1.0, 0.56, 0.2), light) * light, 0.0);
}`;

/** The light of a great fire on everything around it, in whole art pixels. */
export class Firelight {
  readonly view: PixelMesh;
  readonly #uniforms;

  /** `reach`: units it shines. `onFur`: only what is already in the beast's picture is lit, not the air around it. */
  constructor(atlas: TextureSource, reach: number, onFur: boolean) {
    const { mesh, uniforms } = pixelMesh('firelight', fragment, atlas, {
      uReach: { value: reach, type: 'f32' },
      uStrength: { value: 0, type: 'f32' },
    });
    uniforms.uSize.set([2 * reach, 1.5 * reach]);
    uniforms.uOrigin.set([reach, reach]);
    mesh.visible = false;
    if (onFur) mesh.blendMode = ON_TOP;
    this.view = mesh;
    this.#uniforms = uniforms;
  }

  /** Units in the space of the layer it is in, `strength` 0..1. */
  shine(x: number, y: number, strength: number): void {
    this.view.visible = strength > 0.01;
    this.view.position.set(x, y);
    this.#uniforms.uStrength = strength;
  }
}
