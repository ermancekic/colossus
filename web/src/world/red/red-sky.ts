import type { Texture } from 'pixi.js';
import type { Camera } from '../camera';
import { DITHER } from '../land/paint';
import { Painting } from '../painting';
import { pixelMesh, writeFrame } from '../pixels';

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
uniform sampler2D uAtlas;
uniform vec4 uDome;
/** Row of the picture at the top edge of the screen. */
uniform float uTop;
uniform float uShown;
uniform float uTime;
${DITHER}
void main() {
  vec2 at = floor(vPixel);
  float row = clamp(at.y + uTop, 0.0, uDome.w - 1.0);
  float grain = dither(at);
  // It burns up from the horizon in slow tongues and closes at the top at last.
  float low = row / uDome.w;
  float tongue = 0.10 * sin(at.x * 0.013 + uTime * 0.21) + 0.06 * sin(at.x * 0.031 - uTime * 0.13);
  float shown = smoothstep(0.0, 0.55, uShown * 1.65 - (1.0 - low) * 1.1 + tongue * (1.0 - uShown));
  shown = clamp(floor(shown * 12.0 + grain) / 12.0, 0.0, 1.0);
  if (shown <= 0.0) discard;
  vec2 cell = vec2(mod(at.x, uDome.z), row);
  finalColor = vec4(texelFetch(uAtlas, ivec2(uDome.xy + cell), 0).rgb * shown, shown);
}`;

/** The dome of the sky ends this far above the walking line and hardly moves when the camera rises, see land/sky.ts. */
const FOOT = 17;
const SINK = 0.24;
const HIDDEN = 40;

/** The sky of the Red Colossus. It grows from the horizon over the sky of the day. */
export class RedSky {
  readonly painting: Painting;
  readonly #uniforms;

  constructor(dome: Texture) {
    const { mesh, uniforms } = pixelMesh('red sky', fragment, dome.source, {
      uDome: { value: new Float32Array(4), type: 'vec4<f32>' },
      uTop: { value: 0, type: 'f32' },
      uShown: { value: 0, type: 'f32' },
      uTime: { value: 0, type: 'f32' },
    });
    writeFrame(uniforms.uDome, dome);
    this.painting = new Painting(mesh);
    this.#uniforms = uniforms;
  }

  fit({ width, height, zoom }: Camera): void {
    this.painting.fit(width, height, zoom);
  }

  update(shown: number, ms: number, camera: Camera): void {
    const { painting } = this;
    painting.view.visible = shown > 0;
    if (!painting.view.visible) return;
    const { zoom, homeY } = camera;
    const sunk = camera.sink(SINK, 0);
    const u = this.#uniforms;
    u.uShown = shown;
    u.uTime += ms / 1000;
    u.uTop = Math.round(u.uDome[3]! - FOOT - (homeY + sunk) / zoom);
    painting.show((homeY + sunk + HIDDEN * zoom) / zoom);
    painting.uses(0, u.uTop);
    painting.uses(1, shown);
    // The tongues only move while it still grows.
    if (shown < 1) painting.uses(2, u.uTime);
  }
}
