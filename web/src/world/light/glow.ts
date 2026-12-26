import type { TextureSource } from 'pixi.js';
import type { Camera } from '../camera';
import { DITHER } from '../land/paint';
import { lerp } from '../math';
import { Painting } from '../painting';
import { pixelMesh } from '../pixels';

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
uniform vec2 uSun;
uniform float uTime;
uniform float uStrength;
uniform float uReach;
uniform vec3 uColor;
${DITHER}
void main() {
  vec2 at = floor(vPixel);
  vec2 away = at - uSun;
  float far = length(away) / uReach;
  // Broad shafts that fan out from the sun and turn very slowly.
  float angle = atan(away.y, -away.x);
  float beams = 0.5 + 0.5 * sin(angle * 7.0 + uTime * 0.04 + 1.4 * sin(angle * 3.0 - uTime * 0.025));
  beams *= 0.7 + 0.3 * sin(angle * 17.0 - uTime * 0.05);
  float shaft = smoothstep(0.15, 1.0, beams) * smoothstep(0.02, 0.22, far) * (1.0 - smoothstep(0.35, 1.0, far));
  float halo = exp(-far * far * 9.0);
  float light = uStrength * (0.12 * shaft + 0.13 * halo);
  light = floor(light * 40.0 + dither(at)) / 40.0;
  if (light <= 0.0) discard;
  // Mostly adds up, so the colors behind stay clear.
  finalColor = vec4(uColor * light, 0.25 * light);
}`;

/** Height above the walking line up to which the pasture is solid, and the share by which it sinks. */
const MEADOW = 34;
const MEADOW_SINK = 0.82;
/** By day, and when it stands on the horizon. */
const SUN = [1, 0.83, 0.52] as const;
const RED = [1, 0.6, 0.34] as const;
/** Pictures of the shafts per second. */
const TURNS = 6;

/** The light of the low sun in the air between the far planes and the meadow. */
export class Glow {
  readonly painting: Painting;
  readonly #uniforms;
  #time = 0;

  constructor(atlas: TextureSource) {
    const { mesh, uniforms } = pixelMesh('glow', fragment, atlas, {
      uSun: { value: new Float32Array(2), type: 'vec2<f32>' },
      uTime: { value: 0, type: 'f32' },
      uStrength: { value: 1, type: 'f32' },
      uReach: { value: 1, type: 'f32' },
      uColor: { value: new Float32Array(3), type: 'vec3<f32>' },
    });
    this.painting = new Painting(mesh);
    this.#uniforms = uniforms;
  }

  fit({ width, height, zoom }: Camera): void {
    this.painting.fit(width, height, zoom);
    this.#uniforms.uReach = (0.95 * width) / zoom;
  }

  /** `sun`: where it stands on the screen, in art pixels. `red`: how near to the horizon, 0..1. */
  update(sun: Float32Array, strength: number, red: number, ms: number, camera: Camera): void {
    const { painting } = this;
    const u = this.#uniforms;
    this.#time += ms / 1000;
    u.uSun.set(sun);
    // The shafts turn so slowly that a few pictures a second are enough.
    u.uTime = Math.floor(this.#time * TURNS) / TURNS;
    u.uStrength = Math.round(strength * 48) / 48;
    // At night it is not there at all, which makes room for the light of the lamps.
    painting.view.visible = u.uStrength > 0;
    if (!painting.view.visible) return;
    for (let i = 0; i < 3; i++) u.uColor[i] = lerp(SUN[i]!, RED[i]!, red);
    // The meadow in front of it is solid from here on.
    painting.show((camera.homeY - MEADOW * camera.zoom + camera.sink(MEADOW_SINK, 0)) / camera.zoom);
    painting.uses(0, sun[0]!);
    painting.uses(1, sun[1]!);
    painting.uses(2, u.uTime);
    painting.uses(3, u.uStrength);
    painting.uses(4, red);
  }
}
