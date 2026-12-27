import { Container, Sprite, type Texture } from 'pixi.js';
import { peopleExtras } from '../../assets/manifest';
import { GOOD, type Good } from '../../generated/types';
import type { Scene } from '../scene';
import { Words } from '../words';

const LIFE_MS = 1900;
const RISE = 30;
/** Distance of two arrivals on top of each other. */
const LINE = 13;

interface Arrival {
  readonly box: Container;
  readonly icon: Sprite;
  readonly amount: Sprite;
  x: number;
  y: number;
  age: number;
}

/** What has just been put into a store rises above it as picture and number. */
export class Arrivals {
  readonly #scene: Scene;
  readonly #box = new Container();
  readonly #icons: readonly Texture[];
  readonly #words = new Words();
  readonly #busy: Arrival[] = [];
  readonly #free: Arrival[] = [];

  constructor(scene: Scene) {
    this.#scene = scene;
    this.#icons = GOOD.map((good) => scene.textures.tag(peopleExtras.load, good)[0]!);
    scene.layers.signs.addChild(this.#box);
  }

  show(good: Good, amount: number, x: number, y: number): void {
    const arrival = this.#free.pop() ?? this.#create();
    arrival.icon.texture = this.#icons[GOOD.indexOf(good)]!;
    arrival.amount.texture = this.#words.write(`+${amount}`);
    // Deliveries right after one another stack up instead of covering each other.
    const below = this.#busy.filter((other) => Math.abs(other.x - x) < 26 && other.age < 600).length;
    arrival.x = Math.round(x);
    arrival.y = y - below * LINE;
    arrival.age = 0;
    arrival.box.visible = true;
    this.#busy.push(arrival);
  }

  update(step: number): void {
    const { zoom } = this.#scene;
    for (let i = this.#busy.length - 1; i >= 0; i--) {
      const arrival = this.#busy[i]!;
      arrival.age += step;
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
    this.#words.destroy();
  }

  #create(): Arrival {
    const box = this.#box.addChild(new Container());
    const icon = box.addChild(new Sprite());
    icon.anchor.set(1, 0.5);
    icon.position.x = -1;
    const amount = box.addChild(new Sprite());
    amount.position.set(1, -7);
    return { box, icon, amount, x: 0, y: 0, age: 0 };
  }
}
