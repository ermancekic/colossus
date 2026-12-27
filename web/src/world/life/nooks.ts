import { Container, Sprite } from 'pixi.js';
import { shadowTexture } from '../light/shadow';
import { ON_TOP } from '../red/on-top';
import type { Scene } from '../scene';
import type { Town } from './town';

/** Height of a house to the width of the shade it throws, and how deep that lies on the grass. */
const THROWS = 0.55;
const DEEP = 9;
const DARK = 0.75;
/** Whoever is this close comes over, and stands this far from the wall. */
const COMES = 26;
const WALL = 5;

interface Nook {
  readonly sprite: Sprite;
  /** Its right end, at the wall, and its left one. */
  wall: number;
  far: number;
  seen: boolean;
}

/** The cool side of every house. The sun stands on the right, so it is always the left one. */
export class Nooks {
  readonly #scene: Scene;
  readonly #town: Town;
  readonly #box = new Container();
  readonly #nooks = new Map<number, Nook>();

  constructor(scene: Scene, town: Town) {
    this.#scene = scene;
    this.#town = town;
    scene.layers.town.addChild(this.#box);
  }

  update(): void {
    const { shade, back } = this.#scene;
    this.#box.visible = shade.swelter > 0;
    if (!this.#box.visible) return;
    for (const nook of this.#nooks.values()) nook.seen = false;
    for (const { id, kind, level, finished, root, width, height } of this.#town.all()) {
      if (kind === 'deck' || level > 0 || !finished) continue;
      const nook = this.#nooks.get(id) ?? this.#add(id, Math.round(height * THROWS));
      const wall = root.x - width / 2;
      Object.assign(nook, { seen: true, wall, far: wall - nook.sprite.width / 2 });
      nook.sprite.position.set(Math.round(wall + 3), back.surface(wall) + 2);
      nook.sprite.alpha = DARK * shade.sun * (1 - shade.at(wall, -back.surface(wall)));
    }
    for (const [id, { seen, sprite }] of this.#nooks) {
      if (seen) continue;
      sprite.destroy();
      this.#nooks.delete(id);
    }
  }

  /** Where whoever stands idle at `x` finds a little shade, `null` if there is none or nobody needs it. `spread`: 0..1, no two on one spot. */
  near(x: number, spread: number): number | null {
    const { shade, back } = this.#scene;
    if (shade.swelter === 0 || shade.at(x, -back.surface(x)) > 0.5) return null;
    let best: number | null = null;
    for (const { wall, far } of this.#nooks.values()) {
      const place = wall - WALL - spread * (wall - WALL - far);
      if (Math.abs(place - x) < COMES && (best === null || Math.abs(place - x) < Math.abs(best - x))) best = place;
    }
    return best;
  }

  destroy(): void {
    this.#box.destroy({ children: true });
  }

  #add(id: number, reach: number): Nook {
    const sprite = this.#box.addChild(new Sprite(shadowTexture(2 * reach, DEEP, 3)));
    sprite.anchor.set(0.5);
    sprite.blendMode = ON_TOP;
    const nook = { sprite, wall: 0, far: 0, seen: true };
    this.#nooks.set(id, nook);
    return nook;
  }
}
