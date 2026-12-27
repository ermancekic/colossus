import { Container, Sprite, Texture } from 'pixi.js';
import type { Scene } from '../scene';
import { between } from './rows';

/** How a kind of small flying thing looks and moves. Speeds in units per second. */
export interface ParticleKind {
  readonly frames: readonly Texture[];
  /** `span`: frames follow the age. `loop`: every 120 ms. `pick`: one frame at random. */
  readonly play: 'span' | 'loop' | 'pick';
  /** Milliseconds, each one lives up to a quarter longer or shorter. */
  readonly life: number;
  readonly gravity: number;
  /** Part of the speed that is lost within a second. */
  readonly drag: number;
  /** Sideways swing, as of a falling leaf. */
  readonly flutter: number;
  /** Quarter turns per second, whole quarters only so that pixels stay square. */
  readonly spin: number;
  /** Stops here and lies still, `Infinity` falls on forever. At sea it never gets there. */
  readonly floor: number;
  /** Stays on top of the water. Everything else is gone once it falls in. */
  readonly floats?: boolean;
  /** Thins out all along instead of fading at the end. */
  readonly thins?: boolean;
  /** The part of the wind that carries it along. */
  readonly light?: number;
  /** Moves along with the beast instead of staying in the land. */
  readonly follows: boolean;
}

export interface Particle {
  readonly sprite: Sprite;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface Slot extends Particle {
  kind: ParticleKind;
  age: number;
  life: number;
  turn: number;
  spin: number;
}

/** A drop of the sea on its way up, and down again. */
const DROP: ParticleKind = {
  frames: [Texture.WHITE],
  play: 'span',
  life: 1600,
  gravity: 300,
  drag: 0.2,
  flutter: 0,
  spin: 0,
  floor: 0,
  follows: false,
};
const WATER = [0xebf7f5, 0x9ed0cf, 0xebf7f5, 0x5f9fae] as const;

/** Units per second at which a full wind carries what weighs nothing. */
const CARRIES = 300;
/** Units beyond the left edge of the picture at which something is gone for good. */
const BEYOND = 60;
const LOOP_MS = 120;
/** Fades during this last part of its life. */
const FADE = 0.25;

/** A fixed number of sprites that are used over and over. When all are busy, new ones are dropped. */
export class Particles {
  readonly #scene: Scene;
  readonly #box = new Container({ isRenderGroup: true });
  readonly #busy: Slot[] = [];
  readonly #free: Slot[] = [];
  readonly #capacity: number;
  #beastX = 0;

