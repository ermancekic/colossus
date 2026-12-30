/**
 * The ice on the beast: rime on its fur while it lives, and a skin of ice once
 * the cold has it. It lies over the picture of the beast with everything on its
 * back, so whatever moves below it keeps its icicles.
 */
import type { TextureSource } from 'pixi.js';
import { DITHER } from '../land/paint';
import { pixelMesh } from '../pixels';

/** What the coat and the legs have in common: how the ice creeps, and what it makes of a color. */
export const ICE = /* glsl */ `
${DITHER}
const vec3 DEPTHS = vec3(0.12, 0.22, 0.42);
const vec3 BLUE = vec3(0.27, 0.47, 0.70);
const vec3 PALE = vec3(0.56, 0.77, 0.90);
const vec3 BRIGHT = vec3(0.84, 0.94, 0.98);
const vec3 RIME = vec3(0.96, 0.99, 1.0);
float chance(float n, float salt) { return fract(sin(n * 127.1 + salt * 311.7) * 43758.5453); }
float speck(vec2 cell) { return fract(sin(dot(cell, vec2(39.346, 11.135))) * 43758.5453); }

/**
 * How deep in the ice a pixel lies that is so many pixels ahead of its front, on
 * this line across the way it takes. Below 0 nothing has come so far: its needles
 * go ahead of it.
 */
float deepAt(float ahead, float line) {
  float deep = -ahead;
  for (int layer = 0; layer < 2; layer++) {
    float size = layer == 0 ? 6.0 : 15.0;
    float salt = 7.0 * float(layer);
    float row = floor(line / size);
    for (int i = -1; i <= 1; i++) {
      float n = row + float(i);
      float reach = (layer == 0 ? 13.0 : 34.0) * chance(n, salt + 1.0);
      if (ahead >= reach) continue;
      float middle = (n + 0.5 + 0.8 * (chance(n, salt) - 0.5)) * size + 0.6 * (chance(n, salt + 2.0) - 0.5) * ahead;
      if (abs(line - middle) <= 0.5 * size * (1.0 - max(ahead, 0.0) / reach)) deep = max(deep, 0.3 * (reach - ahead));
    }
  }
  return deep;
}

/** Ice in the shades of whatever it covers, broken into planes that catch the light in their own way. */
vec3 iced(vec3 color, vec2 cell) {
  vec2 home = floor(cell / vec2(19.0, 25.0));
  float nearest = 1e5;
  float second = 1e5;
  float plane = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 other = home + vec2(x, y);
    float n = other.x * 17.0 + other.y * 59.0;
    vec2 middle = (other + vec2(chance(n, 3.0), chance(n, 4.0))) * vec2(19.0, 25.0);
    // Slanted, as if the wind had blown it on.
    vec2 away = cell - middle;
    away.x += 0.55 * away.y;
    float far = abs(away.x) * 1.15 + abs(away.y);
    if (far < nearest) { second = nearest; nearest = far; plane = chance(n, 5.0); }
    else second = min(second, far);
  }
  float light = dot(color, vec3(0.34, 0.5, 0.16)) * 1.3 + 0.26 * (plane - 0.45);
  if (second - nearest < 1.3) light += 0.3;
  light = clamp(floor(light * 9.0 + dither(cell)) / 9.0, 0.0, 1.0);
  if (light < 0.33) return mix(DEPTHS, BLUE, light / 0.33);
  if (light < 0.66) return mix(BLUE, PALE, (light - 0.33) / 0.33);
  return mix(PALE, BRIGHT, (light - 0.66) / 0.34);
}

/** How much of a color the ice hides, thin at its front and thicker behind it. */
float hides(float deep, float solid) {
  float grown = smoothstep(0.0, 70.0, deep);
  return mix(mix(0.42, 0.72, grown), mix(0.6, 0.94, grown), solid);
}`;

