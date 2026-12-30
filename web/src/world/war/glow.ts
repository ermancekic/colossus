import { CanvasSource, Container, Sprite, Texture } from 'pixi.js';
import type { Scene } from '../scene';

const SIZE = 128;
/** Strength of each ring of light, from the outside in. */
const RINGS = [0.05, 0.1, 0.17, 0.26, 0.36] as const;

/** A disc of light in few steps whose edges are broken up in a checkerboard, like the drawn art. */
function disc(): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(SIZE, SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) {
    const x = i % SIZE;
    const y = Math.floor(i / SIZE);
    const near = (1 - Math.hypot(x + 0.5 - SIZE / 2, y + 0.5 - SIZE / 2) / (SIZE / 2)) * RINGS.length;
    const ring = Math.floor(near + ((x + y) % 2 ? 0.22 : -0.22));
    if (ring < 0) continue;
    image.data.set([255, 255, 255, 255 * RINGS[Math.min(ring, RINGS.length - 1)]!], i * 4);
  }
  context.putImageData(image, 0, 0);
  return new Texture({ source: new CanvasSource({ resource: canvas, scaleMode: 'nearest' }) });
}

/**
 * Lights that brighten what lies under them, and at night whatever is around them.
 * They are claimed anew for every picture.
 */
export class Glow {
  readonly #scene: Scene;
  readonly #box = new Container({ blendMode: 'add' });
  readonly #onBeast: boolean;
  readonly #texture = disc();
  readonly #lights: Sprite[] = [];
  #used = 0;

  /** `parent`: one of the layers, or something in there that has not been moved. */
  constructor(scene: Scene, parent: Container) {
    this.#scene = scene;
    this.#onBeast = parent === scene.layers.aboveTown;
    parent.addChild(this.#box);
  }

  /** Units, `strength` 0..1. */
  shine(x: number, y: number, radius: number, color: number, strength: number): void {
    const { lamps, back, freezing } = this.#scene;
    // The Frost puts out whatever it comes over.
    strength *= 1 - freezing.taken(x);
    if (strength <= 0) return;
    lamps.shine(this.#onBeast ? x + back.thrust : x, y, radius, color, strength);
    const light = this.#lights[this.#used] ?? this.#add();
    this.#used++;
    light.visible = true;
    light.position.set(Math.round(x), Math.round(y));
    light.scale.set((2 * radius) / SIZE);
    light.tint = color;
    light.alpha = strength;
  }

  /** Call after all lights of a picture are set. */
  settle(): void {
    for (let i = this.#used; i < this.#lights.length; i++) this.#lights[i]!.visible = false;
    this.#used = 0;
  }

  destroy(): void {
    this.#box.destroy({ children: true });
    this.#texture.destroy(true);
  }

  #add(): Sprite {
    const light = this.#box.addChild(new Sprite(this.#texture));
    light.anchor.set(0.5);
    this.#lights.push(light);
    return light;
  }
}
