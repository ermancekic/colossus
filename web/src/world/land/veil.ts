/**
 * What the weather does to the whole land: the air full of rain, fog or sand
 * between the planes, and the wind in trees and grass. All planes share these
 * uniforms like those of the dusk. A front has edges, so one end of the
 * picture can lie in the rain while the sun still shines on the other.
 */
import { UniformGroup } from 'pixi.js';
import { EDGE, type WeatherView } from '../light/weather';
import { lerp, smoothstep } from '../math';

const NOWHERE = 1e6;
/** Units over which the air grows thick at an edge, on the horizon and on the road. */
const SOFT = [230, 150] as const;

export const veil = new UniformGroup({
  uVeil: { value: new Float32Array(4), type: 'vec4<f32>' },
  uThin: { value: new Float32Array(2), type: 'vec2<f32>' },
  uEdges: { value: new Float32Array(4).fill(NOWHERE), type: 'vec4<f32>' },
  uTorn: { value: new Float32Array(4), type: 'vec4<f32>' },
  uBlow: { value: new Float32Array(4), type: 'vec4<f32>' },
  uWet: { value: new Float32Array(3), type: 'vec3<f32>' },
  uSheen: { value: new Float32Array(3), type: 'vec3<f32>' },
  uRain: { value: new Float32Array(3), type: 'vec3<f32>' },
  uSwelter: { value: new Float32Array(2), type: 'vec2<f32>' },
});

/** Places are units from the middle of the walk and above the walking line, `depth` is 0 on the horizon and 1 on the road. */
export const VEIL = /* glsl */ `
/** Its color, and how much of it lies before the horizon. */
uniform vec4 uVeil;
/** How fast it thins out towards us, and how much of it is left high up. */
uniform vec2 uThin;
/** Where the weather begins and ends on the horizon, and the same on the road. */
uniform vec4 uEdges;
/** A roar has torn it open: middle, radius, and how far, 0..1. */
uniform vec4 uTorn;
float veiled(vec2 at, float depth) {
  vec2 edges = mix(uEdges.xy, uEdges.zw, depth);
  float soft = mix(${SOFT[0].toFixed(1)}, ${SOFT[1].toFixed(1)}, depth);
  float share = smoothstep(0.0, soft, at.x - edges.x) * smoothstep(0.0, soft, edges.y - at.x);
  share *= uVeil.a * exp(-uThin.x * depth) * mix(1.0, uThin.y, clamp(at.y / 300.0, 0.0, 1.0));
  float away = length((at - uTorn.xy) * vec2(1.0, 1.2));
  return share * (1.0 - uTorn.w * (1.0 - smoothstep(uTorn.z * 0.8, uTorn.z, away)));
}
/** How far the rain leans to the left on its way down, units it has fallen, and how bright it is. */
uniform vec3 uRain;
/** Rain between the planes, too far away for single drops: streaks that run on from one plane to the next. */
float drizzle(vec2 at) {
  float column = floor(at.x - uRain.x * at.y);
  float fallen = (at.y + uRain.y) / 36.0 + 9.0 * scatter(vec2(column, 3.0));
  return uRain.z * step(0.9, scatter(vec2(column, floor(fallen)))) * step(fract(fallen), 0.27);
}
/** Wind all through the weather, column where a gust begins, how much stronger it is, and how far its waves have run. Below 0 it blows to the left. */
uniform vec4 uBlow;
float blown(float column) {
  float inside = clamp(min(column - uEdges.z, uEdges.w - column) / ${EDGE.toFixed(1)}, 0.0, 1.0);
  float gust = smoothstep(-100.0, 0.0, column - uBlow.y) * (1.0 - smoothstep(420.0, 760.0, column - uBlow.y));
  return inside * (uBlow.x + uBlow.z * gust) * (0.78 + 0.22 * sin(column * 0.045 + uBlow.w));
}
/** How hot the air over the ground is, 0..1, and how far its waves have risen. */
uniform vec2 uSwelter;
/** Pixels by which it moves a row so high above the walking line to the side: hot air rises in waves, and most of it lies low over the ground far away. */
float swims(float high, float depth) {
  float wave = sin(high * 0.55 - uSwelter.y) + 0.7 * sin(high * 0.21 - uSwelter.y * 0.6 + 2.0);
  return uSwelter.x * (1.0 - depth) * wave * (1.0 - smoothstep(60.0, 190.0, high));
}
/** How wet the land is, from which column on, and seconds for what glitters on it. */
uniform vec3 uWet;
/** What of the sky lies in the puddles. */
uniform vec3 uSheen;
float soaked(float column) { return uWet.x * smoothstep(0.0, 260.0, column - uWet.y); }`;

/** What lies in the puddles while it rains is the grey above, afterwards the sky. */
const CLEAR_SKY = [0.66, 0.82, 0.86] as const;

/** Milliseconds in which a wave of hot air rises by one radian. */
const RISES_MS = 260;

/** Once for every picture, before anything is drawn that lies in it. `swelter`: how hot the air over the ground is, 0..1. */
export function setVeil(weather: WeatherView, clock: number, swelter = 0): void {
  const { uSwelter, uVeil, uThin, uEdges, uTorn, uBlow, uWet, uSheen, uRain } = veil.uniforms;
  const { look, shown, sky, road, torn, gale, wet } = weather;
  uVeil.set(look.air);
  uVeil[3] = look.thick * shown;
  uThin.set(look.thins);
  uEdges[0] = sky.from;
  uEdges[1] = sky.to;
  uEdges[2] = road.from;
  uEdges[3] = road.to;
  uTorn.set([torn.x, torn.y, torn.radius, torn.open]);
  uBlow.set([shown * gale.steady, gale.front, shown * gale.gust, gale.waves]);
  uRain.set([-2 * gale.steady, weather.fallen, look.wet ? 0.17 : 0]);
  // In steps, and starting over before the shader runs out of digits.
  uWet.set([wet.amount, wet.from, Math.floor(clock / 160) % 997]);
  uSwelter.set([swelter, (clock / RISES_MS) % (200 * Math.PI)]);
  const grey = overcast(weather, 0);
  for (let i = 0; i < 3; i++) uSheen[i] = lerp(CLEAR_SKY[i]!, look.air[i]! + 0.1, grey);
}

/** How much of the sky over this place on the horizon is hidden, 0..1. */
export const overcast = ({ sky, shown }: WeatherView, x: number): number =>
  shown * smoothstep(0, SOFT[0], x - sky.from) * smoothstep(0, SOFT[0], sky.to - x);
