import { Container, Sprite } from 'pixi.js';
import { city } from '../../assets/manifest';
import type { Moment, Scene } from '../scene';
import { ROPE_DOWN } from './building';
import { approach } from '../math';
import type { Town } from './town';

const TILE = city.rope.h;
/** Tiles from the back to the ground, with the back at its highest. */
const TILES = 12;
/** The rope leaves the lift here, counted from the top left of its picture. */
const REEL = { x: 27, y: 0 } as const;
/** Milliseconds to let down the whole ladder. */
const UNROLL_MS = 900;
/** The last rung hangs this far above the walking line. */
const CLEARANCE = -4;

interface Rope {
  readonly box: Container;
  readonly tiles: readonly Sprite[];
  /** 0 rolled up, 1 all the way down. */
  down: number;
  x: number;
  top: number;
  seen: number;
}

/** Rope ladders of the lifts. They hang in front of the flank and swing. */
export class Ropes {
  readonly #scene: Scene;
  readonly #town: Town;
  readonly #box = new Container();
  readonly #ropes = new Map<number, Rope>();
  #pass = 0;
  #clock = 0;
  #trail = 0;

  constructor(scene: Scene, town: Town) {
    this.#scene = scene;
    this.#town = town;
    scene.layers.aboveTown.addChild(this.#box);
  }

  update(moment: Moment, step: number): void {
    this.#pass++;
    this.#clock = moment.clock;
    // While walking the free end trails behind.
    this.#trail = this.#scene.calm ? 0 : -moment.speed * 0.22 + 22 * this.#scene.weather.blows(0);
    for (const building of this.#town.all()) {
      if (building.kind !== 'lift') continue;
      const goal = building.flags & ROPE_DOWN ? 1 : 0;
      let rope = this.#ropes.get(building.id);
      if (!rope) {
        if (!goal) continue;
        rope = this.#add(building.id);
      }
      rope.seen = this.#pass;
      rope.down = approach(rope.down, goal, step / UNROLL_MS);
      rope.x = building.x(REEL);
      rope.top = building.root.y;
      this.#hang(rope);
    }
    for (const [id, rope] of this.#ropes) {
      if (rope.seen === this.#pass) continue;
      rope.box.destroy({ children: true });
      this.#ropes.delete(id);
    }
  }

  /** x of the rope nearest to `x` at a height between the ground (0) and the back (1). */
  at(x: number, height: number): number {
    let nearest: Rope | null = null;
    for (const rope of this.#ropes.values()) {
      if (!nearest || Math.abs(rope.x - x) < Math.abs(nearest.x - x)) nearest = rope;
    }
    return nearest ? nearest.x + this.#bend(nearest, 1 - height) : x;
  }

  destroy(): void {
    this.#box.destroy({ children: true });
  }

  /** Sideways shift at `part` of the way down. */
  #bend(rope: Rope, part: number): number {
    const swing = this.#scene.calm ? 0 : Math.sin(this.#clock * 0.0016 + rope.x - part * 1.4) * 3.5;
    return Math.round((swing + this.#trail) * part * Math.sqrt(part));
  }

  #hang(rope: Rope): void {
    const full = CLEARANCE - rope.top;
    const length = rope.down * full;
    rope.box.visible = rope.down > 0;
    for (let i = 0; i < rope.tiles.length; i++) {
      const tile = rope.tiles[i]!;
      // The lowest tile hangs at the end of the rope, the rest follow upwards.
      const y = length - (i + 1) * TILE;
      tile.visible = y > -TILE;
      tile.position.set(rope.x + this.#bend(rope, Math.max(0, y + TILE / 2) / full), Math.round(rope.top + y));
    }
  }

  #add(id: number): Rope {
    const box = this.#box.addChild(new Container());
    const texture = this.#scene.textures.one(city.rope);
    const tiles = Array.from({ length: TILES }, () => {
      const tile = box.addChild(new Sprite(texture));
      tile.anchor.set(0.5, 0);
      return tile;
    });
    const rope = { box, tiles, down: 0, x: 0, top: 0, seen: 0 };
    this.#ropes.set(id, rope);
    return rope;
  }
}