const coat = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
/** The picture of the beast, where its centre on the ground lies in it, and its size. */
uniform sampler2D uAtlas;
uniform vec4 uBody;
/** Columns from the centre up to which the ice has come, and how solid it is, 0..1. */
uniform float uFront;
uniform float uSolid;
/** Milliseconds for what glitters, 0 if nothing may move, and the column of a light that runs over it. */
uniform float uClock;
uniform float uSheen;
${ICE}
float there(ivec2 at) {
  if (at.x < 0 || at.y < 0 || at.x >= int(uBody.z) || at.y >= int(uBody.w)) return 0.0;
  return texelFetch(uAtlas, at, 0).a;
}
vec4 laid(vec3 color, float much) { return vec4(color * much, much); }

void main() {
  vec2 cell = floor(vPixel);
  // The wind drives it: high up it is a little faster.
  float ahead = cell.x - uFront + 0.09 * (cell.y + 120.0);
  if (ahead > 34.0) discard;
  ivec2 at = ivec2(cell + uBody.xy);
  float deep = deepAt(ahead, cell.y);
  if (deep < 0.0) discard;
  float grown = smoothstep(0.0, 70.0, deep);
  if (there(at) > 0.4) {
    vec4 own = texelFetch(uAtlas, at, 0);
    vec3 ice = iced(own.rgb / own.a, cell);
    float much = hides(deep, uSolid);
    // Snow and rime lie on every edge that looks up.
    if (there(at - ivec2(0, 1)) < 0.4) { ice = RIME; much = 0.96; }
    else if (there(at - ivec2(0, 2)) < 0.4 && speck(cell) < 0.3 + 0.6 * grown) { ice = mix(ice, RIME, 0.8); much = 0.92; }
    else if (there(at - ivec2(0, 4)) < 0.4 && speck(cell) < 0.5 * grown) { ice = mix(ice, RIME, 0.6); much = 0.88; }
    // The front itself is white.
    if (deep < 3.0 && speck(cell) < 0.8) { ice = RIME; much = max(much, 0.9); }
    float band = 1.0 - abs(cell.x + 0.4 * cell.y - uSheen) / 24.0;
    if (band > dither(cell)) { ice = RIME; much = max(much, 0.9); }
    if (uClock > 0.0 && grown > 0.5) {
      // Now and then a star of light in it.
      vec2 field = floor(cell / 31.0);
      float n = field.x * 13.0 + field.y * 71.0;
      vec2 away = abs(cell - field * 31.0 - floor(31.0 * vec2(chance(n, 8.0), chance(n, 9.0))));
      float beat = sin(uClock * 0.0017 + 40.0 * chance(n, 10.0));
      if (away.x * away.y == 0.0 && away.x + away.y <= (beat > 0.985 ? 2.0 : 0.0) && beat > 0.95) { ice = vec3(1.0); much = 1.0; }
    }
    finalColor = laid(ice, much);
    return;
  }
  if (there(at + ivec2(0, 1)) > 0.4 && chance(cell.x, 30.0) < 0.75 * grown) {
    finalColor = laid(RIME, 0.95);
    return;
  }
  // Icicles hang from whatever is above them, three to five pixels to each of them.
  float group = floor(cell.x / 5.0);
  float full = chance(group, 21.0);
  float beside = abs(cell.x - 5.0 * group - 1.0 - floor(3.0 * chance(group, 22.0)));
  float hangs = 20.0 * full * full * grown * mix(0.7, 1.0, uSolid) - 5.0 * beside;
  for (int up = 1; up <= int(hangs); up++) {
    if (there(at - ivec2(0, up)) < 0.4) continue;
    // Nothing hangs from a flake in the air.
    if (there(at - ivec2(0, up + 2)) < 0.4) break;
    finalColor = laid(beside < 0.5 ? BRIGHT : PALE, 0.94);
    return;
  }
  discard;
}`;

type Pair = readonly [x: number, y: number];

export class IceCoat {
  readonly view;
  readonly #uniforms;

  /** `body`: the beast's own picture, in which its centre on the ground lies at `origin`. */
  constructor(body: TextureSource, origin: Pair, size: Pair) {
    const { mesh, uniforms } = pixelMesh('ice coat', coat, body, {
      uBody: { value: new Float32Array([...origin, ...size]), type: 'vec4<f32>' },
      uFront: { value: 0, type: 'f32' },
      uSolid: { value: 0, type: 'f32' },
      uClock: { value: 0, type: 'f32' },
      uSheen: { value: NOWHERE, type: 'f32' },
    });
    uniforms.uSize.set(size);
    uniforms.uOrigin.set(origin);
    this.view = mesh;
    this.view.visible = false;
    this.#uniforms = uniforms;
  }

  update(front: number, solid: number, clock: number, sheen: number | null): void {
    this.view.visible = front > -Infinity;
    if (!this.view.visible) return;
    const u = this.#uniforms;
    u.uFront = Math.round(front);
    u.uSolid = solid;
    u.uClock = clock % 1e6;
    u.uSheen = sheen ?? NOWHERE;
  }
}

/** Far beyond every picture. */
const NOWHERE = -9999;

const floor = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
uniform float uFront;
uniform float uSolid;
/** 1 before the legs, 0 behind them. */
uniform float uNear;
${ICE}
void main() {
  vec2 cell = floor(vPixel);
  float high = -cell.y + 4.0 * uNear;
  vec4 color = vec4(0.0);
  for (int layer = 0; layer < 2; layer++) {
    float size = layer == 0 ? 9.0 : 21.0;
    float salt = 40.0 + 7.0 * float(layer) + 50.0 * uNear;
    float row = floor(cell.x / size);
    for (int i = -3; i <= 2; i++) {
      float n = row + float(i);
      float root = (n + chance(n, salt)) * size;
      float full = chance(n, salt + 1.0);
      float tall = (4.0 + (layer == 0 ? 12.0 : 32.0) * full * full) * uSolid * smoothstep(0.0, 60.0, uFront + 26.0 - root);
      // They lean the way the wind blows.
      float aside = cell.x - root - (0.25 + 0.5 * chance(n, salt + 2.0)) * high;
      float wide = (2.0 + 2.5 * float(layer)) * (1.0 - high / max(tall, 0.5));
      if (high < 0.0 || high >= tall || abs(aside) > wide) continue;
      color = vec4(aside < 0.0 ? mix(BRIGHT, RIME, uNear) : mix(BLUE, PALE, 0.35 + 0.65 * uNear), 1.0) * 0.95;
    }
  }
  // Between them the road is white.
  float sheet = uSolid * smoothstep(-10.0, 50.0, uFront + 26.0 - cell.x);
  if (color.a == 0.0 && high <= 0.0 && dither(cell) < 0.75 * sheet) color = vec4(mix(PALE, BRIGHT, speck(cell)), 1.0) * 0.8;
  if (color.a == 0.0) discard;
  finalColor = color;
}`;

