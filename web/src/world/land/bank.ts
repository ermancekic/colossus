import type { TextureSource } from 'pixi.js';
import { landExtras } from '../../assets/manifest';
import type { Camera } from '../camera';
import type { WeatherView } from '../light/weather';
import { smoothstep } from '../math';
import { Painting } from '../painting';
import { pixelMesh, writeFrame } from '../pixels';
import type { TextureStore } from '../scene';
import { DUSK, dusk } from './dusk';
import { DITHER } from './paint';

/** Units from its edges within which there are gaps between its clouds. */
const CLOSED = 150;

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
uniform sampler2D uAtlas;
/** The two cloud mountains it is piled up from. */
uniform vec4 uTowers[2];
/** Column of the middle of the walk and row of the horizon, in art pixels of the screen. */
uniform vec2 uHome;
/** Columns from there at which it begins and ends on the horizon. */
uniform vec2 uSpan;
uniform float uSteep;
uniform vec3 uDeep;
uniform vec3 uLit;
uniform vec3 uAir;
uniform float uShown;
/** Lightning: its column, how it is bent, how brightly it lights the clouds, and how much of the bolt itself is seen. */
uniform vec4 uBolt;
/** How strongly a rainbow stands before it. */
uniform float uBow;
${DITHER}
${DUSK}
float scatter(vec2 at) { return fract(sin(dot(at, vec2(12.9898, 78.233))) * 43758.5453); }

/** Columns and rows from one cloud to the next. */
const vec2 APART = vec2(150.0, 72.0);
const vec3 FLASH = vec3(0.78, 0.8, 1.0);
/** So far within it is a closed blanket without any gaps. */
const float CLOSED = ${CLOSED.toFixed(1)};

/** How far within the front a place is: it towers up from where it begins, and lifts from the horizon where it ends. */
float within(float column, float height) {
  return min((column - uSpan.x) * uSteep - height, height - (column - uSpan.y) * uSteep);
}

/** The bolt runs down in crooked steps, and one arm of it ends in the air. */
float struck(float column, float height) {
  float row = floor(height / 11.0);
  float part = fract(height / 11.0);
  float bend = mix(scatter(vec2(row, uBolt.y)), scatter(vec2(row + 1.0, uBolt.y)), part) - 0.5;
  float trunk = abs(column - uBolt.x - 26.0 * bend - 0.09 * height);
  float arm = mix(scatter(vec2(row, uBolt.y + 5.0)), scatter(vec2(row + 1.0, uBolt.y + 5.0)), part) - 0.5;
  float fork = height > 235.0 || height < 165.0 ? 99.0 : abs(column - uBolt.x + 0.6 * (235.0 - height) - 14.0 * arm - 21.0);
  if (height > 335.0) return 0.0;
  return max(1.0 - 0.34 * floor(trunk), 0.6 - 0.34 * floor(fork));
}

/** Their pictures end in a straight line and streaks of haze. High up that would look cut off, so billows hang down there, and the ends are round. */
float hollow(float column, float across) {
  vec2 swells = fract(column / vec2(47.0, 29.0) + vec2(0.0, 0.4)) * 2.0 - 1.0;
  return 13.0 + dot(swells * swells, vec2(11.0, 7.0)) + 30.0 * pow(abs(2.0 * column / across - 1.0), 5.0);
}

/** The foremost cloud at this place: how bright it is, below 0 none. */
float billow(float column, float height) {
  // The clouds move with the front, so they are counted from its beginning.
  float along = column - uSpan.x;
  for (int k = 3; k >= 0; k--) {
    float row = floor(height / APART.y) - float(k);
    float shift = 0.5 * mod(row, 2.0);
    float nearest = floor(along / APART.x + shift);
    for (int i = -1; i <= 1; i++) {
      vec2 cell = vec2(nearest + float(i), row);
      vec2 luck = vec2(scatter(cell), scatter(cell + 17.3));
      vec2 foot = (cell + vec2(0.2 - shift + 0.6 * luck.x, 0.6 * luck.y - 0.3)) * APART;
      vec4 tower = uTowers[luck.x + luck.y > 0.9 ? 0 : 1];
      if (within(foot.x + uSpan.x, foot.y + 0.5 * tower.w) < -20.0) continue;
      vec2 texel = floor(vec2(along - foot.x + 0.5 * tower.z, tower.w - height + foot.y));
      if (texel.x < 0.0 || texel.y < 0.0 || texel.x >= tower.z || texel.y >= tower.w) continue;
      if (tower.w - texel.y <= hollow(texel.x, tower.z)) continue;
      vec4 color = texelFetch(uAtlas, ivec2(tower.xy + texel), 0);
      if (color.a > 0.5) return smoothstep(0.6, 0.95, dot(color.rgb, vec3(0.3, 0.59, 0.11)));
    }
  }
  return -1.0;
}

