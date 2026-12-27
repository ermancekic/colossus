import type { TextureSource } from 'pixi.js';
import type { Camera } from '../camera';
import { tints } from '../land/dusk';
import { DITHER } from '../land/paint';
import { Painting } from '../painting';
import { pixelMesh } from '../pixels';
import type { Moment } from '../scene';
import type { WeatherView } from './weather';

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
/** Units from the beast's centre and above the walking line at the upper left corner. */
uniform vec2 uCorner;
/** World position of the beast, and how far the banks have drifted. */
uniform vec2 uAlong;
/** Where it begins and ends on the road. */
uniform vec2 uRoad;
/** How high it lies where we are, and how high at the edge of our sight. */
uniform vec2 uHeight;
/** How long the banks are drawn out. */
uniform vec2 uGrain;
uniform vec3 uAir;
/** How thick it is, and how much it hides at most. */
uniform vec2 uDense;
/** Torn open by a roar: middle, radius, and how far. */
uniform vec4 uTorn;
${DITHER}
float scatter(vec2 at) { return fract(sin(dot(at, vec2(12.9898, 78.233))) * 43758.5453); }
float bank(vec2 at) {
  vec2 corner = floor(at);
  vec2 part = fract(at);
  part *= part * (3.0 - 2.0 * part);
  return mix(
    mix(scatter(corner), scatter(corner + vec2(1.0, 0.0)), part.x),
    mix(scatter(corner + vec2(0.0, 1.0)), scatter(corner + vec2(1.0, 1.0)), part.x),
    part.y);
}
void main() {
  vec2 cell = floor(vPixel);
  vec2 at = vec2(uCorner.x + cell.x, uCorner.y - cell.y);
  float grain = dither(cell);
  float inside = smoothstep(0.0, 170.0, at.x - uRoad.x) * smoothstep(0.0, 170.0, uRoad.y - at.x);
  float far = smoothstep(250.0, 600.0, abs(at.x));
  vec2 place = vec2(at.x + uAlong.x + uAlong.y, at.y);
  float billows = 0.65 * bank(place / uGrain) + 0.35 * bank((place + vec2(0.6 * uAlong.y, 0.0)) / (uGrain * vec2(0.36, 0.5)) + 71.0);
  float top = mix(uHeight.x, uHeight.y, far) * (0.7 + 0.6 * billows);
  float thick = (1.0 - smoothstep(0.35 * top, top, at.y)) * (0.45 + 0.75 * billows) + 0.3 * far * step(at.y, top);
  thick *= inside * uDense.x;
  // Whoever roars stands in a clearing, and what was there is piled up around it.
  float away = length((at - uTorn.xy) * vec2(1.0, 1.2)) - uTorn.z;
  thick *= 1.0 - uTorn.w * (1.0 - smoothstep(-70.0, 0.0, away));
  thick += 0.5 * uTorn.w * inside * uDense.x * exp(-away * away / 900.0) * step(at.y, uHeight.y);
  float level = floor(clamp(thick, 0.0, 1.0) * 6.0 + grain) / 6.0;
  if (level <= 0.0) discard;
  float alpha = level * uDense.y;
  finalColor = vec4((uAir + 0.07 * level) * alpha, alpha);
}`;

/** Rows above the walking line at which the painted band begins. */
const TOP = 150;
/** One bank lies between the land and the beast, the other before its feet: how high it is here and far away, and how much it hides. */
const BANKS = {
  behind: { heights: [120, 150], most: 0.85, below: 14, slip: 0 },
  before: { heights: [26, 125], most: 0.62, below: 80, slip: 311 },
} as const;
/** Pictures per second of what drifts in it. */
const TURNS = 30;

/** Fog, or sand, on the ground. It is low where we stand and closes in where our sight ends. */
export class Mist {
  readonly behind: Painting;
  readonly before: Painting;
  readonly #banks;
  #drifted = 0;

  constructor(atlas: TextureSource) {
    this.#banks = Object.values(BANKS).map((bank) => {
      const { mesh, uniforms } = pixelMesh('mist', fragment, atlas, {
        uCorner: { value: new Float32Array([0, TOP]), type: 'vec2<f32>' },
        uAlong: { value: new Float32Array(2), type: 'vec2<f32>' },
        uRoad: { value: new Float32Array(2), type: 'vec2<f32>' },
        uHeight: { value: new Float32Array(bank.heights), type: 'vec2<f32>' },
        uGrain: { value: new Float32Array(2), type: 'vec2<f32>' },
        uAir: { value: new Float32Array(3), type: 'vec3<f32>' },
        uDense: { value: new Float32Array([0, bank.most]), type: 'vec2<f32>' },
        uTorn: { value: new Float32Array(4), type: 'vec4<f32>' },
      });
      const painting = new Painting(mesh);
      painting.view.visible = false;
      return { ...bank, painting, uniforms };
    });
    [this.behind, this.before] = this.#banks.map(({ painting }) => painting) as [Painting, Painting];
  }

  fit({ width, zoom }: Camera): void {
    for (const { painting, below } of this.#banks) painting.fit(width, (TOP + below) * zoom, zoom);
  }

  update(weather: WeatherView, { beastX, dt }: Moment, camera: Camera): void {
    const { look, shown, road, torn } = weather;
    const { mist } = look;
    this.#drifted += (dt / 1000) * (mist?.flows ?? 0);
    const seen = mist && shown > 0 && road.from < camera.right && road.to > camera.left;
    for (const { painting, uniforms: u, slip } of this.#banks) {
      painting.view.visible = Boolean(seen);
      if (!seen) continue;
      painting.view.position.set(0, camera.groundY - TOP * camera.zoom);
      painting.view.tint = tints.smoke;
      u.uCorner[0] = Math.round(camera.left);
      u.uAlong[0] = Math.round(beastX) + slip;
      u.uAlong[1] = Math.floor((this.#drifted * TURNS) / Math.max(TURNS, mist.flows)) * Math.max(1, mist.flows / TURNS);
      u.uRoad[0] = Math.round(road.from);
      u.uRoad[1] = Math.round(road.to);
      u.uGrain.set(mist.grain);
      u.uAir.set(look.air);
      u.uDense[0] = shown * mist.dense;
      u.uTorn.set([torn.x, torn.y, Math.round(torn.radius), Math.round(torn.open * 24) / 24]);
      painting.uses(0, u.uCorner[0]!);
      painting.uses(1, u.uAlong[0]!);
      painting.uses(2, u.uAlong[1]!);
      painting.uses(3, u.uRoad[0]!);
      painting.uses(4, u.uRoad[1]!);
      painting.uses(5, u.uDense[0]!);
      painting.uses(6, u.uTorn[3]! > 0 ? u.uTorn[2]! : 0);
      painting.uses(7, u.uTorn[3]!);
    }
  }
}
