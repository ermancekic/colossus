import { CanvasSource, Texture } from 'pixi.js';

/** Cool plum, as in the palette's darkest fur. */
const COLOR = '#231a2b';
const cache = new Map<string, Texture>();

/**
 * A flat ellipse in art pixels for contact shadows. It fades out in `steps`
 * even steps with dithered edges, so a large one looks soft and stays pixel art.
 */
export function shadowTexture(width: number, height: number, steps = 2): Texture {
  const key = `${width}x${height}x${steps}`;
  const known = cache.get(key);
  if (known) return known;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  context.fillStyle = COLOR;
  for (let y = 0; y < height; y++) {
    const across = ((y + 0.5) / height) * 2 - 1;
    for (let x = 0; x < width; x++) {
      const along = ((x + 0.5) / width) * 2 - 1;
      const inside = 1 - Math.hypot(along, across);
      if (inside <= 0) continue;
      const grain = DITHER[(y % 2) * 2 + (x % 2)]!;
      context.globalAlpha = Math.min(1, Math.ceil(Math.min(1, inside * 1.7) * steps - 1 + grain) / steps);
      if (context.globalAlpha > 0) context.fillRect(x, y, 1, 1);
    }
  }
  const texture = new Texture({ source: new CanvasSource({ resource: canvas, scaleMode: 'nearest' }) });
  cache.set(key, texture);
  return texture;
}

const DITHER = [0.125, 0.625, 0.875, 0.375];
