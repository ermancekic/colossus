import { Container, Sprite, type Texture } from 'pixi.js';
import { foes } from '../../assets/manifest';
import type { FoeKind } from '../../generated/types';
import type { Point, Scene } from '../scene';
import { Glow } from './glow';

interface Bearer {
  /** From the feet to the middle of the torch, looking to the right. */
  readonly x: number;
  readonly y: number;
  /** One in so many has one. */
  readonly every: number;
  /** While this is what they do. For everything else they need their hands. */
  readonly tags: readonly string[];
}
const BEARERS: Partial<Record<FoeKind, Bearer>> = {
  reaver: { x: 8, y: -14, every: 2, tags: ['run'] },
  butcher: { x: 14, y: -20, every: 1, tags: ['walk'] },
  // Beside the one who aims.
  cart: { x: 19, y: -37, every: 1, tags: ['roll', 'shoot'] },
};
/** From there to its flame. */
const FLAME = { x: 1, y: -1 } as const;
const LIGHT = 0xff8a3c;
/** Units it shines around the flame, and on the road and whoever runs beside it. */
const NEAR = 15;
const FAR = 62;

interface Raider {
  readonly kind: FoeKind;
  readonly id: number;
  /** Of the picture that shows them. */
  readonly tag: string;
  readonly direction: number;
}

/** Torches that raiders carry under the red moon: long before they can be seen, their lights come out of the dark. */
export class Torches {
  readonly #scene: Scene;
  readonly #box = new Container();
  readonly #glow: Glow;
  readonly #picture: Texture;
  readonly #torches: Sprite[] = [];
  #used = 0;

  constructor(scene: Scene) {
    this.#scene = scene;
    this.#picture = scene.textures.tag(foes.torch, 'turn')[0]!;
    this.#glow = new Glow(scene.layers.shine);
    scene.layers.shine.addChild(this.#box);
  }

  /** Gives one to whoever can carry it, for this picture. `feet`: where they are drawn, `strength` 0..1. */
  light({ kind, id, tag, direction }: Raider, feet: Point, clock: number, strength: number): void {
    const bearer = BEARERS[kind];
    if (!bearer || id % bearer.every !== 0 || !bearer.tags.includes(tag)) return;
    const time = clock + id * 170;
    const torch = this.#torches[this.#used] ?? this.#add();
    this.#used++;
    torch.visible = true;
    torch.alpha = strength;
    torch.scale.x = direction;
    const x = feet.x + direction * bearer.x;
    const y = feet.y + bearer.y;
    torch.position.set(x, y);
    // Two swings that never meet, so that the light has no rhythm.
    const flicker = this.#scene.calm ? 1 : 0.88 + 0.08 * Math.sin(time * 0.019) + 0.06 * Math.sin(time * 0.0083);
    const [flameX, flameY] = [x + direction * FLAME.x, y + FLAME.y];
    this.#glow.shine(flameX, flameY, NEAR, LIGHT, strength * flicker);
    this.#glow.shine(flameX, flameY + 4, FAR, LIGHT, 0.6 * strength * flicker);
  }

  /** Call once all of this picture are known. */
  settle(): void {
    for (let i = this.#used; i < this.#torches.length; i++) this.#torches[i]!.visible = false;
    this.#used = 0;
    this.#glow.settle();
  }

  destroy(): void {
    this.#box.destroy({ children: true });
    this.#glow.destroy();
  }

  #add(): Sprite {
    const torch = this.#box.addChild(new Sprite(this.#picture));
    this.#torches.push(torch);
    return torch;
  }
}
