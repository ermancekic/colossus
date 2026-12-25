import { Container, Sprite } from 'pixi.js';
import { red } from '../../assets/manifest';
import { Head } from '../../generated/layout';
import { clipOf, frameAt, type Clip } from '../life/clips';
import { between } from '../life/rows';
import type { Moment, Scene } from '../scene';
import type { Bodies } from './bodies';

const FLOCK = 6;
/** Crows come once a body has been lying for so long. */
const PATIENCE_MS = 2600;
const DIVE_MS = 1900;
const PER_BODY = 2;
/** They do not dare to land under the beast's belly. */
const HOOVES = { from: -190, to: 210 };

interface Crow {
  readonly sprite: Sprite;
  /** World position of the meal, `null` while it circles out of sight. */
  meal: number | null;
  /** World position and height it comes from or leaves to. */
  x: number;
  y: number;
  side: number;
  /** Milliseconds since it saw the meal, and since it took off again. */
  age: number;
  leaving: number;
}

/** Crows that come down to the dead on the road. */
export class Scavengers {
  readonly #scene: Scene;
  readonly #bodies: Bodies;
  readonly #box = new Container();
  readonly #fly: Clip;
  readonly #perch: Clip;
  readonly #crows: readonly Crow[];
  #look = 0;

  constructor(scene: Scene, bodies: Bodies) {
    this.#scene = scene;
    this.#bodies = bodies;
    this.#fly = clipOf(scene.textures, red.crow, 'fly');
    this.#perch = clipOf(scene.textures, red.crow, 'perch');
    scene.layers.front.addChild(this.#box);
    this.#crows = Array.from({ length: FLOCK }, () => {
      const sprite = this.#box.addChild(new Sprite({ texture: this.#fly.frames[0]!, visible: false }));
      sprite.anchor.set(0.5, 1);
      return { sprite, meal: null, x: 0, y: 0, side: 1, age: 0, leaving: -1 };
    });
  }

  update(moment: Moment, step: number): void {
    this.#look -= step;
    if (this.#look < 0) {
      this.#look = 700;
      // The dead lie behind us, and so does the fire.
      if (moment.frame.current[Head.RoadFire] === 0) this.#seek(moment.beastX);
    }
    for (const crow of this.#crows) if (crow.meal !== null) this.#move(crow, moment, step);
  }

  /** Something has made the ground jump: all of them fly up. */
  scare(): void {
    for (const crow of this.#crows) if (crow.meal !== null && crow.leaving < 0) crow.leaving = 0;
  }

  destroy(): void {
    this.#box.destroy({ children: true });
  }

  #seek(beastX: number): void {
    for (const { x, age } of this.#bodies.lying()) {
      if (age < PATIENCE_MS || x < this.#scene.left + 30 || x > this.#scene.right) continue;
      if (x > HOOVES.from && x < HOOVES.to) continue;
      const world = x + beastX;
      const guests = this.#crows.filter(
        ({ meal, leaving }) => meal !== null && leaving < 0 && Math.abs(meal - world) < 24,
      );
      const crow = guests.length < PER_BODY && this.#crows.find(({ meal }) => meal === null);
      if (!crow) continue;
      crow.side = guests[0] ? -guests[0].side : Math.random() < 0.5 ? -1 : 1;
      crow.meal = world + crow.side * between(4, 9);
      crow.x = world + between(-160, 160);
      crow.y = -between(230, 330);
      crow.age = -between(0, 900);
      crow.leaving = -1;
    }
  }

  #move(crow: Crow, { beastX, clock }: Moment, step: number): void {
    const { sprite, side } = crow;
    const { zoom, left } = this.#scene;
    crow.age += step;
    const at = crow.meal! - beastX;
    if (crow.leaving < 0 && at > HOOVES.from && at < HOOVES.to) crow.leaving = 0;
    if (crow.leaving >= 0) crow.leaving += step;
    if (crow.leaving > DIVE_MS || at < left - 40) {
      crow.meal = null;
      sprite.visible = false;
      return;
    }
    // Swings down to the meal and up again on the same curve.
    const part = crow.leaving >= 0 ? 1 - crow.leaving / DIVE_MS : Math.min(1, Math.max(0, crow.age) / DIVE_MS);
    const near = 1 - (1 - part) ** 2;
    const sits = part === 1;
    const x = crow.x + (crow.meal! - crow.x) * near;
    const y = crow.y + (6 - crow.y) * part ** 1.4;
    // Now and then it hops and tears at something.
    const hop = sits && Math.sin(clock * 0.004 + crow.x) > 0.93 ? 2 : 0;
    sprite.visible = true;
    sprite.texture = sits ? frameAt(this.#perch, clock + crow.x * 7) : frameAt(this.#fly, clock + crow.x);
    sprite.scale.x = sits ? -side : crow.meal! < crow.x === crow.leaving < 0 ? -1 : 1;
    sprite.position.set(this.#scene.groundX(x), Math.round((y - hop) * zoom) / zoom);
  }
}
