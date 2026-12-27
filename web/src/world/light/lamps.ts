import {
  Container,
  RenderTexture,
  Sprite,
  type BLEND_MODES,
  type Renderer,
  type Texture,
  type WebGLRenderer,
} from 'pixi.js';
import type { Camera } from '../camera';
import { MOON, moonHeight } from '../land/land';
import { mixColor } from '../math';
import { pixelMesh } from '../pixels';
import type { Moment } from '../scene';
import { discs } from './discs';
import type { Hours } from './hours';
import { MOONLIGHT, moonlight, moonlit } from './moonlight';

/**
 * Twice what is there, times what is laid over it: a middling grey leaves it as
 * it is, anything darker is the night, and anything brighter shines.
 */
const RELIT = 'relit' as BLEND_MODES;

/** PixiJS has no such blend mode, see red/on-top.ts. */
export function addRelit(renderer: WebGLRenderer): void {
  const { gl } = renderer;
  renderer.state['blendModesMap'][RELIT] = [gl.DST_COLOR, gl.SRC_COLOR, gl.ZERO, gl.ONE];
}

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
${MOONLIGHT}
/** How cold the air is, and the column the frost has got to: it is a pale wall in the night. */
uniform float uCold;
uniform float uFrost;
const vec3 ICE = vec3(0.92, 1.02, 1.1);
void main() {
  vec3 light = moonlight(vPixel);
  float near = uCold * exp(-max(0.0, vPixel.x - uFrost) / 170.0);
  finalColor = vec4(0.5 * max(light, mix(light, ICE, 0.8 * near)), 1.0);
}`;

/** The weakest of more lights than this go out: the whole night must cost less than a day. */
const MOST = 40;
/** A light reaches further than the glow around its flame. */
const REACHES = 1.35;
/** Whatever a lamp shines on has its own colors again, and a little more than those. */
const BRIGHT = 1.24;
/** So much of the color of the flame falls on what is around it. */
const COLORED = 0.55;
const MOONSHINE = { radius: 190, color: 0xcfe0ff, strength: 0.5 } as const;

interface Light {
  x: number;
  y: number;
  radius: number;
  color: number;
  strength: number;
}

/**
 * The light of the night: takes it from the whole picture and leaves it where a
 * lamp burns, so that wood and fur have their colors there and are no orange
 * spots. It is painted anew for every picture, at one pixel per art pixel.
 */
export class Lamps {
  /** Over everything that needs light to be seen. What shines by itself lies above. */
  readonly view: Sprite;
  readonly #hours: Hours;
  /** Without `dynamic` the sprite would not notice a new size. */
  readonly #target = RenderTexture.create({ width: 1, height: 1, scaleMode: 'nearest', dynamic: true });
  readonly #stage = new Container({ label: 'night' });
  readonly #uniforms;
  readonly #discs: (radius: number) => Texture;
  readonly #moon: Sprite;
  readonly #sprites: readonly Sprite[];
  /** Of this picture. They are used again for the next one. */
  readonly #lights: Light[] = [];
  #count = 0;

  constructor(hours: Hours, atlas: Texture) {
    this.#hours = hours;
    const { mesh, uniforms } = pixelMesh(
      'lamps',
      fragment,
      atlas.source,
      { uCold: { value: 0, type: 'f32' }, uFrost: { value: 0, type: 'f32' } },
      { moonlight },
    );
    this.#uniforms = uniforms;
    this.#discs = discs();
    const add = () => {
      const sprite = this.#stage.addChild(new Sprite({ visible: false }));
      sprite.anchor.set(0.5);
      return sprite;
    };
    this.#stage.addChild(mesh);
    this.#moon = add();
    this.#sprites = Array.from({ length: MOST }, add);
    this.view = new Sprite({ texture: this.#target, label: 'lamps', visible: false, blendMode: RELIT });
  }

  /** Something shines at `x` and `y` in the space of `scene.layers.front`, for this picture. `strength` 0..1. */
  shine(x: number, y: number, radius: number, color: number, strength: number): void {
    if (this.#hours.dark === 0 || strength <= 0) return;
    const light = (this.#lights[this.#count++] ??= { x, y, radius, color, strength });
    Object.assign(light, { x, y, radius, color, strength });
  }

  fit({ width, height, zoom }: Camera): void {
    // One more on every side, because its pixels lie on those of the beast.
    const [columns, rows] = [Math.ceil(width / zoom) + 2, Math.ceil(height / zoom) + 2];
    this.#target.resize(columns, rows);
    this.view.scale.set(zoom);
    this.#uniforms.uSize.set([columns, rows]);
  }

  /** Call after everything that shines has said so. `cold`: how strongly the frost glows, 0..1. */
  update(moment: Moment, cold: number, camera: Camera): void {
    const { dark, night } = this.#hours;
    const lights = this.#lights;
    const count = this.#count;
    this.#count = 0;
    this.view.visible = dark > 0;
    if (!this.view.visible) return;
    const { zoom, centerX, groundY } = camera;
    const [left, top] = [centerX, groundY].map((at) => (((at % zoom) + zoom) % zoom) - zoom) as [number, number];
    this.view.position.set(left, top);
    const [middle, line] = [(centerX - left) / zoom, (groundY - top) / zoom];
    this.#uniforms.uCold = cold * night;
    this.#uniforms.uFrost = middle + moment.frost - moment.beastX;

    this.#moon.visible = night > 0;
    const home = (camera.homeX - camera.slide(MOON.parallax) - centerX) / zoom;
    const { radius, color, strength } = MOONSHINE;
    this.#show(
      this.#moon,
      {
        x: home + MOON.x,
        y: -moonHeight(camera),
        radius,
        color,
        strength: strength * night * moonlit(middle + home + MOON.x),
      },
      middle,
      line,
    );

    // Only now and then there are too many.
    const seen = lights.slice(0, count);
    if (count > MOST) seen.sort((a, b) => b.strength * b.radius - a.strength * a.radius);
    this.#sprites.forEach((sprite, i) => {
      const light = seen[i];
      sprite.visible = light !== undefined;
      if (light) this.#show(sprite, { ...light, strength: light.strength * dark }, middle, line);
    });
  }

  /** Paints what is not drawn right onto the screen. Call before the stage is drawn. */
  draw(renderer: Renderer): void {
    if (this.view.visible) renderer.render({ container: this.#stage, target: this.#target, clear: true });
  }

  #show(sprite: Sprite, { x, y, radius, color, strength }: Light, middle: number, line: number): void {
    sprite.texture = this.#discs(radius * REACHES);
    sprite.position.set(Math.round(middle + x), Math.round(line + y));
    sprite.tint = mixColor(0x000000, mixColor(0xffffff, color, COLORED), BRIGHT / 2);
    sprite.alpha = Math.min(1, strength);
  }
}
