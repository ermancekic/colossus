import { Container, Sprite, Texture } from 'pixi.js';
import { onGround } from '../camera';

const POOL = 28;
/** Below this speed the ground is not shaken hard enough. */
const FAST = 25;
const GRAVITY = 230;
/** Milliseconds a stone lies there after its last hop before it is one of many again. */
const REST_MS = 1400;
const TINTS = [0x8a7568, 0x6d5a58, 0xaebabb, 0xc2a06c];

interface Pebble {
  readonly sprite: Sprite;
  /** World position and height in screen direction, with speeds in units per second. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  floor: number;
  hops: number;
  rest: number;
}

/** Small stones that hop when a foot comes down in a hurry. */
export class Pebbles {
  readonly view = new Container();
  readonly #pebbles: readonly Pebble[];
  #next = 0;

  constructor() {
    this.#pebbles = Array.from({ length: POOL }, (_, i) => {
      const sprite = new Sprite({ texture: Texture.WHITE, tint: TINTS[i % TINTS.length]!, visible: false });
      sprite.setSize(i % 3 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
      this.view.addChild(sprite);
      return { sprite, x: 0, y: 0, vx: 0, vy: 0, floor: 0, hops: 0, rest: 0 };
    });
  }

  step(x: number, y: number, speed: number): void {
    if (speed < FAST) return;
    const count = 4 + Math.round((speed - FAST) / 3);
    for (let i = 0; i < count; i++) {
      const pebble = this.#pebbles[this.#next]!;
      this.#next = (this.#next + 1) % POOL;
      const side = Math.random() * 2 - 1;
      pebble.x = x + side * 34;
      pebble.floor = y + 2 + Math.random() * 9;
      pebble.y = pebble.floor;
      pebble.vx = side * 22;
      pebble.vy = -(34 + Math.random() * 44);
      pebble.hops = 2;
      pebble.rest = REST_MS;
      pebble.sprite.visible = true;
    }
  }

  update(beastX: number, ms: number, zoom: number): void {
    const seconds = ms / 1000;
    for (const pebble of this.#pebbles) {
      if (!pebble.sprite.visible) continue;
      if (pebble.hops > 0) {
        pebble.vy += GRAVITY * seconds;
        pebble.x += pebble.vx * seconds;
        pebble.y += pebble.vy * seconds;
        if (pebble.y >= pebble.floor) {
          pebble.y = pebble.floor;
          pebble.vy *= -0.4;
          pebble.vx *= 0.5;
          pebble.hops--;
        }
      } else {
        pebble.rest -= ms;
        pebble.sprite.visible = pebble.rest > 0;
      }
      pebble.sprite.position.set(onGround(pebble.x, beastX, zoom), Math.round(pebble.y * zoom) / zoom);
    }
  }
}
