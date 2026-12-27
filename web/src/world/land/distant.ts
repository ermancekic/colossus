import type { Texture } from 'pixi.js';
import type { Camera } from '../camera';
import { BLOTCHES, pixelMesh, writeFrame, type PixelMesh } from '../pixels';
import { DUSK, dusk } from './dusk';
import { DITHER, PALE_BEHIND_FROST } from './paint';
import { VEIL, veil } from './veil';

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
uniform sampler2D uAtlas;
uniform float uZoom;
uniform vec4 uFrame;
uniform vec2 uAnchor;
/** Color of the air in front of it, and how much of that at the top and at the foot. */
uniform vec3 uHaze;
uniform vec2 uThick;
/** How much of it has come out of the haze, and rows at the foot that dissolve in it. */
uniform float uShown;
uniform float uMelt;
/** Column up to which everything is frozen, and the part of the screen this may be drawn on. */
uniform float uFrost;
uniform vec2 uSpan;
/** How much of the darkness reaches it. */
uniform float uDusky;
/** Units from the middle of the walk and above the walking line. */
uniform vec2 uPlace;
/** How near it is, 0 on the horizon and 1 on the road. Below 0 it stands beyond all weather. */
uniform float uDepth;
${DITHER}
${PALE_BEHIND_FROST}
${DUSK}
${BLOTCHES}
${VEIL}
void main() {
  vec2 at = floor(vPixel / uZoom);
  vec2 cell = at + uAnchor;
  if (any(lessThan(cell, vec2(0.0))) || any(greaterThanEqual(cell, uFrame.zw))) discard;
  float grain = dither(cell);
  float across = at.x + (grain - 0.5) * 48.0;
  if (across < uSpan.x || across >= uSpan.y) discard;
  vec4 color = texelFetch(uAtlas, ivec2(uFrame.xy + cell), 0);
  float height = 1.0 - cell.y / uFrame.w;
  float melt = uMelt > 0.0 ? smoothstep(0.0, uMelt / uFrame.w, height) : 1.0;
  if (color.a == 0.0 || melt < grain * 0.98) discard;
  color = pale(color, at.x - uFrost, grain);
  // First only a shape in the color of the air, then light and shade come out.
  color.rgb = mix(uHaze * color.a, color.rgb, (1.0 - mix(uThick.y, uThick.x, height)) * uShown);
  if (uDepth >= 0.0) color.rgb = mix(color.rgb, uVeil.rgb * color.a, veiled(uPlace + vec2(at.x, -at.y), uDepth));
  finalColor = dusky(color, uDusky) * smoothstep(0.0, 0.55, uShown);
}`;

/** One thing far away: a cloud mountain, a wonder, another colossus, the moon. */
export class Distant {
  readonly view: PixelMesh;
  readonly #uniforms;
  #width: number;
  #anchor: number;

  /** `pale`: how much of its color it loses in the frost. `dusky`: how much of it in the dark. `depth`: how near it stands in rain and fog. */
  constructor(texture: Texture, pale: number, dusky = 1, depth = -1) {
    const { mesh, uniforms } = pixelMesh(
      'distant',
      fragment,
      texture.source,
      {
        uZoom: { value: 1, type: 'f32' },
        uFrame: { value: new Float32Array(4), type: 'vec4<f32>' },
        uAnchor: { value: new Float32Array(2), type: 'vec2<f32>' },
        uHaze: { value: new Float32Array(3), type: 'vec3<f32>' },
        uThick: { value: new Float32Array(2), type: 'vec2<f32>' },
        uShown: { value: 1, type: 'f32' },
        uMelt: { value: 0, type: 'f32' },
        uFrost: { value: -1e6, type: 'f32' },
        uSpan: { value: new Float32Array([-1e6, 1e6]), type: 'vec2<f32>' },
        uPale: { value: pale, type: 'f32' },
        uDusky: { value: dusky, type: 'f32' },
        uPlace: { value: new Float32Array(2), type: 'vec2<f32>' },
        uDepth: { value: depth, type: 'f32' },
      },
      { dusk, veil },
    );
    this.view = mesh;
    this.#uniforms = uniforms;
    this.#width = texture.frame.width;
    this.#anchor = 0;
    this.show(texture);
  }

  /** The picture, all of the same size for one thing. */
  show(texture: Texture): void {
    const u = this.#uniforms;
    const { width, height } = texture.frame;
    writeFrame(u.uFrame, texture);
    this.#width = width;
    this.#anchor = (texture.defaultAnchor?.x ?? 0) * width;
    u.uAnchor[0] = this.#anchor;
    u.uAnchor[1] = (texture.defaultAnchor?.y ?? 0) * height;
  }

  /** The air in front of it: its color, how thick it is at the top and the foot, rows that dissolve at the foot. */
  haze(color: ArrayLike<number>, top: number, foot: number, melt: number): void {
    const u = this.#uniforms;
    for (let i = 0; i < 3; i++) u.uHaze[i] = color[i]!;
    u.uThick[0] = top;
    u.uThick[1] = foot;
    u.uMelt = melt;
  }

  /** How much of the darkness reaches it, 0..1. */
  set dusky(share: number) {
    this.#uniforms.uDusky = share;
  }

  /**
   * Puts it `x` units from the beast's resting place and `y` from the walking
   * line, `shown` as clear as it is, 0 hides it. `frost` counts like `x`.
   */
  place(x: number, y: number, parallax: number, sink: number, shown: number, frost: number, camera: Camera): void {
    const u = this.#uniforms;
    const { zoom } = camera;
    const left = camera.homeX + Math.round(x * zoom) - camera.slide(parallax);
    const top = camera.homeY + Math.round(y * zoom) + camera.sink(sink, parallax);
    this.view.visible =
      shown > 0.01 &&
      left + (this.#width - this.#anchor) * zoom > 0 &&
      left - this.#anchor * zoom < camera.width &&
      top - u.uAnchor[1]! * zoom < camera.height;
    if (!this.view.visible) return;
    this.view.position.set(left, top);
    u.uZoom = zoom;
    u.uShown = shown;
    u.uSize[0] = u.uFrame[2]! * zoom;
    u.uSize[1] = u.uFrame[3]! * zoom;
    u.uOrigin[0] = u.uAnchor[0]! * zoom;
    u.uOrigin[1] = u.uAnchor[1]! * zoom;
    const middle = (left - camera.homeX) / zoom;
    u.uFrost = Math.round(frost - camera.x - middle);
    u.uPlace[0] = middle;
    u.uPlace[1] = -y;
    u.uSpan[0] = this.#from - middle;
    u.uSpan[1] = this.#to - middle;
  }
  #from = -1e6;
  #to = 1e6;

  /** Draws only what lies between these units from the middle of the walk. */
  crop(from: number, to: number): void {
    this.#from = from;
    this.#to = to;
  }
}
