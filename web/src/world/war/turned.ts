import { CanvasSource, Rectangle, Texture, type Sprite } from 'pixi.js';
import { TAU } from '../math';

/** Angles a picture is kept in. A flying arrow is short, so finer steps could not be seen. */
const STEPS = 32;

/**
 * One picture turned to every angle in advance, pixel by pixel. Turning the
 * sprite itself would turn its pixels too, and they would no longer lie on the
 * grid of everything around them.
 */
export class Turned {
  readonly #frames: readonly Texture[];

  constructor(texture: Texture) {
    const { width, height } = texture.frame;
    const size = Math.ceil(Math.hypot(width, height)) + 1;
    const canvas = document.createElement('canvas');
    canvas.width = size * STEPS;
    canvas.height = size;
    const context = canvas.getContext('2d')!;
    const picture = pixels(texture);
    const sheet = context.createImageData(canvas.width, size);
    const target = new Uint32Array(sheet.data.buffer);
    const middle = size / 2;
    for (let step = 0; step < STEPS; step++) {
      const cos = Math.cos((step / STEPS) * TAU);
      const sin = Math.sin((step / STEPS) * TAU);
      for (let i = 0; i < size * size; i++) {
        const dx = (i % size) + 0.5 - middle;
        const dy = Math.floor(i / size) + 0.5 - middle;
        const x = Math.floor(dx * cos + dy * sin + width / 2);
        const y = Math.floor(dy * cos - dx * sin + height / 2);
        if (x < 0 || y < 0 || x >= width || y >= height) continue;
        target[Math.floor(i / size) * canvas.width + step * size + (i % size)] = picture[y * width + x]!;
      }
    }
    context.putImageData(sheet, 0, 0);
    const source = new CanvasSource({ resource: canvas, scaleMode: 'nearest' });
    this.#frames = Array.from(
      { length: STEPS },
      (_, step) =>
        new Texture({
          source,
          frame: new Rectangle(step * size, 0, size, size),
          // On a whole pixel, so that the picture never lies between two of them.
          defaultAnchor: { x: Math.floor(middle) / size, y: Math.floor(middle) / size },
        }),
    );
  }

  /** The picture turned clockwise by `angle`, its middle is the anchor. */
  at(angle: number): Texture {
    const step = Math.round((angle / TAU) * STEPS) % STEPS;
    return this.#frames[step < 0 ? step + STEPS : step]!;
  }

  destroy(): void {
    this.#frames[0]!.destroy(true);
  }
}

/** Shows a texture around its own anchor. Sprites only take it over when they are made. */
export function put(sprite: Sprite, texture: Texture): void {
  sprite.texture = texture;
  sprite.anchor.copyFrom(texture.defaultAnchor!);
}

/** All pictures come from the one canvas they were packed into, see textures.ts. */
export function pixels({ source, frame }: Texture): Uint32Array {
  const canvas = source.resource as HTMLCanvasElement;
  const { data } = canvas.getContext('2d')!.getImageData(frame.x, frame.y, frame.width, frame.height);
  return new Uint32Array(data.buffer);
}
