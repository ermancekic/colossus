import { Texture } from 'pixi.js';
import { sourceOf } from '../bitmap';

/** Cool plum, as in the palette's darkest fur. */
const COLOR = [0x23, 0x1a, 0x2b] as const;
const cache = new Map<string, Texture>();

/**
 * A flat ellipse in art pixels for contact shadows. It fades out in `steps`
 * even steps with dithered edges, so a large one looks soft and stays pixel art.
 */
export function shadowTexture(width: number, height: number, steps = 2): Texture {
  const key = `${width}x${height}x${steps}`;
  const known = cache.get(key);
  if (known) return known;
  const image = new ImageData(width, height);
  for (let y = 0; y < height; y++) {
    const across = ((y + 0.5) / height) * 2 - 1;
    for (let x = 0; x < width; x++) {
      const along = ((x + 0.5) / width) * 2 - 1;
      const inside = 1 - Math.hypot(along, across);
      if (inside <= 0) continue;
      const grain = DITHER[(y % 2) * 2 + (x % 2)]!;
      const strength = Math.min(1, Math.ceil(Math.min(1, inside * 1.7) * steps - 1 + grain) / steps);
      image.data.set([...COLOR, 255 * strength], 4 * (y * width + x));
    }
  }
  const texture = new Texture({ source: sourceOf(image) });
  cache.set(key, texture);
  return texture;
}

const DITHER = [0.125, 0.625, 0.875, 0.375];
