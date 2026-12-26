/**
 * The light that the night leaves on everything. The lamps lay it over the whole
 * picture, and the sky behind all of it makes up for that, or its stars and the
 * moon would be as dull as the land.
 */
import { UniformGroup } from 'pixi.js';
import type { Camera } from '../camera';

/** Units above the walking line up to which it is as dark as on the road, and from which on nothing but sky is left. */
const TOWN = 205;
const SKY = 335;

export const moonlight = new UniformGroup({
  uMoonlight: { value: new Float32Array(3), type: 'vec3<f32>' },
  uHigh: { value: new Float32Array(2), type: 'vec2<f32>' },
});

export const MOONLIGHT = /* glsl */ `
/** What is left of the light where no lamp shines, white by day. */
uniform vec3 uMoonlight;
/** Rows of the picture: above the first one the air is clear, below the second one it is quite dark. */
uniform vec2 uHigh;
vec3 moonlight(float row) {
  return mix(vec3(1.0), uMoonlight, smoothstep(uHigh.x, uHigh.y, row));
}`;

/** Once for every picture. `light`: what a whole night leaves, `night`: how much of it has come, 0..1. */
export function setMoonlight(light: ArrayLike<number>, night: number, { homeY, zoom, y }: Camera): void {
  const { uMoonlight, uHigh } = moonlight.uniforms;
  for (let i = 0; i < 3; i++) uMoonlight[i] = 1 - (1 - light[i]!) * night;
  // Without the shaking of the ground, or the whole sky would have to be painted anew at every step.
  const line = Math.round(homeY / zoom + y);
  uHigh[0] = line - SKY;
  uHigh[1] = line - TOWN;
}
