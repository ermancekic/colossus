import type { Texture } from 'pixi.js';
import { buildings } from '../../assets/manifest';
import { clipOf, frameAt, type Clip } from '../life/clips';
import type { Town } from '../life/town';
import { pixelMesh, writeFrame, type PixelMesh } from '../pixels';
import type { Moment, Scene } from '../scene';

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
uniform sampler2D uAtlas;
uniform vec4 uFrame;
uniform float uShown;
void main() {
  vec2 cell = floor(vPixel) + vec2(floor(uFrame.z / 2.0), uFrame.w);
  if (any(lessThan(cell, vec2(0.0))) || any(greaterThanEqual(cell, uFrame.zw))) discard;
  vec4 color = texelFetch(uAtlas, ivec2(uFrame.xy + cell), 0);
  // Only flames are this bright and this warm; wood, stone and cloth keep their colors.
  float warm = color.r - color.b;
  if (color.a < 1.0 || color.r < 0.86 || warm < 0.28 || abs(cell.x - uFrame.z / 2.0) > 15.0) discard;
  vec3 fire = color.g > 0.66 ? vec3(1.0, 0.62, 0.50) : color.g > 0.52 ? vec3(0.91, 0.30, 0.28) : vec3(0.60, 0.11, 0.19);
  finalColor = vec4(mix(color.rgb, fire, uShown), 1.0);
}`;

/** The fire of the hearth burns red under the Red Colossus: the same flames in other colors, over the old ones. */
export class RedFire {
  readonly #town: Town;
  readonly #burn: Clip;
  readonly #view: PixelMesh;
  readonly #uniforms;

  constructor(scene: Scene, town: Town) {
    this.#town = town;
    this.#burn = clipOf(scene.textures, buildings.hearth, 'burn');
    const first: Texture = this.#burn.frames[0]!;
    const { mesh, uniforms } = pixelMesh('red fire', fragment, first.source, {
      uFrame: { value: new Float32Array(4), type: 'vec4<f32>' },
      uShown: { value: 0, type: 'f32' },
    });
    const { width, height } = first.frame;
    uniforms.uSize.set([width, height]);
    uniforms.uOrigin.set([width / 2, height]);
    this.#view = mesh;
    this.#uniforms = uniforms;
    scene.layers.town.addChild(mesh);
  }

  update(reign: number, { clock }: Moment): void {
    this.#view.visible = false;
    if (reign === 0) return;
    for (const { kind, finished, root, shape } of this.#town.all()) {
      if (kind !== 'hearth' || !finished) continue;
      this.#view.visible = true;
      this.#view.position.copyFrom(root.position);
      this.#view.skew.copyFrom(shape.skew);
      writeFrame(this.#uniforms.uFrame, frameAt(this.#burn, clock));
      this.#uniforms.uShown = reign;
    }
  }

  destroy(): void {
    this.#view.destroy();
  }
}
