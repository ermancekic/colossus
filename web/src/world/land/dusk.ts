/**
 * Darkness over the whole land. All planes share these uniforms, so the land
 * changes at once without telling every plane. What is drawn as a plain picture
 * takes its color from `tints`.
 */
import { UniformGroup } from 'pixi.js';
import type { Hours } from '../light/hours';
import { lerp, mixColor } from '../math';
import type { Tide } from '../red/tide';

type Shade = readonly [number, number, number, number];
/** Color and how much of it lies on the furthest planes: rust while the beast turns red, and the black land when it reigns. */
const RUST: Shade = [0.5, 0.16, 0.13, 0.26];
const REIGN: Shade = [0.12, 0.03, 0.065, 0.9];
/** The blue of a night that still lets every mountain be seen, and the light of a red sun. The night takes most of the light elsewhere, see light/moonlight.ts. */
const NIGHT: Shade = [0.2, 0.22, 0.44, 0.34];
const SETTING_SUN: Shade = [0.98, 0.43, 0.24, 0.34];
const RISING_SUN: Shade = [1, 0.62, 0.52, 0.3];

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

const WHITE = 0xffffff;
/** To lay over plain pictures, as 0xrrggbb. Whoever draws them asks anew for every picture. */
export const tints = { cloud: WHITE, wayside: WHITE, dust: WHITE, smoke: WHITE };
type Tinted = keyof typeof tints;

const TINTS: Record<Tinted, { rust: number; reign: number; night: number; red: number }> = {
  cloud: { rust: 0xf2b2a3, reign: 0x421c26, night: 0x8488c0, red: 0xffc0a2 },
  /** What stands by the wayside keeps enough light to be found. */
  wayside: { rust: 0xffe6dc, reign: 0xa8747a, night: WHITE, red: 0xffe2cc },
  /** Dust has no light of its own: in the end it is hardly more than a shadow on the path. */
  dust: { rust: 0xf2c8b4, reign: 0x7a4e4e, night: 0xa8a2c0, red: 0xf6cfae },
  smoke: { rust: WHITE, reign: 0x8a6a78, night: 0xb4b2d2, red: 0xffdcc4 },
};
const TINTED = Object.keys(TINTS) as Tinted[];

/** Lays one shade over what is there already. */
function over(there: Float32Array, [r, g, b, amount]: Shade, part: number): void {
  const share = amount * part;
  if (share === 0) return;
  const left = there[3]! * (1 - share);
  [r, g, b].forEach((color, i) => (there[i] = (color * share + there[i]! * left) / (share + left)));
  there[3] = share + left;
}

/** Once for every picture, before anything takes its colors from here. */
export function setDusk({ crimson, reign }: Tide, { night, red, rises }: Hours): void {
  const { uDusk, uEmbers } = dusk.uniforms;
  for (let i = 0; i < 3; i++) uEmbers[i] = EMBERS[i]! * reign;
  for (let i = 0; i < 3; i++) uDusk[i] = lerp(RUST[i]!, REIGN[i]!, reign);
  uDusk[3] = lerp(RUST[3] * crimson, REIGN[3], reign);
  over(uDusk, rises ? RISING_SUN : SETTING_SUN, red);
  over(uDusk, NIGHT, night);
  for (const name of TINTED) {
    const tint = TINTS[name];
    const day = mixColor(mixColor(WHITE, tint.rust, crimson), tint.red, red);
    tints[name] = mixColor(mixColor(day, tint.night, night), tint.reign, reign);
  }
}
