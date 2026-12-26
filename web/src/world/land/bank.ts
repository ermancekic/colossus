import type { TextureSource } from 'pixi.js';
import { landExtras } from '../../assets/manifest';
import type { Camera } from '../camera';
import type { WeatherView } from '../light/weather';
import { Painting } from '../painting';
import { pixelMesh, writeFrame } from '../pixels';
import type { TextureStore } from '../scene';
import { DUSK, dusk } from './dusk';
import { DITHER } from './paint';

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
${DITHER}
${DUSK}
float scatter(vec2 at) { return fract(sin(dot(at, vec2(12.9898, 78.233))) * 43758.5453); }

/** Columns and rows from one cloud to the next. */
const vec2 APART = vec2(150.0, 72.0);
/** So far within it is a closed blanket without any gaps. */
const float CLOSED = 150.0;

/** How far within the front a place is: it towers up from where it begins, and lifts from the horizon where it ends. */
float within(float column, float height) {
  return min((column - uSpan.x) * uSteep - height, height - (column - uSpan.y) * uSteep);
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
  vec3 color = mix(uDeep, uLit, light * (0.34 + 0.66 * rim));
  color *= 1.0 - 0.22 * smoothstep(120.0, 460.0, height);
  // Below it hangs what falls from it.
  float below = floor(smoothstep(170.0, 10.0, height) * 12.0 + grain) / 12.0;
  color = mix(color, uAir, 0.9 * below * smoothstep(0.0, 60.0, inside));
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

  update({ look, shown, sky }: WeatherView, camera: Camera): void {
    const { painting } = this;
    const { zoom } = camera;
    const u = this.#uniforms;
    u.uShown = Math.ceil(shown * STEPS) / STEPS;
    painting.view.visible = shown > 0 && sky.from < camera.home.right;
    if (!painting.view.visible) return;
    u.uHome[0] = Math.round(camera.homeX / zoom);
    u.uHome[1] = Math.round((camera.homeY + camera.sink(SINK, 0)) / zoom) - FOOT;
    u.uSpan[0] = Math.round(sky.from);
    u.uSpan[1] = Math.round(sky.to);
    u.uSteep = look.steep;
    u.uDeep.set(look.deep);
    u.uLit.set(look.lit);
    u.uAir.set(look.air);
    painting.show(u.uHome[1]! + FOOT / 2);
    painting.uses(0, u.uShown);
    painting.uses(1, u.uHome[1]!);
    painting.uses(2, u.uSpan[0]!);
    painting.uses(3, u.uSpan[1]!);
    painting.uses(4, look.steep);
    painting.uses(5, look.deep[0]);
    painting.uses(6, u.uBolt[2]!);
    painting.uses(7, u.uBolt[3]!);
    dusk.uniforms.uDusk.forEach((part, i) => painting.uses(8 + i, part));
  }
}
