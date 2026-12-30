import type { Texture } from 'pixi.js';
import { BLOTCHES, pixelMesh, writeFrame, type PixelMesh } from '../pixels';
import { ICE } from './ice';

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
uniform float uAngle;
uniform float uSkew;
uniform float uBend;
/** Width it is seen in: 1 from the side, 0 edge on, -1 from its other side. */
uniform float uWide;
/** Another picture that takes the place of the first, and how much of it already has. */
uniform vec4 uOther;
uniform float uTurned;
/** Rows above the road up to which it is ice, how solid that is, and how high its joint stands. */
uniform vec3 uIce;
${BLOTCHES}
${ICE}

float whole(float value) { return floor(value + 0.5); }

/** From where a pixel came before the picture was turned. */
vec2 unturned(vec2 at, float angle) {
  float slant = tan(angle * 0.5);
  float slide = mix(slant, tan(angle), uSkew);
  at.x += whole(slide * at.y);
  at.y -= whole(sin(angle) * (1.0 - uSkew) * at.x);
  at.x += whole(slant * (1.0 - uSkew) * at.y);
  return at;
}

void main() {
  vec2 start = floor(vPixel / uZoom) + 0.5;
  if (uWide < 1.0) start.x = floor(start.x / uWide) + 0.5;
  vec2 at = unturned(start, uAngle);
  if (uBend > 0.0) at = unturned(start, uAngle * mix(1.0 - uBend, 1.0, smoothstep(-24.0, 40.0, at.x)));
  vec2 cell = floor(at + uAnchor);
  if (any(lessThan(cell, vec2(0.0))) || any(greaterThanEqual(cell, uFrame.zw))) discard;
  bool turned = uTurned > 0.0 && blotch(cell) < uTurned;
  vec4 own = texelFetch(uAtlas, ivec2((turned ? uOther.xy : uFrame.xy) + cell), 0);
  if (uIce.x > 0.0 && own.a > 0.0) {
    float deep = deepAt(uIce.z - start.y - uIce.x, floor(start.x));
    if (deep >= 0.0) own.rgb = mix(own.rgb, (deep < 2.0 ? RIME : iced(own.rgb / own.a, cell)) * own.a, hides(deep, uIce.y));
  }
  finalColor = own * uColor;
}`;

/** One stiff part of the beast that turns around its joint. */
export class Part {
  readonly view: PixelMesh;
  readonly #uniforms;
  readonly #radius: number;

  /** `bend`: how much less the end behind the joint turns than the end before it, like a neck. */
  constructor(texture: Texture, joint: readonly [number, number], bend = 0) {
    const { width, height } = texture.frame;
    const [x, y] = joint;
    this.#radius = Math.ceil(Math.hypot(Math.max(x, width - x), Math.max(y, height - y))) + 2;
    const { mesh, uniforms } = pixelMesh('part', fragment, texture.source, {
      uZoom: { value: 1, type: 'f32' },
      uFrame: { value: new Float32Array(4), type: 'vec4<f32>' },
      uAnchor: { value: new Float32Array([x, y]), type: 'vec2<f32>' },
      uAngle: { value: 0, type: 'f32' },
      uSkew: { value: 0, type: 'f32' },
      uBend: { value: bend, type: 'f32' },
      uWide: { value: 1, type: 'f32' },
      uOther: { value: new Float32Array(4), type: 'vec4<f32>' },
      uTurned: { value: 0, type: 'f32' },
      uIce: { value: new Float32Array(3), type: 'vec3<f32>' },
    });
    this.view = mesh;
    this.#uniforms = uniforms;
    this.show(texture);
    this.zoom(1);
  }

  show(texture: Texture): void {
    writeFrame(this.#uniforms.uFrame, texture);
  }

  /** Another picture of the same size shows through in blotches, more and more of it. */
  become(texture: Texture, part: number): void {
    writeFrame(this.#uniforms.uOther, texture);
    this.#uniforms.uTurned = part;
  }

  /** Turns it around its upright axis: 1 faces ahead, -1 faces back, in between it is narrow. */
  face(wide: number): void {
    // Edge on there would be nothing left of it.
    this.#uniforms.uWide = Math.abs(wide) < 0.12 ? 0.12 : wide;
  }

  /** Ice up to so many rows above the road, `high`: where its joint is above that. */
  freeze(rows: number, solid: number, high: number): void {
    this.#uniforms.uIce.set([rows, solid, high]);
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
    this.#uniforms.uAngle = angle;
    this.#uniforms.uSkew = skew;
  }
}
