/** What the Shallow Sea leaves us and takes from us: the mark before each deep, our goods that drift away, and a very good chair. */
import { Container, Sprite, Texture } from 'pixi.js';
import { city, fx, tide } from '../../assets/manifest';
import { Head, MARKSLOT_STRIDE, MarkSlot } from '../../generated/layout';
import { MARK_KIND } from '../../generated/types';
import { tints } from '../land/dusk';
import { approach, clamp, lerp } from '../math';
import type { Moment, Scene } from '../scene';
import { clipOf, frameAt, type Clip } from './clips';
import { scatter } from './rows';
import type { Town } from './town';

const DEEP = MARK_KIND.indexOf('deep');
/** Rows of the pole: where the water stands, where the ring hangs as long as we are light enough, and where it does if we are far too heavy. */
const POLE = { water: 109, light: 94, heavy: 42, from: 16, top: 112 } as const;
/** Permille too heavy at which the ring is all the way up, and rows it moves in a second. */
const FAR_TOO_HEAVY = 260;
const RISES = 26;
/** The pole is crooked: its middle for the rows from here down. */
const MIDDLE = [
  [94, 14],
  [80, 15],
  [66, 16],
  [52, 17],
  [0, 18],
] as const;
/** What drifts away after a wave: pieces at most, units per second against our way, and milliseconds until it is out of sight. */
const LOST = { most: 7, speed: 46, ms: 9_000 } as const;
/** Pictures of `fx/flotsam` for wood, stone, food and herbs, and our own pennant. */
const PIECES = [0, 1, 2, 4] as const;
const PENNANT = 5;
/** Where the chair stands, units from the middle of the hearth. */
const CHAIR = -46;

interface Pole {
  readonly root: Container;
  readonly ring: Container;
  row: number;
  seen: number;
}

interface Piece {
  readonly sprite: Sprite;
  x: number;
  readonly speed: number;
  age: number;
}

export class Tides {
  readonly #scene: Scene;
  readonly #town: Town;
  readonly #box = new Container();
  readonly #drift = new Container();
  /** By the world position of their deep. */
  readonly #poles = new Map<number, Pole>();
  readonly #lost: Piece[] = [];
  readonly #chair = new Sprite({ visible: false, label: 'chair' });
  readonly #sits: Clip;
  #pass = 0;

