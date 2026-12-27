import type { Texture } from 'pixi.js';
import type { Camera } from '../camera';
import type { Hours } from '../light/hours';
import { hash } from '../math';
import { MOONLIGHT, moonlight } from '../light/moonlight';
import { Painting } from '../painting';
import { BLOTCHES, pixelMesh, writeFrame } from '../pixels';
import { DITHER } from './paint';

/** Now and then a star falls: milliseconds from one to the next and for which it is seen, its direction and how fast it is. */
const FALLING = { every: 23_000, lasts: 620, way: [0.89, 0.456], speed: 0.42 } as const;

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
uniform sampler2D uAtlas;
uniform vec4 uHere;
uniform vec4 uAhead;
/** How much of the landscape ahead has come up. */
uniform float uBlend;
/** Row of the picture at the top edge of the screen, and columns it has moved. */
uniform vec2 uFrom;
/** Where the sun stands on the screen, in art pixels. */
uniform vec2 uSun;
uniform float uGlow;
/** Cold air from the frost, 0..1. */
uniform float uCold;
/** The last stretch, 0..1: behind us it grows dark, and the valley sends its light ahead. */
uniform float uLast;
/** How red the sun on the horizon paints the sky, 0..1, right around it and far away from it. */
uniform float uRed;
uniform vec3 uFire;
uniform vec3 uRose;
/** The sky of the night, how much of it has come, the color of this land in it, and what stays of the light at the horizon. */
uniform vec4 uNight;
uniform float uDark;
uniform vec3 uTint;
uniform vec3 uTrace;
/** Changes a few times a second. */
uniform float uTwinkle;
/** Where the band of stars lies. */
uniform float uBand;
/** The head of a shooting star, and how bright it is. */
uniform vec3 uFalling;
${DITHER}
${BLOTCHES}
${MOONLIGHT}

vec3 pick(vec4 place, vec2 cell) {
  vec2 inside = vec2(mod(cell.x, place.z), clamp(cell.y, 0.0, place.w - 1.0));
  return texelFetch(uAtlas, ivec2(place.xy + inside), 0).rgb;
}

/** Few large stars, more small ones, and dust without number in a band across the sky. */
vec3 stars(vec2 at) {
  // Rises from the horizon on the right to the top above the town, beside the moon.
  float across = dot(at, vec2(-0.5, 0.866)) + uBand + 16.0 * sin(at.x * 0.013);
  float cloud = blotch(at * vec2(0.13, 0.19)) * 0.65 + blotch(at * vec2(0.45, 0.6) + 90.0) * 0.35;
  float band = exp(-across * across / 4200.0) * smoothstep(0.12, 0.75, cloud);
  float luck = scatter(at + 0.5);
  float kind = fract(luck * 7919.0);
  float small = step(luck, 0.0032 + 0.02 * band * band) * (0.3 + 0.7 * kind * kind);
  small *= 0.8 + 0.2 * sin(uTwinkle * (1.0 + 2.0 * kind) + 40.0 * kind);
  vec2 plot = floor(at / vec2(46.0, 38.0));
  float own = scatter(plot + 3.5);
  vec2 star = plot * vec2(46.0, 38.0) + 3.0 + floor(vec2(scatter(plot + 11.5), scatter(plot + 29.5)) * vec2(40.0, 32.0));
  vec2 away = abs(at - star);
  float reach = away.x + away.y;
  float ray = min(away.x, away.y) == 0.0 ? 1.0 : 0.0;
  float glint = 0.72 + 0.28 * sin(uTwinkle * (1.5 + 3.0 * own) + 50.0 * own);
  float large = own > 0.62 ? 0.0 : reach == 0.0 ? 1.0 : ray * step(reach, own < 0.16 ? 2.0 : 1.0) * (own < 0.42 ? 0.6 : 0.0) * glint / reach;
  // Most are white, some blue, and a few as warm as our lamps.
  vec3 hue = kind > 0.86 ? vec3(1.0, 0.82, 0.62) : kind > 0.5 ? vec3(0.78, 0.86, 1.0) : vec3(1.0, 0.98, 0.94);
  return hue * max(small, large) + vec3(0.2, 0.17, 0.27) * band * (0.55 + 0.9 * dither(at));
}

