import type { TextureSource } from 'pixi.js';
import type { Camera } from '../camera';
import { DITHER } from '../land/paint';
import { Painting } from '../painting';
import { pixelMesh } from '../pixels';

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
/** Where it rises, in art pixels of the screen. */
uniform vec2 uFire;
/** How dense it is, 0..1, how far it has risen in pixels, and how far it has blown over the sky, 0..1. */
uniform float uThick;
uniform float uRisen;
uniform float uSpread;
/** Steam: where it boils up, in pixels beside the fire, and how dense it is. */
uniform vec2 uSteam;
/** How brightly the fire lights it from below. */
uniform float uGlow;
/** Seconds. */
uniform float uTime;
/** What the darkness of the land leaves of its colors. */
uniform vec3 uLight;
${DITHER}
float scatter(vec2 at) { return fract(sin(dot(at, vec2(12.9898, 78.233))) * 43758.5453); }

float cloud(vec2 at) {
  vec2 corner = floor(at);
  vec2 inside = fract(at);
  inside *= inside * (3.0 - 2.0 * inside);
  return mix(
    mix(scatter(corner), scatter(corner + vec2(1.0, 0.0)), inside.x),
    mix(scatter(corner + vec2(0.0, 1.0)), scatter(corner + vec2(1.0, 1.0)), inside.x),
    inside.y);
}

/** How much smoke there is side pixels beside the fire and up pixels above the road, below 0 none. */
float smoke(float side, float up) {
  // A column that widens, and leans towards us: the wind comes with the frost.
  float aside = side - 0.12 * up;
  float column = 1.0 - abs(aside) / (30.0 + 0.36 * up);
  // High up it lies down over the sky, further back than ahead.
  float roof = smoothstep(150.0, 235.0, up) * (1.0 - abs(aside) / (uSpread * (aside < 0.0 ? 620.0 : 430.0) + 1.0));
  float top = smoothstep(uRisen, uRisen - 70.0, up);
  return (max(column, 0.85 * roof) + 0.25) * top * uThick - 0.25;
}

/** The same for the steam that the wall of the frost leaves behind. The wind blows it towards us. */
float steam(float side, float up) {
  float aside = side - uSteam.x - 0.1 * up;
  float curtain = 1.0 - abs(aside) / (aside < 0.0 ? 60.0 : 46.0 + 0.2 * up);
  return (curtain * smoothstep(270.0, 120.0, up) + 0.3) * uSteam.y - 0.3;
}

/** Round billows on a drifting grid. Finds the foremost at this spot: how deep inside it, and how far to its lit side. */
void billow(bool pale, vec2 at, float size, vec2 wind, float salt, inout float deep, inout float lit) {
  vec2 drift = wind * uTime;
  vec2 place = (at - drift) / size;
  vec2 corner = floor(place);
  for (int i = 0; i < 9; i++) {
    vec2 cell = corner + vec2(float(i % 3 - 1), float(i / 3 - 1));
    vec2 middle = cell + 0.15 + 0.7 * vec2(scatter(cell + salt), scatter(cell + salt + 31.7));
    vec2 there = middle * size + drift;
    // At the edges they are smaller, but never as small as bubbles.
    float full = 0.25 + 1.6 * (pale ? steam(there.x, there.y) : smoke(there.x, there.y));
    if (full < 0.45) continue;
    float round_ = size * (0.62 + 0.42 * scatter(cell + salt + 7.9)) * min(full, 1.0);
    vec2 away = at - there;
    float inside = 1.0 - dot(away, away) / max(round_ * round_, 1.0);
    if (inside <= 0.0 || inside < deep) continue;
    deep = inside;
    lit = dot(away, vec2(0.6, 0.8)) / max(round_, 1.0);
  }
}

