import { Container, Sprite } from 'pixi.js';
import { red } from '../../assets/manifest';
import { approach } from '../math';
import { scatter } from '../life/rows';
import type { Town } from '../life/town';
import type { Scene } from '../scene';

const MOST = 7;
/** Milliseconds one of them needs to be put up or taken down. */
const RAISE_MS = 1400;
/** Rows it comes up out of the grass while it is put up. */
const DEEP = 14;

interface Totem {
  readonly sprite: Sprite;
  readonly x: number;
  readonly level: number;
  /** Its turn, 0..1: when the red has crept this far it is put up. */
  readonly turn: number;
}

/** Poles with skulls and ribs that appear one by one in the gaps between the houses. */
export class Totems {
  readonly #scene: Scene;
  readonly #town: Town;
  readonly #box = new Container();
  #totems: Totem[] = [];
  #layout = -1;

  constructor(scene: Scene, town: Town) {
    this.#scene = scene;
    this.#town = town;
    scene.layers.town.addChildAt(this.#box, 0);
  }

  update(crimson: number, step: number): void {
    if (crimson === 0 && this.#totems.every(({ sprite }) => !sprite.visible)) return;
    if (this.#layout !== this.#town.layout) this.#plant();
    const { back } = this.#scene;
    for (const { sprite, x, level, turn } of this.#totems) {
      sprite.alpha = approach(sprite.alpha, crimson > turn ? 1 : 0, step / RAISE_MS);
      sprite.visible = sprite.alpha > 0;
      const up = Math.round((1 - sprite.alpha) * DEEP);
      sprite.position.set(
        x + (level > 0 ? this.#town.deckShift : 0),
        (level > 0 ? this.#town.floor(x) : back.surface(x) + 1) + up,
      );
      sprite.skew.x = -Math.round((back.lag * sprite.height) / 100) / sprite.height;
    }
  }

  destroy(): void {
    this.#box.destroy({ children: true });
  }

  /** Looks for gaps anew whenever the town changes. Those that keep their place stay as they are. */
  #plant(): void {
    this.#layout = this.#town.layout;
    const before = this.#totems;
    this.#totems = this.#gaps().map(({ x, level }, i) => {
      const known = before.find((totem) => totem.x === x && totem.level === level);
      return known ?? { sprite: this.#add(x), x, level, turn: (i + 0.5) / MOST };
    });
    for (const totem of before) if (!this.#totems.includes(totem)) totem.sprite.destroy();
  }

  /** Edges of houses, where a pole can look out between two roofs. */
  #gaps(): { x: number; level: number }[] {
    const gaps = new Map<string, { x: number; level: number }>();
    for (const { kind, col, columns, level, finished } of this.#town.all()) {
      if (!finished || kind === 'deck') continue;
      for (const edge of [col, col + columns]) {
        const x = this.#town.left(edge);
        if (level === 0 || this.#town.floor(x) < this.#scene.back.surface(x))
          gaps.set(`${edge} ${level}`, { x, level });
      }
    }
    const order = ({ x, level }: { x: number; level: number }) => scatter(x, level + 5);
    const chosen: { x: number; level: number }[] = [];
    for (const gap of [...gaps.values()].sort((a, b) => order(a) - order(b))) {
      if (chosen.length === MOST) break;
      if (chosen.every(({ x, level }) => level !== gap.level || Math.abs(x - gap.x) > 40)) chosen.push(gap);
    }
    return chosen;
  }

  #add(x: number): Sprite {
    const kinds = this.#scene.textures.tag(red.totem, 'kind');
    const sprite = this.#box.addChild(new Sprite(kinds[Math.floor(scatter(x, 8) * kinds.length)]!));
    sprite.anchor.set(0.5, 1);
    sprite.alpha = 0;
    sprite.visible = false;
    return sprite;
  }
}
