import { CanvasSource, Texture } from 'pixi.js';
import { pixels } from './silhouette';

/** The drawn bubble: its rows without the tail, and how much of its border is kept at every side. */
const BODY = 13;
const SIDE = 5;
const RIM = 4;
/** Within the border lies its symbol. Here it does not. */
const PLAIN = { x: 2, y: 5 } as const;
/** Free pixels between the border and a picture. */
const ROOM = 3;

/** The speech bubble of the people around a larger picture, tail at the lower left like theirs. */
export function bubbleAround(bubble: Texture, picture: Texture): Texture {
  const from = bubble.frame.width;
  const tail = bubble.frame.height - BODY;
  const width = picture.frame.width + 2 * ROOM;
  const body = picture.frame.height + 2 * ROOM - 2;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = body + tail;
  const context = canvas.getContext('2d')!;
  const sheet = context.createImageData(canvas.width, canvas.height);
  const target = new Uint32Array(sheet.data.buffer);
  const drawn = pixels(bubble);
  const shown = pixels(picture);
  for (let i = 0; i < target.length; i++) {
    const x = i % width;
    const y = Math.floor(i / width);
    const right = x >= width - SIDE;
    const low = y >= body - RIM;
    // The border keeps its corners and its tail, what lies between them repeats.
    const column = x < SIDE ? x : right ? x - width + from : SIDE + 3;
    const row = y < RIM ? y : low ? y - body + BODY : PLAIN.y;
    const inside = x > 2 && x < width - 3 && y > 1 && y < body - 2;
    target[i] = drawn[inside ? PLAIN.y * from + PLAIN.x : row * from + column]!;
    const [across, down] = [x - ROOM, y - ROOM + 1];
    if (across < 0 || down < 0 || across >= picture.frame.width || down >= picture.frame.height) continue;
    const color = shown[down * picture.frame.width + across]!;
    if (color >>> 24 > 0) target[i] = color;
  }
  context.putImageData(sheet, 0, 0);
  const { x: anchor } = bubble.defaultAnchor!;
  return new Texture({
    source: new CanvasSource({ resource: canvas, scaleMode: 'nearest' }),
    defaultAnchor: { x: (anchor * from) / width, y: 1 },
  });
}
