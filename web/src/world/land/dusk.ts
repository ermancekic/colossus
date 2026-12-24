/**
 * Darkness over the whole land. All planes share these uniforms, so the land
 * changes at once without telling every plane.
 */
import { UniformGroup } from 'pixi.js';
import { lerp } from '../math';

type Shade = readonly [number, number, number, number];
/** Color and how much of it lies on the furthest planes: rust while the beast turns red, and the night of the Red Colossus. */
const RUST: Shade = [0.5, 0.16, 0.13, 0.26];
const NIGHT: Shade = [0.17, 0.045, 0.085, 0.84];

export const dusk = new UniformGroup({ uDusk: { value: new Float32Array(4), type: 'vec4<f32>' } });

export const DUSK = /* glsl */ `
uniform vec4 uDusk;
/** \`share\`: how much of the darkness reaches this plane. */
vec4 dusky(vec4 color, float share) {
  return vec4(mix(color.rgb, uDusk.rgb * color.a, uDusk.a * share), color.a);
}`;

/** Both 0..1. */
export function setDusk(rust: number, night: number): void {
  const { uDusk } = dusk.uniforms;
  for (let i = 0; i < 3; i++) uDusk[i] = lerp(RUST[i]!, NIGHT[i]!, night);
  uDusk[3] = lerp(RUST[3] * rust, NIGHT[3], night);
}

/** Color of a cloud in it, for things that are drawn as plain pictures. */
export function cloudTint(rust: number, night: number): number {
  let tint = 0;
  for (const [light, dark] of CLOUDS) tint = (tint << 8) | Math.round(255 * lerp(lerp(1, light, rust), dark, night));
  return tint;
}
/** Parts of red, green and blue that are left of a cloud: in the rust, in the night. */
const CLOUDS = [
  [0.95, 0.26],
  [0.7, 0.11],
  [0.64, 0.15],
] as const;
