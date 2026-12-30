/** Pictures that are put together while the game runs. */
import { BufferImageSource, type Texture } from 'pixi.js';

/**
 * Makes textures of a picture and keeps it as plain numbers. The graphics card can start
 * anew at any time and has forgotten everything then, also what is on a canvas, and nobody
 * would draw that a second time.
 */
export const sourceOf = ({ data, width, height }: ImageData): BufferImageSource =>
  new BufferImageSource({ resource: data, width, height, format: 'rgba8unorm', scaleMode: 'nearest' });

/** What a texture out of such a picture shows, row by row: 0xaabbggrr. */
export function pixels({ source, frame: { x, y, width, height } }: Texture): Uint32Array {
  const sheet = new Uint32Array((source.resource as Uint8ClampedArray).buffer);
  const picture = new Uint32Array(width * height);
  for (let row = 0; row < height; row++) {
    const start = (y + row) * source.width + x;
    picture.set(sheet.subarray(start, start + width), row * width);
  }
  return picture;
}
