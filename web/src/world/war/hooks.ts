import { Container, Sprite, Texture } from 'pixi.js';
import { foes } from '../../assets/manifest';
import { approach } from '../life/rows';
import type { Moment, Scene } from '../scene';
import { put, Turned } from './turned';

/** Pixels of rope in one piece. Pieces only slide sideways, so the rope stays in the raster. */
const PIECE = 4;
const STRANDS = [0xc2a06c, 0x93704f] as const;
/** The free end hangs this far above the walking line. */
const CLEARANCE = 3;
/** The hook bites into the moss a little below the edge. */
const BITE = 5;
/** Without anybody who needs it a rope still hangs this long, then the hook slips. */
const IDLE_MS = 5000;
const SLIPS_MS = 620;
const GRAVITY = 520;
/** A hook leaves the hand in a bow this wide. */
const SWING = 13;

interface Rope {
  readonly box: Container;
  readonly hook: Sprite;
  readonly pieces: Sprite[];
  /** From the beast's centre. */
  x: number;
  /** Where a climber hangs, as part of the way down; 1 if nobody does. `strain` follows softly. */
  weight: number;
  strain: number;
  /** The hook is still on its way up. */
  flies: boolean;
  /** Milliseconds nobody has needed it. */
  idle: number;
  /** Milliseconds since it slipped, negative while it holds. */
  falling: number;
}

/** The ropes of the reavers: hooks in the edge of the back, swinging with the walk, taut above a climber. */
export class Hooks {
  readonly #scene: Scene;
  readonly #box = new Container();
  readonly #hook: Texture;
  readonly #flying: Turned;
  /** By the foe it belongs to. */
  readonly #ropes = new Map<number, Rope>();
  readonly #free: Rope[] = [];
  #clock = 0;
  #trail = 0;

  constructor(scene: Scene) {
    this.#scene = scene;
    this.#hook = scene.textures.one(foes.hook);
    this.#flying = new Turned(this.#hook);
    scene.layers.aboveTown.addChild(this.#box);
  }

  /** Every picture, before foes and shots tell what hangs and flies. */
  begin(moment: Moment): void {
    this.#clock = moment.clock;
    this.#trail = this.#scene.calm ? 0 : -moment.speed * 0.2;
    for (const rope of this.#ropes.values()) {
      rope.weight = 1;
      rope.flies = false;
    }
  }

  /**
   * A hook on its way up, with the rope behind it. Seen from the beast its
   * thrower falls back while it flies, so it goes up right above him.
   */
  fly(foe: number, handX: number, handY: number, y: number, clock: number): void {
    const up = (y - handY) / (this.#scene.back.surface(handX) - handY);
    const x = handX + SWING * Math.sin(Math.min(1, up) * Math.PI);
    const rope = this.#rope(foe, x);
    put(rope.hook, this.#flying.at(clock * 0.02));
    rope.hook.position.set(Math.round(x), Math.round(y));
    rope.x = handX;
    rope.flies = true;
    rope.idle = 0;
    // Slack behind the hook: it leaves the hand steeply and bends over.
    this.#lay(rope, y, handY, (part) => x + (handX - x) * part ** 1.7);
  }

  /** Somebody hangs in it at this part of the way up. Returns how far beside `x` the rope is there. */
  climb(foe: number, x: number, height: number): number {
    const rope = this.#rope(foe, x);
    rope.weight = 1 - height;
    rope.idle = 0;
    // The hook has bitten a step away from where he will come up.
    return this.#bend(rope, 1 - height) + (rope.x - x) * (1 - height);
  }

  /** Its owner is among the houses and wants to come back to it. */
  hold(foe: number): void {
    const rope = this.#ropes.get(foe);
    if (rope && rope.falling < 0) rope.idle = 0;
  }

  /** Draws what hangs. Call once all foes and shots of this picture are known. */
  settle(step: number): void {
    for (const [foe, rope] of this.#ropes) {
      rope.idle += step;
      if (rope.idle > IDLE_MS && rope.falling < 0) rope.falling = 0;
      if (rope.falling >= 0) rope.falling += step;
      if (rope.falling > SLIPS_MS) {
        rope.box.visible = false;
        this.#ropes.delete(foe);
        this.#free.push(rope);
      } else if (!rope.flies) {
        rope.strain = approach(rope.strain, rope.weight, step / 300);
        this.#hang(rope);
      }
    }
  }

  destroy(): void {
    this.#box.destroy({ children: true });
    this.#flying.destroy();
  }

  #hang(rope: Rope): void {
    const top = this.#scene.back.surface(rope.x) + BITE;
    const fallen = rope.falling < 0 ? 0 : (GRAVITY * (rope.falling / 1000) ** 2) / 2;
    put(rope.hook, this.#hook);
    rope.hook.position.set(Math.round(rope.x), Math.round(top + fallen));
    this.#lay(rope, top + fallen, -CLEARANCE, (part) => rope.x + this.#bend(rope, part));
  }

  /** Sideways shift at `part` of the way down. Above a climber it is pulled straight. */
  #bend(rope: Rope, part: number): number {
    const { strain } = rope;
    const swing = this.#scene.calm ? 0 : Math.sin(this.#clock * 0.0019 + rope.x * 0.7) * 4 + this.#trail;
    const taut = swing * strain * 0.9;
    if (part <= strain) return Math.round((taut * part) / Math.max(strain, 0.01));
    // Below him the loose end lags behind.
    const loose = part - strain;
    const lag = this.#scene.calm ? 0 : Math.sin(this.#clock * 0.0031 + rope.x - loose * 2.6) * 7 * loose;
    return Math.round(taut + (swing - taut) * loose + lag);
  }

  #lay(rope: Rope, top: number, bottom: number, at: (part: number) => number): void {
    const { pieces, box } = rope;
    const length = Math.max(0, bottom - top);
    const count = Math.ceil(length / PIECE);
    while (pieces.length < count) {
      const piece = box.addChildAt(new Sprite(Texture.WHITE), 0);
      piece.tint = STRANDS[pieces.length % 2]!;
      piece.scale.set(1, PIECE);
      pieces.push(piece);
    }
    for (let i = 0; i < pieces.length; i++) {
      const piece = pieces[i]!;
      piece.visible = i < count;
      if (i < count) piece.position.set(Math.round(at((i * PIECE) / length)), Math.round(top) + i * PIECE);
    }
  }

  #rope(foe: number, x: number): Rope {
    let rope = this.#ropes.get(foe);
    if (rope && rope.falling < 0) return rope;
    rope ??= this.#free.pop() ?? this.#make();
    rope.box.visible = true;
    rope.x = x;
    rope.weight = rope.strain = 1;
    rope.falling = -1;
    this.#ropes.set(foe, rope);
    return rope;
  }

  #make(): Rope {
    const box = this.#box.addChild(new Container());
    const hook = box.addChild(new Sprite(this.#hook));
    return { box, hook, pieces: [], x: 0, weight: 1, strain: 1, flies: false, idle: 0, falling: -1 };
  }
}
