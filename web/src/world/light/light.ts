import type { TextureSource } from 'pixi.js';
import type { Camera } from '../camera';
import { pixelMesh, type PixelMesh } from '../pixels';

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
uniform float uZoom;
uniform vec2 uScreen;
/** How warm the light from the valley is, how cold the air is, both 0..1. */
uniform float uWarm;
uniform float uCold;
/** Front of the frost as a part of the screen width, may lie far outside. */
uniform float uFrost;
const vec3 SUN = vec3(1.0, 0.80, 0.46);
const vec3 ICE = vec3(0.42, 0.58, 0.78);
void main() {
  vec2 at = floor(vPixel / uZoom) * uZoom / uScreen;
  float sun = uWarm * smoothstep(0.25, 1.1, at.x) * (1.0 - 0.55 * at.y);
  float near = exp(-2.2 * max(0.0, at.x - uFrost));
  float ice = uCold * (0.10 + 0.34 * near);
  // Sunlight mostly adds up, which keeps the blue of the sky. Cold air lies over things like haze.
  finalColor = vec4(SUN * sun + ICE * ice, 0.3 * sun + ice);
}`;

/** Colored air over the whole picture: warm from the valley on the right, cold from the frost on the left. */
export class Light {
  readonly view: PixelMesh;
  readonly #uniforms;

  constructor(atlas: TextureSource) {
    const { mesh, uniforms } = pixelMesh('light', fragment, atlas, {
      uZoom: { value: 1, type: 'f32' },
      uScreen: { value: new Float32Array(2), type: 'vec2<f32>' },
      uWarm: { value: 0, type: 'f32' },
      uCold: { value: 0, type: 'f32' },
      uFrost: { value: -9, type: 'f32' },
    });
    this.view = mesh;
    this.#uniforms = uniforms;
  }

  fit({ width, height, zoom }: Camera): void {
    this.#uniforms.uZoom = zoom;
    this.#uniforms.uScreen.set([width, height]);
    // A little larger than the screen, because the picture can jolt.
    this.#uniforms.uSize.set([width, height + 48]);
    this.#uniforms.uOrigin.set([0, 24]);
  }

  /** `frost`: units from the beast's centre to the front of the frost. */
  update(warm: number, cold: number, frost: number, camera: Camera): void {
    this.#uniforms.uWarm = warm;
    this.#uniforms.uCold = cold;
    this.#uniforms.uFrost = ((frost - camera.left) * camera.zoom) / camera.width;
  }
}
