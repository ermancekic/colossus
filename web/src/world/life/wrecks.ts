import { Container, Sprite, Texture } from 'pixi.js';
import type { Scene } from '../scene';
import type { Effects } from './effects';
import type { Building } from './building';

const GRAVITY = 300;
const GROUND = 6;
/** A burnt house sinks into itself, faster and faster. */
const COLLAPSE_MS = 900;
const CHARRED = 0x6a4a48;

interface Wreck {
  readonly sprite: Sprite;
  readonly width: number;
  readonly height: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  age: number;
}

interface Ruin {
  readonly sprite: Sprite;
  /** What is still to be seen of it: its upper rows. */
  readonly rest: Texture;
  readonly height: number;
  readonly x: number;
  /** Pixels its foot stands above the back, more than none on a deck. */
  readonly up: number;
  age: number;
}

/** Buildings on their way from the back to the ground. */
export class Wrecks {
  readonly #scene: Scene;
  readonly #effects: Effects;
  readonly #box = new Container();
  readonly #flying: Wreck[] = [];
  readonly #sinking: Ruin[] = [];

  constructor(scene: Scene, effects: Effects) {
    this.#scene = scene;
    this.#effects = effects;
    scene.layers.aboveTown.addChild(this.#box);
  }

  /**
   * The building goes over board: flung up by the beast, or because nothing
   * holds it any more. It may be removed from the town afterwards.
   */
  hurl({ root, width, height, level, shape }: Building, flung: boolean): void {
    const sprite = this.#box.addChild(new Sprite(shape.texture));
    sprite.anchor.set(0.5);
    const x = root.x;
    const y = root.y - height / 2;
    const side = Math.sign(x) || 1;
    const outwards = side * (12 + Math.abs(x) * 0.2) + (Math.random() - 0.5) * 30;
    this.#flying.push({
      sprite,
      width,
      height,
      x,
      y,
      vx: outwards,
      vy: flung ? -115 - Math.random() * 45 - level * 15 : -10,
      spin: (outwards < 0 ? -1 : 1) * (1.6 + Math.random() * 1.6),
      age: 0,
    });
    this.#effects.dust(x, root.y, width * 0.9, 6);
    this.#effects.debris(x, root.y - 6, width * 0.8, 3);
  }

  /** The building has burnt out and falls in where it stands. */
  collapse({ root, width, height, shape }: Building): void {
    const { source, frame } = shape.texture;
    const rest = new Texture({ source, frame: frame.clone(), dynamic: true });
    const sprite = this.#box.addChild(new Sprite({ texture: rest, tint: CHARRED }));
    sprite.anchor.set(0.5, 1);
    sprite.position.copyFrom(root.position);
    this.#sinking.push({ sprite, rest, height, x: root.x, up: this.#scene.back.surface(root.x) - root.y, age: 0 });
    this.#effects.debris(root.x, root.y - height * 0.5, width * 0.8, 5);
  }

  update(step: number): void {
    this.#sink(step);
    const seconds = step / 1000;
    for (let i = this.#flying.length - 1; i >= 0; i--) {
      const wreck = this.#flying[i]!;
      wreck.age += step;
      wreck.vy += GRAVITY * seconds;
      wreck.x += wreck.vx * seconds;
      wreck.y += wreck.vy * seconds;
      wreck.sprite.position.set(Math.round(wreck.x), Math.round(wreck.y));
      wreck.sprite.rotation = (wreck.spin * wreck.age) / 1000;
      if (wreck.y + wreck.height * 0.35 < GROUND) continue;
      this.#burst(wreck);
      wreck.sprite.destroy();
      this.#flying.splice(i, 1);
    }
  }

  #sink(step: number): void {
    for (let i = this.#sinking.length - 1; i >= 0; i--) {
      const ruin = this.#sinking[i]!;
      const { sprite, rest, height, x } = ruin;
      const y = this.#scene.back.surface(x) - ruin.up;
      ruin.age += step;
      const rows = Math.ceil(height * (1 - (ruin.age / COLLAPSE_MS) ** 2));
      if (rows <= 0) {
        this.#effects.dust(x, y, rest.width * 1.3, 12);
        this.#scene.jolt(0.3);
        sprite.destroy({ texture: true });
        this.#sinking.splice(i, 1);
        continue;
      }
      rest.frame.height = rows;
      rest.update();
      sprite.position.set(x + (Math.floor(ruin.age / 60) % 2), y);
    }
  }

  destroy(): void {
    for (const { sprite } of this.#sinking) sprite.destroy({ texture: true });
    this.#box.destroy({ children: true });
  }

  #burst({ x, width }: Wreck): void {
    this.#effects.debris(x, GROUND - 8, width, 9);
    this.#effects.dust(x, GROUND, width * 1.4, 14);
    this.#effects.crumbs('wood', x, GROUND - 8, 0, 10);
    this.#scene.jolt(0.35);
  }
}
