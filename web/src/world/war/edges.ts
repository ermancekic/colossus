import { CanvasSource, Rectangle, Texture } from 'pixi.js';
import type { SpriteSpec } from '../../assets/manifest';
import type { TextureStore } from '../scene';
import { pixels } from '../life/silhouette';

/** Bright red, as 0xaabbggrr. */
const EDGE = 0xff4358ff;

/**
 * A red edge of one pixel around every picture of the given sheets, made in
 * advance. Whoever stands among our houses with such an edge is a foe.
 */
export class Edges {
  readonly #edges = new Map<Texture, Texture>();
  readonly #source: CanvasSource;

  constructor(textures: TextureStore, specs: readonly SpriteSpec[]) {
    const frames = specs.flatMap((spec) => Object.keys(spec.tags!).flatMap((tag) => textures.tag(spec, tag)));
    const room = (texture: Texture) => texture.frame.width + 2;
    const canvas = document.createElement('canvas');
    canvas.width = frames.reduce((width, texture) => width + room(texture), 0);
    canvas.height = Math.max(...frames.map(({ frame }) => frame.height)) + 2;
    const context = canvas.getContext('2d')!;
    const sheet = context.createImageData(canvas.width, canvas.height);
    const target = new Uint32Array(sheet.data.buffer);
    this.#source = new CanvasSource({ resource: canvas, scaleMode: 'nearest' });
    let left = 0;
    for (const texture of frames) {
      const { width, height } = texture.frame;
      const picture = pixels(texture);
      const drawn = (x: number, y: number) =>
        x >= 0 && y >= 0 && x < width && y < height && picture[y * width + x]! >>> 24 > 0;
      for (let y = -1; y <= height; y++) {
        for (let x = -1; x <= width; x++) {
          if (drawn(x, y) || !(drawn(x - 1, y) || drawn(x + 1, y) || drawn(x, y - 1) || drawn(x, y + 1))) continue;
          target[(y + 1) * canvas.width + left + x + 1] = EDGE;
        }
      }
      const { x, y } = texture.defaultAnchor!;
      const edge = new Texture({
        source: this.#source,
        frame: new Rectangle(left, 0, width + 2, height + 2),
        defaultAnchor: { x: (x * width + 1) / (width + 2), y: (y * height + 1) / (height + 2) },
      });
      this.#edges.set(texture, edge);
      left += room(texture);
    }
    context.putImageData(sheet, 0, 0);
  }

  around(texture: Texture): Texture {
    return this.#edges.get(texture)!;
  }

  destroy(): void {
    for (const edge of this.#edges.values()) edge.destroy();
    this.#source.destroy();
  }
}
