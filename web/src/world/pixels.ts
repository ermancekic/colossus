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

/** A quad drawn by `fragment`, together with its uniforms. */
export function pixelMesh<T extends Uniforms>(name: string, fragment: string, atlas: TextureSource, uniforms: T) {
  const own = {
    uSize: { ...shared.uSize, value: new Float32Array(2) },
    uOrigin: { ...shared.uOrigin, value: new Float32Array(2) },
    ...uniforms,
  };
  const group = new UniformGroup<typeof own>(own);
  const shader = new Shader({
    glProgram: GlProgram.from({ vertex, fragment: `#version 300 es\nprecision highp float;\n${fragment}`, name }),
    resources: { uAtlas: atlas, uniforms: group },
  });
  const mesh: PixelMesh = new Mesh({ geometry: quad, shader });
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
