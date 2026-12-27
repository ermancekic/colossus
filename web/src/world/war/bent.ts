import type { Texture } from 'pixi.js';
import { pixelMesh, writeFrame, type PixelMesh } from '../pixels';

/** So many pieces can be missing at most. */
const PIECES = 5;

/**
 * A tall picture that bends: its foot stays, every row above it slides
 * sideways by whole pixels, the higher the further. So a drawn beast breathes,
 * sways and lashes between its drawn poses.
 */
const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
uniform sampler2D uAtlas;
uniform vec4 uColor;
uniform vec4 uFrame;
uniform vec2 uAnchor;
/** Pixels the top leans to the right, pixels its middle swings out, pixels it stretches upwards. */
uniform vec3 uPose;
uniform vec3 uTint;
/** Pixels its foot has sunk into the ground. */
uniform float uSunk;
/** Pieces of the picture that are gone: left, top, right, bottom. */
uniform vec4 uGone[${PIECES}];
void main() {
  vec2 at = floor(vPixel);
  if (uSunk > 0.0) {
    if (at.y >= 0.0) discard;
    at.y -= uSunk;
  }
  float high = clamp(-at.y / uFrame.w, 0.0, 1.0);
  at.y += floor(uPose.z * high + 0.5);
  at.x -= floor(uPose.x * high * high + uPose.y * sin(3.14159 * high) + 0.5);
  vec2 cell = at + uAnchor;
  if (any(lessThan(cell, vec2(0.0))) || any(greaterThanEqual(cell, uFrame.zw))) discard;
  for (int i = 0; i < ${PIECES}; i++) {
    if (all(greaterThanEqual(cell, uGone[i].xy)) && all(lessThan(cell, uGone[i].zw))) discard;
  }
  finalColor = texelFetch(uAtlas, ivec2(uFrame.xy + cell), 0) * vec4(uTint, 1.0) * uColor;
}`;

/** A part of a picture in its own pixels, the last two not included. */
export type Piece = readonly [left: number, top: number, right: number, bottom: number];

/** Pixels a picture may lean or stretch beyond its frame. */
const ROOM = 60;

export class Bent {
  readonly view: PixelMesh;
  readonly #uniforms;

  constructor(texture: Texture) {
    const { mesh, uniforms } = pixelMesh('bent', fragment, texture.source, {
      uFrame: { value: new Float32Array(4), type: 'vec4<f32>' },
      uAnchor: { value: new Float32Array(2), type: 'vec2<f32>' },
      uPose: { value: new Float32Array(3), type: 'vec3<f32>' },
      uTint: { value: new Float32Array([1, 1, 1]), type: 'vec3<f32>' },
      uSunk: { value: 0, type: 'f32' },
      uGone: { value: new Float32Array(4 * PIECES), type: 'vec4<f32>', size: PIECES },
    });
    this.view = mesh;
    this.#uniforms = uniforms;
    this.show(texture);
  }

  show(texture: Texture): void {
    const u = this.#uniforms;
    const { width, height } = texture.frame;
    const anchor = texture.defaultAnchor!;
    writeFrame(u.uFrame, texture);
    u.uAnchor[0] = Math.round(anchor.x * width);
    u.uAnchor[1] = Math.round(anchor.y * height);
    u.uSize[0] = width + 2 * ROOM;
    u.uSize[1] = height + ROOM;
    u.uOrigin[0] = u.uAnchor[0]! + ROOM;
    u.uOrigin[1] = u.uAnchor[1]! + ROOM;
  }

  /** Pixels the top leans to the right, its middle swings to the right, and it reaches up. */
  bend(lean: number, swing: number, stretch: number): void {
    const { uPose } = this.#uniforms;
    uPose[0] = lean;
    uPose[1] = swing;
    uPose[2] = stretch;
  }

  /** Goes down on its knees: so many pixels at its foot are gone. */
  sink(pixels: number): void {
    this.#uniforms.uSunk = Math.round(pixels);
  }

  /** From now on these pieces are missing: left, top, right, bottom in the picture. */
  lose(pieces: readonly Piece[]): void {
    this.#uniforms.uGone.fill(0).set(pieces.flat());
  }

  tint(color: number): void {
    const { uTint } = this.#uniforms;
    for (let i = 0; i < 3; i++) uTint[i] = ((color >> (16 - 8 * i)) & 255) / 255;
  }
}
