/**
 * Quads whose shader works on whole art pixels. They read the atlas texel by
 * texel, so nothing is ever smoothed, however a picture is turned or bent.
 */
import { GlProgram, Mesh, MeshGeometry, Shader, UniformGroup, type Texture, type TextureSource } from 'pixi.js';

const vertex = /* glsl */ `#version 300 es
in vec2 aPosition;
/** Target pixels from the origin of the picture. */
out vec2 vPixel;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
uniform vec2 uSize;
uniform vec2 uOrigin;
void main() {
  vPixel = aPosition * uSize - uOrigin;
  mat3 toClip = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((toClip * vec3(aPosition * uSize - uOrigin, 1.0)).xy, 0.0, 1.0);
}`;

/**
 * `blotch(cell)` is 0..1 and changes slowly from pixel to pixel: whatever is
 * shown below a rising limit spreads in ragged patches, like a stain.
 */
export const BLOTCHES = /* glsl */ `
float scatter(vec2 cell) {
  return fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
}
float blotch(vec2 cell) {
  vec2 patch_ = floor(cell / 7.0);
  vec2 inside = fract(cell / 7.0);
  vec2 mixed = inside * inside * (3.0 - 2.0 * inside);
  float broad = mix(
    mix(scatter(patch_), scatter(patch_ + vec2(1.0, 0.0)), mixed.x),
    mix(scatter(patch_ + vec2(0.0, 1.0)), scatter(patch_ + vec2(1.0, 1.0)), mixed.x),
    mixed.y);
  return clamp(0.8 * broad + 0.2 * scatter(cell + 0.5), 0.0, 0.999);
}`;

const quad = new MeshGeometry({
  positions: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
  indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
});

type Uniforms = ConstructorParameters<typeof UniformGroup>[0];

export type PixelMesh = Mesh<MeshGeometry, Shader>;

const shared = {
  uSize: { value: new Float32Array(2), type: 'vec2<f32>' },
  uOrigin: { value: new Float32Array(2), type: 'vec2<f32>' },
} as const;

/** A quad drawn by `fragment`, together with its uniforms. `common`: groups of uniforms it shares with others, and further pictures. */
export function pixelMesh<T extends Uniforms>(
  name: string,
  fragment: string,
  atlas: TextureSource,
  uniforms: T,
  common?: Readonly<Record<string, UniformGroup | TextureSource>>,
) {
  const own = {
    uSize: { ...shared.uSize, value: new Float32Array(2) },
    uOrigin: { ...shared.uOrigin, value: new Float32Array(2) },
    ...uniforms,
  };
  const group = new UniformGroup<typeof own>(own);
  const shader = new Shader({
    glProgram: GlProgram.from({ vertex, fragment: `#version 300 es\nprecision highp float;\n${fragment}`, name }),
    resources: { uAtlas: atlas, uniforms: group, ...common },
  });
  const mesh: PixelMesh = new Mesh({ geometry: quad, shader, label: name });
  return { mesh, uniforms: group.uniforms };
}

/** Writes where a texture lies in the atlas: x, y, width, height. */
export function writeFrame(target: Float32Array, texture: Texture): void {
  const { x, y, width, height } = texture.frame;
  target[0] = x;
  target[1] = y;
  target[2] = width;
  target[3] = height;
}
