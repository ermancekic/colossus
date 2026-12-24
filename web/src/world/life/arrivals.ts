import { BitmapText, Container, Sprite, type Texture } from 'pixi.js';
import { peopleExtras } from '../../assets/manifest';
import { GOOD, type Good } from '../../generated/types';
import type { Moment, Scene } from '../scene';

/** The pixel font of the interface at the size it is drawn in. */
const FONT = { family: 'Colossus Pixel', size: 12 } as const;
const LIFE_MS = 1900;
const RISE = 30;
const INK = 0x231a2b;
const PAPER = 0xfff8e1;

interface Arrival {
  readonly box: Container;
  readonly icon: Sprite;
  readonly amount: BitmapText;
  x: number;
  y: number;
  age: number;
}

/** What has just been put into a store rises above it as picture and number. */
export class Arrivals {
  readonly #scene: Scene;
  readonly #box = new Container();
  readonly #icons: Record<Good, Texture>;
  readonly #busy: Arrival[] = [];
  readonly #free: Arrival[] = [];
  #ready = false;

  constructor(scene: Scene) {
    this.#scene = scene;
    this.#icons = Object.fromEntries(
      GOOD.map((good) => [good, scene.textures.tag(peopleExtras.load, good)[0]!]),
    ) as Record<Good, Texture>;
    scene.layers.air.addChild(this.#box);
    // Letters are drawn once, so the font must have arrived before the first number.
    void document.fonts.load(`${FONT.size}px "${FONT.family}"`, '+0').then(() => (this.#ready = true));
  }

  show(good: Good, amount: number, x: number, y: number): void {
    if (!this.#ready) return;
    const arrival = this.#free.pop() ?? this.#create();
    arrival.icon.texture = this.#icons[good];
    arrival.amount.text = `+${amount}`;
    arrival.x = x;
    // Deliveries right after one another stack up instead of covering each other.
    const above = this.#busy.filter((other) => Math.abs(other.x - x) < 24 && other.age < 500).length;
    arrival.y = y - above * 11;
    arrival.age = 0;
    arrival.box.visible = true;
    this.#busy.push(arrival);
  }

  update(moment: Moment, step: number): void {
    const { zoom } = this.#scene;
    for (let i = this.#busy.length - 1; i >= 0; i--) {
      const arrival = this.#busy[i]!;
      arrival.age += moment.dt > 0 ? step : 0;
      const part = arrival.age / LIFE_MS;
      if (part >= 1) {
        arrival.box.visible = false;
        this.#busy.splice(i, 1);
        this.#free.push(arrival);
        continue;
      }
      const risen = 1 - (1 - part) ** 3;
      arrival.box.position.set(arrival.x, Math.round((arrival.y - risen * RISE) * zoom) / zoom);
      arrival.box.alpha = Math.min(1, (1 - part) * 3);
    }
  }

  destroy(): void {
    this.#box.destroy({ children: true });
  }

  #create(): Arrival {
    const box = this.#box.addChild(new Container());
    const icon = box.addChild(new Sprite());
    icon.anchor.set(0.5);
    icon.position.set(-7, 0);
    const amount = box.addChild(
      new BitmapText({
        text: '',
        style: {
          fontFamily: FONT.family,
          fontSize: FONT.size,
          fill: PAPER,
          stroke: { color: INK, width: 2 },
        },
      }),
    );
    amount.position.set(0, -7);
    return { box, icon, amount, x: 0, y: 0, age: 0 };
  }
}
