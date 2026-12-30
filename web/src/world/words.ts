/** Short words and numbers in the pixel font of the interface, as pictures for the world. */
import { Texture } from 'pixi.js';
import { sourceOf } from './bitmap';

const FONT = 'bold 12px "Colossus Pixel"';
const BASELINE = 11;
const WORD_HEIGHT = 15;
const INK = '#231a2b';
const PAPER = '#fff8e1';

/** Keeps every word it has written once. */
export class Words {
  readonly #known = new Map<string, Texture>();

  /** Drawn pixel by pixel in a canvas of its own, because scaled text would lose its hard edges. */
  write(text: string, color: string = PAPER): Texture {
    const key = color + text;
    const known = this.#known.get(key);
    if (known) return known;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    context.font = FONT;
    canvas.width = Math.ceil(context.measureText(text).width) + 2;
    canvas.height = WORD_HEIGHT;
    // Changing the size of a canvas resets its settings.
    context.font = FONT;
    context.fillStyle = color;
    context.fillText(text, 1, BASELINE);
    sharpen(context);
    context.globalCompositeOperation = 'destination-over';
    context.fillStyle = INK;
    for (let i = 0; i < 9; i++) context.fillText(text, i % 3, BASELINE - 1 + Math.floor(i / 3));
    const word = new Texture({ source: sourceOf(sharpen(context)) });
    this.#known.set(key, word);
    return word;
  }

  destroy(): void {
    for (const word of this.#known.values()) word.destroy(true);
    this.#known.clear();
  }
}

/** Browsers smooth the edges of letters. Every pixel of ours is there or not. */
function sharpen(context: CanvasRenderingContext2D): ImageData {
  const picture = context.getImageData(0, 0, context.canvas.width, context.canvas.height);
  for (let i = 3; i < picture.data.length; i += 4) picture.data[i] = picture.data[i]! < 128 ? 0 : 255;
  context.putImageData(picture, 0, 0);
  return picture;
}
