import type { Texture } from 'pixi.js';
import { pixelMesh, writeFrame, type PixelMesh } from '../pixels';

/**
 * Turns a picture by shearing it three times (Paeth). Each shear only moves
 * whole rows or columns, so every pixel survives and outlines stay closed.
 */
const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
uniform sampler2D uAtlas;
uniform vec4 uColor;
uniform float uZoom;
uniform vec4 uFrame;
uniform vec2 uAnchor;
uniform vec3 uShears;
float whole(float value) { return floor(value + 0.5); }
void main() {
  vec2 at = floor(vPixel / uZoom) + 0.5;
  at.x += whole(uShears.x * at.y);
  at.y += whole(uShears.y * at.x);
  at.x += whole(uShears.z * at.y);
  vec2 cell = floor(at + uAnchor);
  if (any(lessThan(cell, vec2(0.0))) || any(greaterThanEqual(cell, uFrame.zw))) discard;
  finalColor = texelFetch(uAtlas, ivec2(uFrame.xy + cell), 0) * uColor;
}`;

/** One stiff part of the beast that turns around its joint. */
export class Part {
  readonly view: PixelMesh;
  readonly #uniforms;
  readonly #radius: number;

  constructor(texture: Texture, joint: readonly [number, number]) {
    const { width, height } = texture.frame;
    const [x, y] = joint;
    this.#radius = Math.ceil(Math.hypot(Math.max(x, width - x), Math.max(y, height - y))) + 2;
    const { mesh, uniforms } = pixelMesh('part', fragment, texture.source, {
      uZoom: { value: 1, type: 'f32' },
      uFrame: { value: new Float32Array(4), type: 'vec4<f32>' },
      uAnchor: { value: new Float32Array([x, y]), type: 'vec2<f32>' },
      uShears: { value: new Float32Array(3), type: 'vec3<f32>' },
    });
    this.view = mesh;
    this.#uniforms = uniforms;
    this.show(texture);
    this.zoom(1);
  }

  show(texture: Texture): void {
    writeFrame(this.#uniforms.uFrame, texture);
  }

  /** Target pixels per art pixel. */
  zoom(zoom: number): void {
    const { uSize, uOrigin } = this.#uniforms;
    this.#uniforms.uZoom = zoom;
    uSize.fill(2 * this.#radius * zoom);
    uOrigin.fill(this.#radius * zoom);
  }

  /**
   * Clockwise in radians. With `skew` 1 the rows only slide sideways, which
   * keeps a sole flat on the ground; 0 is a true turn.
   */
  turn(angle: number, skew = 0): void {
    const { uShears } = this.#uniforms;
    const half = Math.tan(angle / 2);
    uShears[0] = half + skew * (Math.tan(angle) - half);
    uShears[1] = -Math.sin(angle) * (1 - skew);
    uShears[2] = half * (1 - skew);
  }
}