/** A thin streak that fades behind its head. */
float falling(vec2 at) {
  vec2 behind = uFalling.xy - at;
  const vec2 way = vec2(${FALLING.way.join(', ')});
  float along = dot(behind, way);
  bool on = along >= 0.0 && along < 44.0 && abs(dot(behind, vec2(-way.y, way.x))) < 0.6;
  return on ? uFalling.z * (1.0 - along / 44.0) : 0.0;
}

void main() {
  vec2 at = floor(vPixel);
  vec2 cell = at + uFrom;
  vec3 color = pick(uHere, cell);
  if (uBlend > 0.0) color = mix(color, pick(uAhead, cell), uBlend);
  float grain = dither(at) - 0.5;
  // Deeper towards the top of the sky, so that the eye is drawn up.
  float deep = smoothstep(0.0, 1.0, 1.0 - (cell.y + grain * 6.0) / 430.0);
  color *= mix(vec3(1.0), vec3(0.62, 0.72, 0.88), deep * 0.75);
  // The low sun: a wide glow along the horizon and a round one around it.
  vec2 away = (at - uSun) / vec2(1.0, 0.62);
  float disc = exp(-dot(away, away) / 52000.0);
  float height = (at.y - uSun.y) / 86.0;
  float band = exp(-height * height) * smoothstep(-520.0, 40.0, at.x - uSun.x);
  float light = uGlow * (0.30 * disc + 0.24 * band) + grain * 0.03;
  color += vec3(1.0, 0.74, 0.42) * max(0.0, light) * (1.0 - 0.5 * color);
  if (uLast > 0.0) {
    float ahead = clamp((at.x + grain * 14.0) / max(uSun.x, 1.0), 0.0, 1.2);
    color *= mix(vec3(1.0), mix(vec3(0.46, 0.52, 0.72), vec3(1.0), smoothstep(0.0, 0.62, ahead)), uLast);
    float rising = (at.y - uSun.y) / 150.0;
    float dawn = exp(-rising * rising) * smoothstep(0.35, 1.1, ahead);
    color += vec3(1.0, 0.68, 0.30) * dawn * uLast * 0.5 * (1.0 - 0.45 * color);
  }
  color = mix(color, vec3(0.60, 0.70, 0.80), uCold * 0.5 * (1.0 - uDark));
  if (uRed > 0.0) {
    // Only low on the right: the rest of the sky stays as blue as it was.
    vec2 off = (at - uSun) / vec2(1.7, 0.74);
    float fire = exp(-dot(off, off) / 34000.0);
    float rise = (at.y - uSun.y + 26.0) / 96.0;
    float rose = exp(-rise * rise) * smoothstep(-620.0, 60.0, at.x - uSun.x);
    float grained = grain * 0.06;
    // Far from the sun the evening has already begun.
    color *= mix(vec3(1.0), vec3(0.66, 0.7, 0.88), uRed * smoothstep(-160.0, -760.0, at.x - uSun.x));
    color = mix(color, uRose, clamp((rose * 0.85 + grained) * uRed, 0.0, 1.0));
    color = mix(color, uFire, clamp((fire * 0.95 + grained) * uRed, 0.0, 1.0));
  }
  if (uDark > 0.0) {
    vec3 night = pick(uNight, cell) * uTint;
    float trace = smoothstep(330.0, 520.0, cell.y + grain * 18.0);
    night += uTrace * trace * trace;
    night += falling(at) * vec3(0.95, 0.97, 1.0);
    night += stars(at) * smoothstep(505.0, 330.0, cell.y) * smoothstep(0.55, 1.0, uDark);
    night = mix(night, vec3(0.34, 0.42, 0.56), uCold * 0.45);
    color = mix(color, night, uDark * (1.0 - 0.75 * uRed * smoothstep(-420.0, 40.0, at.x - uSun.x) * smoothstep(190.0, 20.0, abs(at.y - uSun.y))));
    color /= moonlight(at);
  }
  finalColor = vec4(min(color, 1.0), 1.0);
}`;

/** The dome of the sky ends this far above the walking line. */
const FOOT = 17;
/** It hardly moves when the camera rises. */
const SINK = 0.24;
/** Units below the walking line that the dome goes on when nothing covers it. */
const HIDDEN = 40;
/**
 * The mountains of the range are solid up to this height above the walking line, and sink by this share. Not
 * higher: in the Fallen City one looks through the arches of an aqueduct.
 */
const RANGE = 92;
const RANGE_SINK = 0.42;

/** Light, cold and the change of landscapes go in this many steps. */
const STEPS = 96;
/** Around the sun on the horizon and far away from it, when it sets and when it rises. */
const SETS = { fire: [1, 0.52, 0.12], rose: [0.95, 0.4, 0.3] } as const;
const RISES = { fire: [1, 0.76, 0.46], rose: [0.98, 0.64, 0.62] } as const;
/** Units from the beast's resting place at which the band of stars leaves the picture at the top. */
const BAND = 60;
/** The stars glitter so often per second. */
const GLITTERS = 4;
/** More than the atlas is wide, to make one number of a place in it. */
const WIDE = 65_536;

/** The dome behind everything: a painted sky, deeper at the top and glowing where the sun is. */
export class Sky {
  readonly painting: Painting;
  /** Where the sun stands, in units from the beast's resting place and the walking line. */
  sunX = 0;
  sunY = 0;
  glow = 1;
  cold = 0;
  last = 0;
  /** Color of the night over this land, and the light it leaves at the horizon. */
  readonly tint: Float32Array;
  readonly trace: Float32Array;
  /** The same on the screen, in art pixels. */
  readonly sun: Float32Array;
  readonly #uniforms;

  /** `first`: what is shown before anything else. `night`: the same over all lands. */
  constructor(first: Texture, night: Texture) {
    const { mesh, uniforms } = pixelMesh(
      'sky',
      fragment,
      first.source,
      {
        uHere: { value: new Float32Array(4), type: 'vec4<f32>' },
        uAhead: { value: new Float32Array(4), type: 'vec4<f32>' },
        uBlend: { value: 0, type: 'f32' },
        uFrom: { value: new Float32Array(2), type: 'vec2<f32>' },
        uSun: { value: new Float32Array(2), type: 'vec2<f32>' },
        uGlow: { value: 1, type: 'f32' },
        uCold: { value: 0, type: 'f32' },
        uLast: { value: 0, type: 'f32' },
        uRed: { value: 0, type: 'f32' },
        uFire: { value: new Float32Array(3), type: 'vec3<f32>' },
        uRose: { value: new Float32Array(3), type: 'vec3<f32>' },
        uNight: { value: new Float32Array(4), type: 'vec4<f32>' },
        uDark: { value: 0, type: 'f32' },
        uTint: { value: new Float32Array(3), type: 'vec3<f32>' },
        uTrace: { value: new Float32Array(3), type: 'vec3<f32>' },
        uTwinkle: { value: 0, type: 'f32' },
        uBand: { value: 0, type: 'f32' },
        uFalling: { value: new Float32Array(3), type: 'vec3<f32>' },
      },
      { moonlight },
    );
    this.painting = new Painting(mesh);
    this.#uniforms = uniforms;
    this.sun = uniforms.uSun;
    this.tint = uniforms.uTint;
    this.trace = uniforms.uTrace;
    writeFrame(uniforms.uNight, night);
    this.show(first, first, 0);
  }

  show(here: Texture, ahead: Texture, blend: number): void {
    writeFrame(this.#uniforms.uHere, here);
    writeFrame(this.#uniforms.uAhead, ahead);
    this.#uniforms.uBlend = blend;
  }

  fit({ width, height, zoom }: Camera): void {
    this.painting.fit(width, height, zoom);
  }

  /** `clock`: the stars stand still when the game does. */
  update({ night, red, rises }: Hours, clock: number, camera: Camera): void {
    const { zoom } = camera;
    const u = this.#uniforms;
    const home = camera.homeY / zoom;
    const sunk = camera.sink(SINK, 0) / zoom;
    u.uFrom[1] = Math.round(u.uHere[3]! - FOOT - home - sunk);
    u.uSun[0] = Math.round((camera.homeX - camera.slide(0.01)) / zoom + this.sunX);
    u.uSun[1] = Math.round(home + sunk + this.sunY);
    // In small steps, so that the sky is not painted anew for changes that nobody sees.
    u.uGlow = Math.round(this.glow * STEPS) / STEPS;
    u.uCold = Math.round(this.cold * STEPS) / STEPS;
    u.uLast = Math.round(this.last * STEPS) / STEPS;
    u.uBlend = Math.round(u.uBlend * STEPS) / STEPS;
    // The range covers the lower part, no need to paint it. While landscapes change it has an open edge.
    const range = camera.homeY - RANGE * zoom + camera.sink(RANGE_SINK, 0);
    const open = camera.homeY + camera.sink(SINK, 0) + HIDDEN * zoom;
    const { painting } = this;
    painting.show((u.uBlend > 0 ? open : range) / zoom);
    painting.uses(0, u.uFrom[1]!);
    painting.uses(1, u.uSun[0]!);
    painting.uses(2, u.uSun[1]!);
    painting.uses(3, u.uGlow);
    painting.uses(4, u.uCold);
    painting.uses(5, u.uBlend);
    painting.uses(6, u.uHere[0]! + u.uHere[1]! * WIDE);
    painting.uses(7, u.uAhead[0]! + u.uAhead[1]! * WIDE);
    painting.uses(8, u.uLast);
    u.uRed = red;
    const { fire, rose } = rises ? RISES : SETS;
    u.uFire.set(fire);
    u.uRose.set(rose);
    painting.uses(9, rises ? -red : red);
    u.uDark = night;
    painting.uses(10, night);
    if (night === 0) return;
    // It crosses the top of the picture on the right of the moon.
    u.uBand = 0.5 * (camera.homeX / zoom + BAND);
    u.uTwinkle = Math.floor((clock * GLITTERS) / 1000);
    painting.uses(11, u.uTwinkle);
    painting.uses(14, this.#fall(clock, camera.width / zoom));
    const { uHigh, uClouds, uDawn } = moonlight.uniforms;
    painting.uses(12, uHigh[0]! + uDawn * WIDE);
    painting.uses(15, uClouds[2]! + uClouds[0]! * WIDE + uClouds[1]! * WIDE ** 2);
    // Both change together, from one land to the next.
    painting.uses(13, u.uTint[0]! + u.uTrace[0]!);
  }

  /** Gives the milliseconds since the last star began to fall, or how long that takes once it is gone. */
  #fall(clock: number, width: number): number {
    const { every, lasts, way, speed } = FALLING;
    const age = Math.min(clock % every, lasts);
    const turn = Math.floor(clock / every);
    const gone = speed * age;
    this.#uniforms.uFalling[0] = Math.round((0.15 + 0.6 * hash(turn, 1)) * width + way[0] * gone);
    this.#uniforms.uFalling[1] = Math.round(12 + 90 * hash(turn, 2) + way[1] * gone);
    this.#uniforms.uFalling[2] = Math.sin((Math.PI * age) / lasts);
    return age;
  }
}
