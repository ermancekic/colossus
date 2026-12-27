import type { TextureSource } from 'pixi.js';
import type { Camera } from '../camera';
import { DITHER } from '../land/paint';
import { lerp } from '../math';
import { Painting } from '../painting';
import { pixelMesh } from '../pixels';
import type { Tide } from './tide';

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
uniform vec2 uScreen;
/** What is left of the light in the middle of the picture, and at its edges. */
uniform vec3 uMiddle;
uniform vec3 uEdge;
/** A spot that stays bright while everything around it falls silent: place, radius, how dark it is outside. */
uniform vec4 uHush;
/** A great fire: whatever is far from it lies in its smoke. Place, reach of its light, how dark it is beyond. */
uniform vec4 uBlaze;
/** How strongly it burns: close to it no darkness holds. */
uniform float uHeat;
/** The road stays lighter than the land around it: its height, and how much of the dark at the edges is lifted there. */
uniform vec2 uRoad;
${DITHER}
void main() {
  vec2 cell = floor(vPixel);
  float grain = dither(cell);
  vec2 at = cell / uScreen * 2.0 - 1.0;
  float rim = clamp(dot(at * vec2(0.72, 0.8), at * vec2(0.72, 0.8)), 0.0, 1.0);
  rim *= 1.0 - uRoad.y * (1.0 - smoothstep(12.0, 58.0, abs(cell.y - uRoad.x)));
  rim = floor(rim * 10.0 + grain) / 10.0;
  vec3 light = mix(uMiddle, uEdge, rim);
  float away = length((cell - uHush.xy) * vec2(1.0, 1.25)) / uHush.z;
  float dark = floor(smoothstep(0.55, 2.4, away) * 8.0 + grain) / 8.0;
  light *= 1.0 - uHush.w * dark;
  float far = length(cell - uBlaze.xy) / uBlaze.z;
  float smoky = floor(smoothstep(0.3, 1.0, far) * 24.0 + grain) / 24.0;
  light *= 1.0 - uBlaze.w * smoky * vec3(0.75, 1.0, 0.95);
  float bright = floor(uHeat * (1.0 - smoothstep(0.1, 0.42, far)) * 16.0 + grain) / 16.0;
  light = mix(light, vec3(1.0, 0.95, 0.9), 0.8 * bright);
  finalColor = vec4(light, 1.0);
}`;

type Light = readonly [number, number, number];
const DAY: Light = [1, 1, 1];
/** Stage 2: rust. Stage 3: a blood red dusk that still lets the town be read. */
const RUST: { middle: Light; edge: Light } = { middle: [1, 0.87, 0.82], edge: [0.86, 0.62, 0.58] };
const REIGN: { middle: Light; edge: Light } = { middle: [0.94, 0.7, 0.67], edge: [0.62, 0.34, 0.37] };
/** Middle of the lighter strip above the walking line, and what it lifts under the red moon: whoever comes there must be seen. */
const ROAD = { height: 8, lifts: 0.7 } as const;
/** The frost is close: less light, and all of it blue, darkest at the edges. */
const WINTER: { middle: Light; edge: Light } = { middle: [0.8, 0.88, 0.98], edge: [0.46, 0.58, 0.78] };
/** Night in the middle of the day, blue and still, as long as we dream. */
const DREAM: { middle: Light; edge: Light } = { middle: [0.66, 0.68, 0.95], edge: [0.26, 0.28, 0.56] };
/** Nobody breathes: the world shrinks to the one who stands there and listens. */
const BREATH: { middle: Light; edge: Light } = { middle: [0.93, 0.92, 0.97], edge: [0.36, 0.34, 0.46] };
/**
 * How much of each other darkness is left in the middle of a night. Together they
 * must not take more than half of the light, or nobody finds the town. The frost
 * is a pale wall then, and whoever holds his breath has to see the sleepers.
 */
const AT_NIGHT = { dream: 0, winter: 0.4, breath: 0, hush: 0.5, blaze: 0.35 } as const;
/** At every beat of the heart a red light runs over the picture. */
const BEAT: Light = [1, 0.72, 0.7];

/** Middle of the light of a great fire above the road, how far it reaches, and what the smoke takes beyond it. */
const BLAZE = { height: 50, reach: 520, dark: 0.42 } as const;

/** Takes light away from the whole picture: more and more the redder the beast, and for a moment when a life is given. */
export class Gloom {
  readonly painting: Painting;
  /** Where it stays bright while everything holds its breath, from the beast's centre and the walking line. */
  spotX = 0;
  spotY = 0;
  /** How dark it is around that spot, 0..1. */
  hush = 0;
  /**
   * Where a great fire burns on the road, units from the beast's centre, how
   * strongly, and how much smoke lies over the rest, both 0..1.
   */
  blazeX = 0;
  heat = 0;
  blaze = 0;
  /** A heartbeat, 0..1. */
  beat = 0;
  /** How deep in the dream everybody is, 0..1. */
  dream = 0;
  /** How still it is while everybody holds their breath, 0..1. */
  breath = 0;
  readonly #uniforms;

  constructor(atlas: TextureSource) {
    const { mesh, uniforms } = pixelMesh('gloom', fragment, atlas, {
      uScreen: { value: new Float32Array(2), type: 'vec2<f32>' },
      uMiddle: { value: new Float32Array(3), type: 'vec3<f32>' },
      uEdge: { value: new Float32Array(3), type: 'vec3<f32>' },
      uHush: { value: new Float32Array(4), type: 'vec4<f32>' },
      uBlaze: { value: new Float32Array([0, 0, 1, 0]), type: 'vec4<f32>' },
      uHeat: { value: 0, type: 'f32' },
      uRoad: { value: new Float32Array(2), type: 'vec2<f32>' },
    });
    this.painting = new Painting(mesh);
    this.painting.view.blendMode = 'multiply';
    this.painting.view.visible = false;
    this.#uniforms = uniforms;
  }

  reset(): void {
    this.hush = this.beat = this.dream = this.blaze = this.heat = 0;
  }

  fit({ width, height, zoom }: Camera): void {
    this.painting.fit(width, height, zoom);
    this.#uniforms.uScreen.set([width / zoom, height / zoom]);
  }

  update({ crimson, reign }: Tide, night: number, chill: number, camera: Camera): void {
    const { painting } = this;
    const left = (part: keyof typeof AT_NIGHT) => lerp(1, AT_NIGHT[part], night);
    const dream = this.dream * left('dream');
    const winter = chill * left('winter');
    const breath = this.breath * left('breath');
    const hush = this.hush * left('hush');
    const blaze = this.blaze * left('blaze');
    painting.view.visible = crimson + reign + winter + hush + this.beat + dream + breath + blaze > 0.004;
    if (!painting.view.visible) return;
    const { zoom, centerX, groundY, homeY } = camera;
    const u = this.#uniforms;
    for (let i = 0; i < 3; i++) {
      const pulse = 1 - (1 - BEAT[i]!) * this.beat;
      const through = (light: Light, part: number) => 1 - (1 - light[i]!) * part;
      const layers = [
        [DREAM, dream],
        [WINTER, winter],
        [BREATH, breath],
      ] as const;
      const middle = layers.reduce((left, [{ middle }, part]) => left * through(middle, part), 1);
      const edge = layers.reduce((left, [{ edge }, part]) => left * through(edge, part), 1);
      u.uMiddle[i] = shade(i, RUST.middle, REIGN.middle, crimson, reign) * pulse * middle;
      u.uEdge[i] = shade(i, RUST.edge, REIGN.edge, crimson, reign) * pulse * pulse * edge;
    }
    u.uHush[0] = centerX / zoom + this.spotX;
    u.uHush[1] = groundY / zoom + this.spotY;
    u.uHush[2] = 64;
    // When it reigns there is less light left to take.
    u.uHush[3] = (0.72 - 0.24 * reign) * hush;
    u.uBlaze[0] = Math.round(centerX / zoom + this.blazeX);
    u.uBlaze[1] = groundY / zoom - BLAZE.height;
    u.uBlaze[2] = BLAZE.reach;
    u.uHeat = this.heat;
    u.uBlaze[3] = BLAZE.dark * (1 - 0.6 * reign) * blaze;
    // Without the shaking of the ground, or all of it would have to be painted anew at every step.
    u.uRoad[0] = Math.round(homeY / zoom + camera.y) - ROAD.height;
    u.uRoad[1] = ROAD.lifts * reign;
    painting.uses(13, u.uRoad[1] > 0 ? u.uRoad[0] : 0);
    painting.uses(14, u.uRoad[1]);
    for (let i = 0; i < 3; i++) {
      painting.uses(i, u.uMiddle[i]!);
      painting.uses(3 + i, u.uEdge[i]!);
    }
    // The bright spot moves with every step, but mostly there is none.
    for (let i = 0; i < 4; i++) painting.uses(6 + i, this.hush > 0 ? u.uHush[i]! : 0);
    painting.uses(10, this.blaze > 0 ? u.uBlaze[0]! : 0);
    painting.uses(11, u.uBlaze[3]!);
    painting.uses(12, this.heat);
  }
}

function shade(i: number, rust: Light, red: Light, crimson: number, reign: number): number {
  const dusk = DAY[i]! + (rust[i]! - DAY[i]!) * crimson;
  return dusk + (red[i]! - dusk) * reign;
}
