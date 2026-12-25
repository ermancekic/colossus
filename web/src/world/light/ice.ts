import type { TextureSource } from 'pixi.js';
import type { Camera } from '../camera';
import { DITHER } from '../land/paint';
import { pixelMesh } from '../pixels';

/** Units the ice reaches into the picture at most, and the height of one crystal at the edge. */
const REACH = 124;
const CRYSTAL = 15;

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
/** How far the ice has come, 0..1, and the height of the picture. */
uniform float uGrown;
uniform float uHeight;
${DITHER}
float scatter(float n, float salt) { return fract(sin(n * 127.1 + salt * 311.7) * 43758.5453); }

/** Light on the upper side of a shard, shade below it, 0 beside it. */
vec2 shard(vec2 at, float n, float size, float salt) {
  float middle = (n + 0.5) * size + (scatter(n, salt) - 0.5) * size * 0.8;
  // Longer in the corners, as on a window pane.
  float corner = abs(2.0 * middle / uHeight - 1.0);
  float grown = scatter(n, salt + 1.0);
  float reach = uGrown * (10.0 + 62.0 * grown * grown + 42.0 * corner * corner * corner);
  float slant = (scatter(n, salt + 2.0) - 0.5) * 1.1;
  float wide = (2.5 + 5.0 * scatter(n, salt + 3.0)) * (1.0 - at.x / max(reach, 1.0));
  float aside = at.y - middle - slant * at.x;
  if (at.x >= reach || abs(aside) > wide) return vec2(0.0);
  return aside < -0.25 * wide ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
}

void main() {
  vec2 at = floor(vPixel);
  vec2 seen = vec2(0.0);
  for (int layer = 0; layer < 2; layer++) {
    float size = ${CRYSTAL.toFixed(1)} * (1.0 + 0.7 * float(layer));
    float row = floor(at.y / size);
    for (int i = -3; i <= 3; i++) {
      vec2 found = shard(at, row + float(i), size, 7.0 * float(layer));
      if (found.x + found.y > 0.0) seen = found;
    }
  }
  float grain = dither(at);
  // Breath on the pane between the crystals.
  float mist = uGrown * (1.0 - at.x / (30.0 + 62.0 * uGrown));
  float veil = floor(clamp(mist, 0.0, 1.0) * 5.0 + grain) / 5.0;
  vec4 color = vec4(vec3(0.80, 0.88, 0.95), 1.0) * veil * 0.42;
  if (seen.x > 0.0) color = vec4(0.94, 0.98, 1.0, 1.0) * 0.86;
  if (seen.y > 0.0) color = vec4(0.62, 0.76, 0.88, 1.0) * 0.8;
  if (color.a <= 0.0) discard;
  finalColor = color;
}`;

/** Less ice than this cannot be seen. */
const LEAST = 0.02;

/** Ice that creeps in from the left edge of the picture, where the frost comes from. */
export class Ice {
  readonly view;
  readonly #uniforms;

  constructor(atlas: TextureSource) {
    const { mesh, uniforms } = pixelMesh('ice', fragment, atlas, {
      uGrown: { value: 0, type: 'f32' },
      uHeight: { value: 1, type: 'f32' },
    });
    this.view = mesh;
    this.view.visible = false;
    this.#uniforms = uniforms;
  }

  fit({ height, zoom }: Camera): void {
    const u = this.#uniforms;
    u.uHeight = Math.ceil(height / zoom);
    u.uSize[0] = REACH;
    u.uSize[1] = u.uHeight;
    this.view.scale.set(zoom);
  }

  /** `chill` 0..1. The crystals come last, when it is really near. */
  update(chill: number): void {
    const grown = chill * chill;
    this.view.visible = grown > LEAST;
    this.#uniforms.uGrown = grown;
  }
}
