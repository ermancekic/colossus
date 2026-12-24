import { CanvasSource, Texture } from 'pixi.js';

/** Cool plum, as in the palette's darkest fur. */
const COLOR = '#231a2b';
const cache = new Map<string, Texture>();

/** A flat ellipse in art pixels that fades out in two steps, for contact shadows. */
export function shadowTexture(width: number, height: number): Texture {
  const key = `${width}x${height}`;
  const known = cache.get(key);
  if (known) return known;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  context.fillStyle = COLOR;
  for (const [size, alpha] of [
    [1, 0.4],
    [0.74, 0.6],
  ] as const) {
    context.globalAlpha = alpha;
    for (let y = 0; y < height; y++) {
      const across = ((y + 0.5) / height) * 2 - 1;
      const half = Math.round((Math.sqrt(Math.max(0, 1 - (across / size) ** 2)) * width * size) / 2);
      if (Math.abs(across) < size) context.fillRect(width / 2 - half, y, half * 2, 1);
    }
  }
  const texture = new Texture({ source: new CanvasSource({ resource: canvas, scaleMode: 'nearest' }) });
  cache.set(key, texture);
  return texture;
}