  constructor(scene: Scene, { town }: { town: Town }) {
    this.#scene = scene;
    this.#town = town;
    this.#sits = clipOf(scene.textures, city.goodChair, 'sit');
    scene.layers.behind.addChildAt(this.#box, 0);
    scene.layers.front.addChildAt(this.#drift, 0);
    scene.layers.town.addChildAt(this.#chair, 0);
    this.#chair.anchor.set(0.5, 1);
  }

  /** A wave has taken this from us. */
  take(goods: readonly number[], shipped: boolean): void {
    const all = goods.reduce((sum, amount) => sum + amount, 0);
    const frames = this.#scene.textures.tag(fx.flotsam, 'thing');
    for (let i = 0; i < Math.min(LOST.most, Math.ceil(all / 2)); i++) {
      // Each good in proportion to what has gone.
      let left = ((i + 0.5) * all) / Math.min(LOST.most, Math.ceil(all / 2));
      const good = goods.findIndex((amount) => (left -= amount) <= 0);
      this.#float(frames[i === 0 && shipped ? PENNANT : PIECES[Math.max(0, good)]!]!, -150 + 46 * i);
    }
  }

  update(moment: Moment, step: number): void {
    this.#mark(moment, step);
    this.#wash(step, moment.speed);
    this.#sit(moment);
  }

  destroy(): void {
    this.#box.destroy({ children: true });
    this.#drift.destroy({ children: true });
    if (!this.#chair.destroyed) this.#chair.destroy();
  }

  /** The ring shows how high the water will come up to us with all that we carry. */
  #mark({ frame: { current }, beastX }: Moment, step: number): void {
    const { water, textures, left, right } = this.#scene;
    this.#pass++;
    this.#box.tint = tints.wayside;
    const first = current[Head.MarksAt]!;
    for (let i = 0; i < current[Head.MarksLen]!; i++) {
      const row = first + i * MARKSLOT_STRIDE;
      if (current[row + MarkSlot.Kind] !== DEEP) continue;
      const at = current[row + MarkSlot.X]!;
      let pole = this.#poles.get(at);
      if (!pole) {
        const root = this.#box.addChild(new Container());
        const post = new Sprite(textures.one(tide.gauge));
        post.anchor.set(0);
        post.position.set(-POLE.from, -POLE.top);
        const ring = new Container();
        const rim = new Sprite({ texture: Texture.WHITE, tint: 0x45232f });
        const band = new Sprite({ texture: Texture.WHITE, tint: 0xe8785a });
        rim.setSize(15, 5);
        rim.position.set(-7, -2);
        band.setSize(13, 3);
        band.position.set(-6, -1);
        ring.addChild(rim, band);
        root.addChild(post, ring);
        pole = { root, ring, row: POLE.light, seen: 0 };
        this.#poles.set(at, pole);
      }
      pole.seen = this.#pass;
      const x = (at - current[row + MarkSlot.Width]! / 2) / 1000;
      const away = x - beastX;
      pole.root.visible = away > left - 40 && away < right + 40;
      const heavy = clamp(current[row + MarkSlot.Over]! / FAR_TOO_HEAVY, 0, 1);
      pole.row = approach(pole.row, lerp(POLE.light, POLE.heavy, heavy), (RISES * step) / 1000);
      if (!pole.root.visible) continue;
      const line = Math.round(pole.row);
      const [, middle] = MIDDLE.find(([from]) => line >= from)!;
      pole.ring.position.set(middle - POLE.from, line - POLE.top);
      pole.root.position.set(this.#scene.groundX(x), POLE.top - POLE.water - water.surface(away, true));
    }
    for (const [at, pole] of this.#poles) {
      if (pole.seen === this.#pass) continue;
      pole.root.destroy({ children: true });
      this.#poles.delete(at);
    }
  }

  #float(texture: Texture, x: number): void {
    const sprite = this.#drift.addChild(new Sprite(texture));
    sprite.anchor.set(12 / 24, 11 / 16);
    this.#lost.push({ sprite, x, speed: LOST.speed * (0.7 + 0.6 * scatter(this.#lost.length + x)), age: 0 });
  }

  /** It bobs beside us for a moment, and then it is behind us. */
  #wash(step: number, speed: number): void {
    for (const piece of this.#lost) {
      piece.age += step;
      piece.x -= ((piece.speed + speed) * step) / 1000;
      const { sprite, x, age } = piece;
      sprite.position.set(Math.round(x), 2 - this.#scene.water.surface(x));
      sprite.alpha = Math.min(1, (LOST.ms - age) / 900);
      sprite.tint = tints.wayside;
      if (age >= LOST.ms || !this.#scene.water.wet(x)) sprite.destroy();
    }
    for (let i = this.#lost.length - 1; i >= 0; i--) if (this.#lost[i]!.sprite.destroyed) this.#lost.splice(i, 1);
  }

  /** The old woman carves, and the dog wears somebody's hat. */
  #sit({ frame: { current }, clock }: Moment): void {
    const there = current[Head.Chair]!;
    this.#chair.visible = there > 0;
    if (there === 0) return;
    const hearth = [...this.#town.all()].find(({ kind }) => kind === 'hearth');
    if (!hearth) return;
    const x = hearth.root.x + CHAIR;
    this.#chair.texture = there > 1 ? frameAt(this.#sits, clock) : this.#scene.textures.tag(city.goodChair, 'idle')[0]!;
    this.#chair.position.set(Math.round(x), Math.round(this.#scene.back.surface(x)) + 1);
  }
}