/** Columns before and behind the centre, and rows above and below the walking line. */
const AROUND = { left: 270, right: 380, up: 40, down: 10 } as const;

/** The road freezes with it: crystals that grow behind its legs and before them, and hold them where they are. */
export class IceFloor {
  readonly behind;
  readonly before;
  readonly #uniforms;

  constructor(atlas: TextureSource) {
    const quad = (near: 0 | 1) => {
      const { mesh, uniforms } = pixelMesh('ice floor', floor, atlas, {
        uFront: { value: 0, type: 'f32' },
        uSolid: { value: 0, type: 'f32' },
        uNear: { value: near, type: 'f32' },
      });
      const { left, right, up, down } = AROUND;
      uniforms.uOrigin.set([left, up]);
      uniforms.uSize.set([left + right, up + near * down]);
      mesh.visible = false;
      return { mesh, uniforms };
    };
    const [behind, before] = [quad(0), quad(1)];
    this.behind = behind.mesh;
    this.before = before.mesh;
    this.#uniforms = [behind.uniforms, before.uniforms];
  }

  /** On a beast that walks there is nothing to see of it: the road goes by. */
  update(front: number, solid: number): void {
    this.behind.visible = this.before.visible = solid > 0;
    for (const uniforms of this.#uniforms) {
      uniforms.uFront = Math.round(front);
      uniforms.uSolid = solid;
    }
  }
}
