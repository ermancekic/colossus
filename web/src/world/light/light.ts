import type { TextureSource } from 'pixi.js';
import type { Camera } from '../camera';
import { lerp } from '../math';
import { Painting } from '../painting';
import { pixelMesh } from '../pixels';
import type { Hours } from './hours';
import type { WeatherView } from './weather';

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
uniform vec2 uScreen;
/** How warm the light from the valley is, how cold the air is, both 0..1. */
uniform float uWarm;
uniform float uCold;
/** Front of the frost as a part of the screen width, may lie far outside. */
uniform float uFrost;
/** The shadow of the weather: its color, how much of it, and where it begins and ends, as parts of the screen width. */
uniform vec4 uShade;
uniform vec2 uUnder;
uniform vec3 uSun;
const vec3 ICE = vec3(0.42, 0.58, 0.78);
void main() {
  vec2 at = floor(vPixel) / uScreen;
  float sun = uWarm * smoothstep(0.25, 1.1, at.x) * (1.0 - 0.55 * at.y);
  float near = exp(-2.2 * max(0.0, at.x - uFrost));
  float ice = uCold * (0.10 + 0.34 * near);
  // Sunlight mostly adds up, which keeps the blue of the sky. Cold air lies over things like haze.
  float shade = uShade.a * smoothstep(0.0, 0.35, at.x - uUnder.x) * smoothstep(0.0, 0.35, uUnder.y - at.x);
  finalColor = vec4(uSun * sun + ICE * ice + uShade.rgb * shade, 0.3 * sun + ice + shade);
}`;

/** By day, and when the sun stands on the horizon. */
const SUN = [1, 0.8, 0.46] as const;
const RED = [1, 0.4, 0.16] as const;
/** Less light than this cannot be seen. */
const LEAST = 0.004;

/** The edges of the weather move over the picture in this many steps. */
const STEPS = 64;

/** Colored air over the whole picture: warm from the valley on the right, cold from the frost on the left, and dull below the clouds of a front. */
export class Light {
  readonly painting: Painting;
  readonly #uniforms;

  constructor(atlas: TextureSource) {
    const { mesh, uniforms } = pixelMesh('light', fragment, atlas, {
      uScreen: { value: new Float32Array(2), type: 'vec2<f32>' },
      uWarm: { value: 0, type: 'f32' },
      uCold: { value: 0, type: 'f32' },
      uFrost: { value: -9, type: 'f32' },
      uShade: { value: new Float32Array(4), type: 'vec4<f32>' },
      uUnder: { value: new Float32Array(2), type: 'vec2<f32>' },
      uSun: { value: new Float32Array(3), type: 'vec3<f32>' },
    });
    this.painting = new Painting(mesh);
    this.#uniforms = uniforms;
  }

  fit({ width, height, zoom }: Camera): void {
    this.painting.fit(width, height, zoom);
    this.#uniforms.uScreen.set([width / zoom, height / zoom]);
  }

  /** `frost`: units from the beast's centre to the front of the frost. */
  update(
    warm: number,
    { red, night }: Hours,
    cold: number,
    frost: number,
    { look, shown, sky }: WeatherView,
    camera: Camera,
  ): void {
    const { painting } = this;
    const u = this.#uniforms;
    const across = (x: number) => Math.round(((x - camera.left) * camera.zoom * STEPS) / camera.width) / STEPS;
    u.uShade.set(look.shade);
    // The night takes enough by itself, and then all of this need not be drawn.
    u.uShade[3] = Math.round(look.shade[3] * shown * (1 - night) * STEPS) / STEPS;
    u.uUnder[0] = Math.max(-1, across(sky.from));
    u.uUnder[1] = Math.min(2, across(sky.to));
    painting.view.visible = warm + cold + u.uShade[3] > LEAST;
    u.uWarm = warm;
    u.uCold = cold;
    u.uFrost = ((frost - camera.left) * camera.zoom) / camera.width;
    for (let i = 0; i < 3; i++) u.uSun[i] = lerp(SUN[i]!, RED[i]!, red);
    painting.uses(0, warm);
    painting.uses(3, red);
    painting.uses(1, cold);
    if (cold > 0) painting.uses(2, u.uFrost);
    painting.uses(4, u.uShade[3]);
    painting.uses(5, look.shade[0]);
    painting.uses(6, u.uUnder[0]);
    painting.uses(7, u.uUnder[1]);
  }
}