  /** The parent must be one of the layers that are drawn directly. */
  constructor(scene: Scene, parent: Container, capacity: number) {
    this.#scene = scene;
    this.#capacity = capacity;
    parent.addChild(this.#box);
  }

  /** `x` counts from the beast's centre, also for kinds that stay in the land. */
  emit(kind: ParticleKind, x: number, y: number, vx: number, vy: number): Particle | null {
    const slot = this.#free.pop() ?? this.#grow();
    if (!slot) return null;
    slot.kind = kind;
    slot.x = kind.follows ? x : x + this.#beastX;
    slot.y = y;
    slot.vx = vx;
    slot.vy = vy;
    slot.age = 0;
    slot.life = kind.life * (0.75 + Math.random() * 0.5);
    slot.turn = kind.spin ? Math.floor(Math.random() * 4) : 0;
    slot.spin = Math.random() < 0.5 ? -kind.spin : kind.spin;
    const { sprite } = slot;
    const texture = kind.frames[kind.play === 'pick' ? Math.floor(Math.random() * kind.frames.length) : 0]!;
    sprite.texture = texture;
    sprite.anchor.copyFrom(texture.defaultAnchor ?? { x: 0, y: 0 });
    sprite.scale.set(1);
    sprite.tint = 0xffffff;
    sprite.alpha = 1;
    sprite.visible = true;
    this.#busy.push(slot);
    this.#draw(slot);
    return slot;
  }

  update(milliseconds: number, beastX: number): void {
    this.#beastX = beastX;
    const seconds = milliseconds / 1000;
    for (let i = this.#busy.length - 1; i >= 0; i--) {
      const slot = this.#busy[i]!;
      slot.age += milliseconds;
      // Whatever is blown out of the picture makes room for the next.
      const gone = slot.age >= slot.life || slot.sprite.x < this.#scene.left - BEYOND;
      if (gone || !this.#move(slot, seconds, slot.kind.follows ? 0 : beastX)) {
        slot.sprite.visible = false;
        this.#busy[i] = this.#busy[this.#busy.length - 1]!;
        this.#busy.pop();
        this.#free.push(slot);
        continue;
      }
      this.#draw(slot);
    }
  }

  /** Water thrown up from the surface around `x`, `power` in units per second. `along`: how fast it is driven away with it. */
  spray(x: number, width: number, count: number, power: number, along = 0): void {
    for (let i = 0; i < count; i++) {
      const side = between(-0.5, 0.5);
      const at = x + side * width;
      const vx = side * power * 1.2 + along * between(0.4, 1);
      const drop = this.emit(DROP, at, -this.#scene.water.surface(at) - 1, vx, -power * between(0.3, 1));
      if (!drop) return;
      drop.sprite.tint = WATER[i % WATER.length]!;
      drop.sprite.scale.set(i % 7 === 0 ? 3 : 1 + (i % 2));
    }
  }

  /** False once it has fallen into the water. `origin`: what its place counts from. */
  #move(slot: Slot, seconds: number, origin: number): boolean {
    const { kind } = slot;
    const { water, weather } = this.#scene;
    const sea = kind.floor !== Infinity && water.wet(slot.x - origin);
    const floor = sea ? -water.surface(slot.x - origin) : kind.floor;
    if (slot.y < floor || slot.vy < 0) {
      const keep = Math.max(0, 1 - kind.drag * seconds);
      slot.vx *= keep;
      slot.vy = slot.vy * keep + kind.gravity * seconds;
      // No two leaves weigh the same, or a gust would push them before it in a row.
      const carried = CARRIES * (kind.light ?? 0) * ((2 * slot.life) / kind.life - 1);
      const wind = carried && carried * weather.blows(slot.x - origin);
      slot.x += (slot.vx + wind + Math.sin(slot.age * 0.004 + slot.life) * kind.flutter) * seconds;
      slot.y += slot.vy * seconds;
      slot.turn += slot.spin * seconds;
    }
    if (slot.y < floor || slot.vy < 0) return true;
    slot.y = floor;
    return !sea || !!kind.floats;
  }

  destroy(): void {
    this.#box.destroy({ children: true });
  }

  #grow(): Slot | undefined {
    if (this.#busy.length >= this.#capacity) return undefined;
    const sprite = this.#box.addChild(new Sprite());
    return { sprite, x: 0, y: 0, vx: 0, vy: 0, kind: undefined!, age: 0, life: 0, turn: 0, spin: 0 };
  }

  #draw(slot: Slot): void {
    const { sprite, kind } = slot;
    const { zoom } = this.#scene;
    const part = slot.age / slot.life;
    sprite.x = kind.follows ? Math.round(slot.x * zoom) / zoom : this.#scene.groundX(slot.x);
    sprite.y = Math.round(slot.y * zoom) / zoom;
    if (kind.play === 'span') sprite.texture = kind.frames[Math.floor(part * kind.frames.length)]!;
    else if (kind.play === 'loop') sprite.texture = kind.frames[Math.floor(slot.age / LOOP_MS) % kind.frames.length]!;
    if (kind.spin) sprite.rotation = (Math.floor(slot.turn) * Math.PI) / 2;
    else sprite.rotation = 0;
    if (kind.thins) sprite.alpha = 1 - part * part;
    else sprite.alpha = part > 1 - FADE ? (1 - part) / FADE : 1;
  }
}
