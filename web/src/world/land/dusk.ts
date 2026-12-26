/**
 * Darkness over the whole land. All planes share these uniforms, so the land
 * changes at once without telling every plane.
 */
import { UniformGroup } from 'pixi.js';
import { lerp, mixColor } from '../math';

type Shade = readonly [number, number, number, number];
/** Color and how much of it lies on the furthest planes: rust while the beast turns red, and the night of the Red Colossus. */
const RUST: Shade = [0.5, 0.16, 0.13, 0.26];
const NIGHT: Shade = [0.12, 0.03, 0.065, 0.9];

/** What the burning sky adds to whatever was bright by day, on the planes that show it. */
const EMBERS = [0.27, 0.075, 0.1] as const;

export const dusk = new UniformGroup({
  uDusk: { value: new Float32Array(4), type: 'vec4<f32>' },
  uEmbers: { value: new Float32Array(3), type: 'vec3<f32>' },
});

export const DUSK = /* glsl */ `
uniform vec4 uDusk;
/** \`share\`: how much of the darkness reaches this plane. */
vec4 dusky(vec4 color, float share) {
  return vec4(mix(color.rgb, uDusk.rgb * color.a, uDusk.a * share), color.a);
}
uniform vec3 uEmbers;
/** The same, but its bright sides still shine in the red light, or one black shape would melt into the next. */
vec4 smouldering(vec4 color, float share, float shine) {
  float bright = dot(color.rgb, vec3(0.3, 0.59, 0.11));
  return dusky(color, share) + vec4(uEmbers * shine * smoothstep(0.55, 1.0, bright), 0.0);
}`;

/** Both 0..1. */
export function setDusk(rust: number, night: number): void {
  const { uDusk, uEmbers } = dusk.uniforms;
  for (let i = 0; i < 3; i++) uEmbers[i] = EMBERS[i]! * night;
  for (let i = 0; i < 3; i++) uDusk[i] = lerp(RUST[i]!, NIGHT[i]!, night);
  uDusk[3] = lerp(RUST[3] * rust, NIGHT[3], night);
}

/** The same for things that are drawn as plain pictures: a color to lay over them, as 0xrrggbb. */
export const cloudTint = (rust: number, night: number): number => tint(0xf2b2a3, 0x421c26, rust, night);
/** What stands by the wayside keeps enough light to be found. */
export const waysideTint = (rust: number, night: number): number => tint(0xffe6dc, 0xa8747a, rust, night);

/** Dust has no light of its own, at night it is hardly more than a shadow on the path. */
export const dustTint = (rust: number, night: number): number => tint(0xf2c8b4, 0x7a4e4e, rust, night);

const tint = (inRust: number, inNight: number, rust: number, night: number): number =>
  mixColor(mixColor(0xffffff, inRust, rust), inNight, night);
