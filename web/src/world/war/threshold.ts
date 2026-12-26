import { Container, Sprite, type Texture } from 'pixi.js';
import { foes } from '../../assets/manifest';
import { gateBefore } from '../land/valley';
import { clipOf, frameAt, type Clip } from '../life/clips';
import { scatter } from '../life/rows';
import type { Moment, Scene } from '../scene';
import { Candles, candlestick, heldAt } from './candles';
import { FOE_LOOKS } from './foe-looks';

/** So many of them, and units from one to the next: on the way, and where they stand in the end. */
const COUNT = 7;
const APART = { walking: 24, standing: 17 } as const;
/** They set out when the middle of the beast is this close to the gate, and the foremost comes so far beyond it. */
const SET_OUT = 40;
const FOREMOST = 70;
/** Units per second. */
const PACE = 44;
/** Milliseconds until the last of them has lit a candle, and how much light each of them gives, or together they would be a fire. */
const LIGHTS_MS = 2200;
const LIGHT = 0.4;

interface Walker {
  readonly box: Container;
  readonly body: Sprite;
  readonly stick: Sprite | null;
  readonly picture: number;
  readonly walk: Clip;
  readonly listen: Clip;
  /** Milliseconds this one has been standing there. */
  stands: number;
}

/**
 * At the gate of the Sunvale the Fallen City ends. Those who have looked for us
 * come as far as the threshold. There they stop, light their candles, and look
 * after us.
 */
export class Threshold {
  readonly #scene: Scene;
  readonly #box = new Container({ visible: false, sortableChildren: true });
  readonly #candles: Candles;
  readonly #stick: Texture;
  readonly #walkers: readonly Walker[];
  /** World positions of the gate and of the foremost when he set out, and the way he has come. */
  #gate = 0;
  #from = 0;
  #way = 0;

  constructor(scene: Scene) {
    this.#scene = scene;
    this.#stick = candlestick(scene.textures);
    scene.layers.front.addChild(this.#box);
    this.#candles = new Candles(scene);
    const pictures = [foes['hushed-0'], foes['hushed-1']];
    this.#walkers = Array.from({ length: COUNT }, (_, i) => {
      const picture = scatter(i, 5) < 0.5 ? 0 : 1;
      const box = this.#box.addChild(new Container());
      box.y = box.zIndex = 2 + Math.round(5 * scatter(i, 6));
      const body = box.addChild(new Sprite());
      const stick = FOE_LOOKS.hushed.candle![picture]!.drawn ? null : box.addChild(new Sprite(this.#stick));
      const [walk, listen] = ['walk', 'listen'].map((tag) => clipOf(scene.textures, pictures[picture]!, tag));
      return { box, body, stick, picture, walk: walk!, listen: listen!, stands: 0 };
    });
  }

  /** `awake`: some of them still look for us. */
  update(moment: Moment, step: number, awake: boolean): void {
    const { beastX, goal } = moment;
    const { left, right } = this.#scene;
    const gate = goal === null ? Infinity : gateBefore(goal);
    if (!this.#box.visible && awake && Math.abs(beastX - gate) < SET_OUT) this.#setOut(gate, beastX + left - 20);
    if (!this.#box.visible) return;
    this.#way += (PACE * step) / 1000;
    this.#walkers.forEach((walker, i) => this.#show(walker, i, moment, step));
    this.#candles.settle();
    // Out of sight, wherever we go from here.
    this.#box.visible = this.#gate + FOREMOST - beastX > left - 40 && this.#from - beastX < right;
  }

  destroy(): void {
    this.#box.destroy({ children: true });
    this.#stick.destroy();
    this.#candles.destroy();
  }

  /** They come after us, from beyond the edge of the picture. */
  #setOut(gate: number, from: number): void {
    [this.#gate, this.#from, this.#way] = [gate, from, 0];
    for (const walker of this.#walkers) walker.stands = 0;
    this.#box.visible = true;
  }

  #show(walker: Walker, i: number, { clock }: Moment, step: number): void {
    const { box, body, stick, picture, walk, listen } = walker;
    const look = FOE_LOOKS.hushed;
    const goes = this.#from - i * APART.walking + this.#way;
    const x = Math.min(goes, this.#gate + FOREMOST - i * APART.standing);
    if (x < goes) walker.stands += step;
    const there = walker.stands > 0;
    const pace = Math.floor((this.#way + 9 * i) / look.stride) % walk.frames.length;
    const texture = there ? frameAt(listen, clock + 700 * i) : walk.frames[pace]!;
    body.texture = texture;
    body.anchor.copyFrom(texture.defaultAnchor!);
    box.x = this.#scene.groundX(x);
    const tag = there ? 'listen' : 'walk';
    const holder = { dreams: false, tag, look, id: i, picture, direction: 1, step: there ? 0 : pace, inside: 0 };
    if (stick) stick.position.copyFrom(heldAt(holder));
    if (walker.stands > LIGHTS_MS * scatter(i, 7)) this.#candles.light(holder, box, clock, LIGHT);
  }
}