void main() {
  vec2 at = floor(vPixel);
  float grain = dither(at);
  if (grain > uShown) discard;
  float column = at.x - uHome.x;
  float height = uHome.y - at.y;
  float inside = within(column, height);
  float light = inside < -400.0 ? -1.0 : billow(column, height);
  if (light < 0.0 && inside < CLOSED) discard;
  light = max(light, 0.0);
  // Its outer billows still stand in the sun.
  float rim = exp(-max(inside, 0.0) / 120.0);
  vec3 color = mix(uDeep, uLit, light * (0.42 + 0.58 * rim));
  color *= 1.0 - 0.22 * smoothstep(120.0, 460.0, height);
  // Below it hangs what falls from it.
  float below = floor((1.0 - smoothstep(10.0, 170.0, height)) * 12.0 + grain) / 12.0;
  color = mix(color, uAir, 0.9 * below * smoothstep(0.0, 60.0, inside));
  if (uBolt.z > 0.0) {
    vec2 away = vec2(column - uBolt.x, 1.2 * (height - 210.0));
    float near = exp(-dot(away, away) / 42000.0);
    color += FLASH * floor(uBolt.z * (0.12 + near * (0.35 + 0.65 * light)) * 10.0 + grain) / 10.0 * 0.62;
    if (uBolt.w > 0.0) color = mix(color, vec3(0.97, 0.96, 1.0), clamp(struck(column, height), 0.0, 1.0));
  }
  if (uBow > 0.0) {
    float ring = (length(vec2(column + 70.0, height + 130.0)) - 385.0) / 30.0;
    vec3 hues = clamp(vec3(1.6 - abs(ring - 0.95) * 3.4, 1.5 - abs(ring - 0.55) * 4.2, 1.6 - abs(ring - 0.18) * 4.2), 0.0, 1.0);
    float bow = step(0.0, ring) * step(ring, 1.0) * uBow * smoothstep(20.0, 90.0, inside) * (0.35 + 0.65 * below);
    color += hues * floor(bow * 8.0 + grain) / 8.0 * 0.3;
  }
  // It takes the light of the hour like the mountains, but less of it, so that they stand out before it. The red sky burns below it.
  finalColor = dusky(vec4(color, 1.0), 0.65) + vec4(uEmbers * (0.4 * light + 0.9 * below), 0.0);
}`;

/** Its horizon lies behind the mountains, so high above the walking line, and it follows the camera like the highest of them. */
const FOOT = 60;
const SINK = 0.3;
/** What comes and goes with it changes in this many steps. */
const STEPS = 32;

/** The front as it stands in the sky: a dark bank at the horizon that grows, passes over our heads and goes away behind us. */
export class Bank {
  readonly painting: Painting;
  /** Nothing of the sky behind it can be seen, so that need not be drawn. */
  covers = false;
  readonly #uniforms;

  constructor(textures: TextureStore, atlas: TextureSource) {
    const { mesh, uniforms } = pixelMesh(
      'bank',
      fragment,
      atlas,
      {
        uTowers: { value: new Float32Array(8), type: 'vec4<f32>', size: 2 },
        uHome: { value: new Float32Array(2), type: 'vec2<f32>' },
        uSpan: { value: new Float32Array(2), type: 'vec2<f32>' },
        uSteep: { value: 1, type: 'f32' },
        uDeep: { value: new Float32Array(3), type: 'vec3<f32>' },
        uLit: { value: new Float32Array(3), type: 'vec3<f32>' },
        uAir: { value: new Float32Array(3), type: 'vec3<f32>' },
        uShown: { value: 0, type: 'f32' },
        uBolt: { value: new Float32Array(4), type: 'vec4<f32>' },
        uBow: { value: 0, type: 'f32' },
      },
      { dusk },
    );
    writeFrame(uniforms.uTowers.subarray(0, 4), textures.one(landExtras['tower-0']));
    writeFrame(uniforms.uTowers.subarray(4), textures.one(landExtras['tower-1']));
    this.painting = new Painting(mesh);
    this.painting.view.visible = false;
    this.#uniforms = uniforms;
  }

  fit({ width, height, zoom }: Camera): void {
    this.painting.fit(width, height, zoom);
  }

  /** `sun`: how brightly it shines from the right, 0..1. */
  update({ look, shown, sky, road, bolt, showing }: WeatherView, sun: number, camera: Camera): void {
    const { painting } = this;
    const { zoom } = camera;
    const u = this.#uniforms;
    u.uShown = Math.ceil(shown * STEPS) / STEPS;
    painting.view.visible = shown > 0 && sky.from < camera.home.right;
    this.covers = false;
    if (!painting.view.visible) return;
    u.uHome[0] = Math.round(camera.homeX / zoom);
    u.uHome[1] = Math.round((camera.homeY + camera.sink(SINK, 0)) / zoom) - FOOT;
    u.uSpan[0] = Math.round(sky.from);
    u.uSpan[1] = Math.round(sky.to);
    u.uSteep = look.steep;
    u.uDeep.set(look.deep);
    u.uLit.set(look.lit);
    u.uAir.set(look.air);
    u.uBolt[0] = bolt.x;
    u.uBolt[1] = bolt.number % 97;
    u.uBolt[2] = Math.round(bolt.light * STEPS) / STEPS;
    u.uBolt[3] = bolt.seen;
    // Where the rain has passed us it stands before the sun.
    const passes = smoothstep(260, -60, road.to) * smoothstep(-820, -480, road.to);
    u.uBow = showing === 'rain' ? Math.round(sun * shown * passes * STEPS) / STEPS : 0;
    // Its slopes reach the corners at the top left and at the lower right last.
    const { left, right } = camera.home;
    const slopes = Math.min((left - sky.from) * look.steep - u.uHome[1]!, (sky.to - right) * look.steep - FOOT);
    this.covers = u.uShown === 1 && slopes > CLOSED;
    painting.show(u.uHome[1]! + FOOT / 2);
    painting.uses(0, u.uShown);
    painting.uses(1, u.uHome[1]!);
    painting.uses(2, u.uSpan[0]!);
    painting.uses(3, u.uSpan[1]!);
    painting.uses(4, look.steep);
    painting.uses(5, look.deep[0]);
    painting.uses(6, u.uBolt[2]!);
    painting.uses(7, u.uBolt[3]!);
    painting.uses(12, u.uBow);
    dusk.uniforms.uDusk.forEach((part, i) => painting.uses(8 + i, part));
  }
}
