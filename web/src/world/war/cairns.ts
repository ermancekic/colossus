import { Container, Sprite, type Texture } from 'pixi.js';
import { fx, war } from '../../assets/manifest';
import { CairnSlot, CAIRNSLOT_STRIDE } from '../../generated/layout';
import type { Moment, Scene } from '../scene';
import type { Bursts } from './bursts';
import type { Glow } from './glow';
import type { Shock } from './shock';
import { Views } from './views';

const CANDLE = 0xffc46a;
/** Where the lantern burns, above the foot of the stones. */
const FLAME = 13;
/** One look more than there are kinds: our blanket lies on it, so far above the foot. */
const BLANKET_UP = 15;
/** Stone upon stone, then the light. */
const RAISED_MS = 1400;
const LIT_MS = 3200;
/** Sparks that rise from a fresh grave, one after the other. */
const MOTES = 9;
const MOTE_MS = 420;

interface Cairn {
  readonly sprite: Sprite;
  /** Milliseconds since it was raised, `Infinity` if it stood there already. */
  age: number;
  motes: number;
  seen: number;
}

/** A light on a board goes along with us for a while, units per second and units in all, and burns so high. */
const DRIFT = { speed: 13, far: 260, flame: 5 } as const;

/** Graves by the wayside. Each has a light that stays behind and gets smaller. On the water it is a light on a board. */
export class Cairns {
  readonly #scene: Scene;
  readonly #glow: Glow;
  readonly #bursts: Bursts;
  readonly #shock: Shock;
  readonly #box = new Container();
  readonly #kinds: readonly Texture[];
  readonly #boards: readonly Texture[];
  readonly #views: Views<Cairn>;
  #fresh = false;

  constructor(scene: Scene, parts: { glow: Glow; bursts: Bursts; shock: Shock }) {
    this.#scene = scene;
    this.#glow = parts.glow;
    this.#bursts = parts.bursts;
    this.#shock = parts.shock;
    this.#kinds = scene.textures.tag(war.cairn, 'kind');
    this.#boards = scene.textures.tag(fx.lanternBoard, 'drift');
    scene.layers.front.addChild(this.#box);
    this.#views = new Views(
      { at: 'CairnsAt', count: 'CairnsLen', stride: CAIRNSLOT_STRIDE },
      (buffer, row) => {
        const look = buffer[row + CairnSlot.Look]!;
        const sprite = this.#box.addChild(new Sprite(this.#kinds[look % this.#kinds.length]));
        if (look >= this.#kinds.length) {
          const blanket = sprite.addChild(new Sprite(scene.textures.one(fx.blanket)));
          blanket.anchor.set(0.5, 1);
          blanket.y = -BLANKET_UP;
        }
        const age = this.#fresh ? 0 : Infinity;
        return { sprite, age, motes: 0, seen: 0 };
      },
      ({ sprite }) => sprite.destroy(),
    );
  }

  update(moment: Moment, step: number): void {
    const { current } = moment.frame;
    this.#views.update(moment.frame, (cairn, row) => {
      const { sprite } = cairn;
      const lies = current[row + CairnSlot.X]! / 1000;
      cairn.age += step;
      if (this.#scene.water.wet(lies - moment.beastX)) return this.#drift(cairn, lies, moment);
      const x = lies;
      const at = x - moment.beastX;
      const raised = Math.min(1, cairn.age / RAISED_MS);
      sprite.alpha = Math.min(1, raised * 2);
      sprite.position.set(
        this.#scene.groundX(x),
        5 + Math.round((1 - raised) * 6) - Math.round(this.#shock.lift(at) * 0.4),
      );
      const lit = Math.min(1, Math.max(0, cairn.age - RAISED_MS) / LIT_MS);
      if (lit <= 0) return;
      const flicker = 0.85 + 0.1 * Math.sin(moment.clock * 0.007 + x) + 0.05 * Math.sin(moment.clock * 0.023);
      this.#glow.shine(at, 5 - FLAME, 40, CANDLE, 0.75 * lit * flicker);
      if (cairn.age === Infinity || cairn.motes >= MOTES || cairn.age < RAISED_MS + cairn.motes * MOTE_MS) return;
      cairn.motes++;
      this.#bursts.embers(at, 2 - FLAME, 8, 1);
    });
    // Whatever is there in the first picture has been there before.
    this.#fresh = true;
  }

  /** Whoever we have given to the sea goes beside us once more, with a light. */
  #drift({ sprite, age }: Cairn, lies: number, { beastX, clock }: Moment): void {
    const far = Number.isFinite(age) ? Math.min(DRIFT.far, (age / 1000) * DRIFT.speed) : DRIFT.far;
    const x = lies + far;
    const at = x - beastX;
    sprite.texture = this.#boards[this.#scene.calm ? 0 : Math.floor(clock / 460) % this.#boards.length]!;
    sprite.anchor.set(7 / 14, 10 / 12);
    sprite.alpha = 1;
    const y = 3 - this.#scene.water.surface(at);
    sprite.position.set(this.#scene.groundX(x), y);
    this.#glow.shine(at, y - DRIFT.flame, 34, CANDLE, 0.7 + 0.1 * Math.sin(clock * 0.007 + lies));
  }

  destroy(): void {
    this.#box.destroy({ children: true });
  }
}
