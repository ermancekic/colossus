/**
 * The light that the night leaves on everything. The lamps lay it over the whole
 * picture, and the sky behind all of it makes up for that, or its stars and the
 * moon would be as dull as the land.
 */
import { UniformGroup } from 'pixi.js';
import type { Camera } from '../camera';
import { smoothstep } from '../math';
import type { WeatherView } from './weather';

/** Units above the walking line up to which it is as dark as on the road, and from which on nothing but sky is left. */
const TOWN = 205;
const SKY = 335;
/** Columns over which the clouds of a front close, and so much lighter than the road they are at most. */
const CLOSES = 120;
const CLOUDS = 1.12;
/** Columns by which the first light is ahead for every row further up, over which it blinds, and how much. */
const LEANS = 0.4;
const BLINDS = 70;
const FLASH = 0.95;
const NEVER = 100_000;

export const moonlight = new UniformGroup({
  uMoonlight: { value: new Float32Array(3), type: 'vec3<f32>' },
  uHigh: { value: new Float32Array(2), type: 'vec2<f32>' },
  uClouds: { value: new Float32Array(3), type: 'vec3<f32>' },
  uDawn: { value: NEVER, type: 'f32' },
});

export const MOONLIGHT = /* glsl */ `
/** What is left of the light where no lamp shines, white by day. */
uniform vec3 uMoonlight;
/** Rows of the picture: above the first one the air is clear, below the second one it is quite dark. */
uniform vec2 uHigh;
/** Clouds shut out the moon from one column to another, and how thick they are. Below them it is as dark high up as on the road. */
uniform vec3 uClouds;
/** Column on the road from which on it is day already. */
uniform float uDawn;
vec3 moonlight(vec2 at) {
  float closed = uClouds.z * smoothstep(0.0, ${CLOSES.toFixed(1)}, at.x - uClouds.x) * smoothstep(0.0, ${CLOSES.toFixed(1)}, uClouds.y - at.x);
  vec3 high = mix(vec3(1.0), min(vec3(1.0), ${CLOUDS} * uMoonlight), closed);
  vec3 night = mix(high, uMoonlight, smoothstep(uHigh.x, uHigh.y, at.y));
  float past = floor(at.x - uDawn + ${LEANS.toFixed(2)} * (uHigh.y + ${TOWN.toFixed(1)} - at.y));
  if (past < 0.0) return night;
  // The moon and the sky are not in its way.
  float flash = ${FLASH.toFixed(2)} * exp(-past / ${BLINDS.toFixed(1)}) * smoothstep(uHigh.x, uHigh.y, at.y);
  return vec3(1.0) + flash * vec3(1.0, 0.94, 0.8);
}`;

/** Once for every picture. `light`: what a whole night leaves, `night`: how much of it has come, 0..1. `dawn`: units from the beast's centre from which on it is over. */
export function setMoonlight(
  light: ArrayLike<number>,
  night: number,
  dawn: number,
  weather: WeatherView,
  camera: Camera,
): void {
  const { uMoonlight, uHigh, uClouds } = moonlight.uniforms;
  const { homeX, homeY, zoom, y } = camera;
  for (let i = 0; i < 3; i++) uMoonlight[i] = 1 - (1 - light[i]!) * night;
  // Without the shaking of the ground, or the whole sky would have to be painted anew at every step.
  const line = Math.round(homeY / zoom + y);
  uHigh[0] = line - SKY;
  uHigh[1] = line - TOWN;
  moonlight.uniforms.uDawn = Math.round(Math.max(-NEVER, Math.min(NEVER, camera.centerX / zoom + dawn)));
  const { shown, sky, look } = weather;
  // They lean over the front, so high up they begin and end later.
  const leans = homeX / zoom + SKY / look.steep;
  uClouds.set(shown > 0 ? [Math.round(sky.from + leans), Math.round(sky.to + leans), shown] : [0, 0, 0]);
}

/** How much of the moon the clouds have left, 0..1, if it stands in this column of the picture. */
export function moonlit(column: number): number {
  const [from, to, thick] = moonlight.uniforms.uClouds as unknown as [number, number, number];
  return 1 - thick * smoothstep(0, CLOSES, column - from) * smoothstep(0, CLOSES, to - column);
}
