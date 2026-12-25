import type { Texture } from 'pixi.js';
import { BLOTCHES, pixelMesh, writeFrame, type PixelMesh } from '../pixels';

/** Width of the upright strips the trunk is cut into, in pixels. */
export const STRIP = 4;
/** Strips across the trunk, rounded up to whole groups of four for the shader. */
export const STRIPS = 96;

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
uniform sampler2D uAtlas;
uniform vec4 uFrame;
/** Left edge on the trunk. */
uniform float uLeft;
/** Per strip: pixels down, and pixels to the right at the lower hem. */
uniform vec4 uShift[${STRIPS / 4}];
uniform vec4 uHang[${STRIPS / 4}];
uniform float uLoose;
/** 1 shows everything, less only the blotches it spreads from. */
uniform float uShown;
uniform vec4 uColor;
${BLOTCHES}
void main() {
  vec2 cell = floor(vPixel);
  int strip = clamp(int(cell.x + uLeft) / ${STRIP}, 0, ${STRIPS - 1});
  cell.y -= uShift[strip / 4][strip % 4];
  float depth = clamp(cell.y / uFrame.w, 0.0, 1.0);
  cell.x -= floor(uHang[strip / 4][strip % 4] * uLoose * depth * depth + 0.5);
  if (any(lessThan(cell, vec2(0.0))) || any(greaterThanEqual(cell, uFrame.zw))) discard;
  if (blotch(cell) >= uShown) discard;
  finalColor = texelFetch(uAtlas, ivec2(uFrame.xy + cell), 0) * uColor;
}`;

/** Room around the picture for strips that move out of it. */
const MARGIN = 64;

/** Something that lies or hangs on the trunk and bends with it. */
export class Fur {
  readonly view: PixelMesh;
  readonly #uniforms;

  /**
   * `corner`: top left on the trunk's canvas. `loose`: how much of the swing
   * the lower hem takes part in. `shift` and `hang` are read with every picture.
   */
  constructor(
    texture: Texture,
    corner: readonly [number, number],
    loose: number,
    shift: Float32Array,
    hang: Float32Array,
  ) {
    const { width, height } = texture.frame;
    const { mesh, uniforms } = pixelMesh('fur', fragment, texture.source, {
      uFrame: { value: new Float32Array(4), type: 'vec4<f32>' },
      uLeft: { value: corner[0], type: 'f32' },
      uShift: { value: shift, type: 'vec4<f32>', size: STRIPS / 4 },
      uHang: { value: hang, type: 'vec4<f32>', size: STRIPS / 4 },
      uLoose: { value: loose, type: 'f32' },
      uShown: { value: 1, type: 'f32' },
    });
    writeFrame(uniforms.uFrame, texture);
    uniforms.uSize.set([width + 2 * MARGIN, height + 2 * MARGIN]);
    uniforms.uOrigin.set([MARGIN, MARGIN]);
    this.view = mesh;
    this.#uniforms = uniforms;
  }

  /** How much of it is there, 0..1. It spreads in blotches. */
  set shown(part: number) {
    this.view.visible = part > 0;
    this.#uniforms.uShown = part;
  }
}