void main() {
  vec2 cell = floor(vPixel);
  float up = uFire.y - cell.y;
  if (up < 0.0) discard;
  vec2 at = vec2(cell.x - uFire.x, up);
  float grain = dither(cell);
  // Most of the picture is clear, and to find that out must cost nothing.
  float aside = at.x - 0.12 * up;
  bool nearSteam = uSteam.y > 0.0 && abs(at.x - uSteam.x) < 190.0;
  bool nearSmoke = up < uRisen + 60.0 &&
    (abs(aside) < 95.0 + 0.36 * up || (up > 95.0 && aside < 65.0 + 430.0 * uSpread && aside > -65.0 - 620.0 * uSpread));
  if (!nearSteam && !nearSmoke) discard;
  // Nothing that smokes is quite round.
  vec2 ragged = (at - vec2(9.0, 36.0) * uTime) / 11.0;
  at += 11.0 * vec2(cloud(ragged) - 0.5, cloud(ragged + 41.0) - 0.5) + 4.0 * vec2(cloud(ragged * 2.7) - 0.5);
  float glow = uGlow * exp(-length(vec2(0.62 * at.x, 0.55 * up)) / 66.0);
  float deep = 0.0;
  float lit = 0.0;
  if (nearSteam) {
    billow(true, at, 34.0, vec2(15.0, 74.0), 83.0, deep, lit);
    if (deep > 0.0) {
      float light = floor(clamp(0.5 + 0.6 * lit, 0.0, 1.0) * 4.0 + 0.6 * grain) / 4.0;
      vec3 vapor = mix(vec3(0.58, 0.68, 0.79), vec3(0.96, 0.99, 1.0), light) * uLight;
      vapor = mix(vapor, vec3(1.0, 0.72, 0.46), min(0.7, floor(glow * 7.0 + 0.6 * grain) / 7.0));
      float solid = 0.5 + 0.4 * step(0.3 - 0.25 * grain, deep);
      finalColor = vec4(vapor * solid, solid);
      return;
    }
  }
  billow(false, at, 52.0, vec2(7.0, 30.0), 3.0, deep, lit);
  // Smaller ones roll over the large ones.
  float small = 0.35 * deep;
  float shine = lit;
  billow(false, at, 25.0, vec2(11.0, 44.0), 57.0, small, shine);
  if (deep <= 0.0 && small <= 0.0) discard;
  float tone = clamp(0.36 + 0.34 * lit + 0.3 * shine, 0.0, 1.0);
  tone = floor(tone * 5.0 + 0.5 * grain) / 5.0;
  vec3 color = mix(vec3(0.15, 0.115, 0.15), vec3(0.47, 0.4, 0.42), tone) * uLight;
  // Lit from below, on the side that is turned to the fire.
  float near = glow * clamp(1.0 - 1.15 * shine, 0.12, 1.5);
  near = min(0.9, floor(near * 8.0 + 0.6 * grain) / 8.0);
  color = mix(color, vec3(0.93, 0.4, 0.13), near);
  // Its edges are thin.
  float solid = 0.55 + 0.4 * step(0.3 - 0.25 * grain, max(deep, small));
  finalColor = vec4(min(color, 1.0) * solid, solid);
}`;

/** Pictures of it per second. It rolls so slowly that more could not be told apart. */
const PICTURES = 10;
/** Farther than this many art pixels it is painted anew instead of being shifted. */
const SHIFTS = 4;
/** Units per second its top climbs, and seconds until the wind has spread it over the sky. */
const CLIMBS = 135;
const SPREADS = 5;
/** Less than this cannot be seen. */
const LEAST = 0.02;

/** Black smoke that rises from the burning road and lies down over the sky behind us, and the steam of the frost. */
export class Pall {
  readonly painting: Painting;
  /** Where it rises: units from the beast's centre. */
  x = 0;
  /** How dense it is, and how brightly the fire below still lights it, both 0..1. */
  thick = 0;
  glow = 0;
  /** Where the frost steams, units from the beast's centre, and how much, 0..1. */
  steamX = 0;
  steam = 0;
  /** Seconds since it began to rise. */
  #age = 0;
  readonly #uniforms;

  constructor(atlas: TextureSource) {
    const { mesh, uniforms } = pixelMesh('pall', fragment, atlas, {
      uFire: { value: new Float32Array(2), type: 'vec2<f32>' },
      uThick: { value: 0, type: 'f32' },
      uRisen: { value: 0, type: 'f32' },
      uSpread: { value: 0, type: 'f32' },
      uSteam: { value: new Float32Array(2), type: 'vec2<f32>' },
      uGlow: { value: 0, type: 'f32' },
      uTime: { value: 0, type: 'f32' },
      uLight: { value: new Float32Array(3), type: 'vec3<f32>' },
    });
    this.painting = new Painting(mesh);
    this.painting.view.visible = false;
    this.#uniforms = uniforms;
  }

  reset(): void {
    this.thick = this.glow = this.steam = this.#age = 0;
    this.#uniforms.uTime = -1;
  }

  fit({ width, height, zoom }: Camera): void {
    this.painting.fit(width, height, zoom);
  }

  /** `reign`: how far the night of the Red Colossus has come. `ms`: milliseconds of game time. */
  update(reign: number, ms: number, camera: Camera): void {
    const { painting } = this;
    const u = this.#uniforms;
    painting.view.visible = this.thick + this.steam > LEAST;
    if (!painting.view.visible) {
      this.#age = 0;
      u.uTime = -1;
      return;
    }
    this.#age += ms / 1000;
    const { zoom, centerX, groundY } = camera;
    const time = Math.floor(this.#age * PICTURES) / PICTURES;
    const x = centerX / zoom + this.x;
    const y = groundY / zoom;
    // Between two pictures it is only shifted with the land. What that uncovers at the edge is a few pixels wide.
    if (time !== u.uTime || Math.abs(x - u.uFire[0]!) > SHIFTS || Math.abs(y - u.uFire[1]!) > SHIFTS) {
      u.uTime = time;
      u.uFire[0] = Math.round(x);
      u.uFire[1] = Math.round(y);
      u.uThick = this.thick;
      u.uSteam[0] = Math.round(this.steamX - this.x);
      u.uSteam[1] = this.steam > LEAST ? this.steam : 0;
      u.uGlow = this.glow;
      u.uRisen = 60 + CLIMBS * time;
      u.uSpread = Math.min(1, time / SPREADS);
      u.uLight.set([1 - 0.35 * reign, 1 - 0.55 * reign, 1 - 0.5 * reign]);
      painting.uses(0, time);
      painting.uses(1, u.uFire[0]!);
      painting.uses(2, u.uFire[1]!);
      painting.show(u.uFire[1]! + 1);
    }
    painting.view.position.set(Math.round((x - u.uFire[0]!) * zoom), Math.round((y - u.uFire[1]!) * zoom));
  }
}
