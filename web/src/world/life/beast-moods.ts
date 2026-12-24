import { Sprite, type Texture } from 'pixi.js';
import { ui } from '../../assets/manifest';
import { Head } from '../../generated/layout';
import { BEAST_MOTION, WISH, type Wish } from '../../generated/types';
import type { Moment, Scene } from '../scene';
import type { Effects } from './effects';
import { approach } from './rows';

const BRISTLING = BEAST_MOTION.indexOf('bristling');
const DEAD = BEAST_MOTION.indexOf('dead');

const WISH_ICONS: Record<Wish, string> = { rest: 'rest', snack: 'food', scratch: 'scratch' };
/** Middle of the forehead, counted from the nose. */
const FOREHEAD = { x: -52, y: -62 };

/** What rises from the beast's head: its wish, anger marks and breath in the cold. */
export class BeastMoods {
  readonly #scene: Scene;
  readonly #effects: Effects;
  readonly #wish = new Sprite();
  readonly #wishes: readonly Texture[];
  /** How far the wish has popped up, 0..1. */
  #wishing = 0;
  #sinceAnger = 0;
  #sinceBreath = 0;

  constructor(scene: Scene, effects: Effects) {
    this.#scene = scene;
    this.#effects = effects;
    this.#wishes = WISH.map((wish) => scene.textures.tag(ui.iconsGame, WISH_ICONS[wish])[0]!);
    this.#wish.anchor.set(0.5);
    scene.layers.air.addChild(this.#wish);
  }

  update({ frame: { current }, clock }: Moment, step: number): void {
    const motion = current[Head.Motion]!;
    this.#showWish(motion === DEAD ? 0 : current[Head.Wish]!, clock, step);
    if (motion === DEAD) return;
    const { nose } = this.#scene.beast;

    const angry = motion === BRISTLING ? 380 : current[Head.Anger]! > 600 ? 2400 : Infinity;
    this.#sinceAnger += step;
    if (this.#sinceAnger > angry) {
      this.#sinceAnger = 0;
      this.#effects.anger(nose.x + FOREHEAD.x, nose.y + FOREHEAD.y - 6);
    }

    // Tired beasts breathe harder.
    const pause = 2200 + current[Head.Stamina]! * 1.4;
    this.#sinceBreath += step;
    if (this.#sinceBreath > pause && (current[Head.Cold]! > 80 || motion === BRISTLING)) {
      this.#sinceBreath = 0;
      this.#effects.breath(nose.x, nose.y);
    }
  }

  destroy(): void {
    this.#wish.destroy();
  }

  /** `wish`: 0 none, 1 + `Wish`. */
  #showWish(wish: number, clock: number, step: number): void {
    this.#wishing = approach(this.#wishing, wish > 0 ? 1 : 0, step / 220);
    this.#wish.visible = this.#wishing > 0;
    if (!this.#wish.visible) return;
    if (wish > 0) this.#wish.texture = this.#wishes[wish - 1]!;
    const { nose } = this.#scene.beast;
    const { zoom } = this.#scene;
    const bob = Math.round(Math.sin(clock * 0.0035) * 2);
    this.#wish.position.set(
      Math.round((nose.x + FOREHEAD.x) * zoom) / zoom,
      Math.round((nose.y + FOREHEAD.y - 14 * this.#wishing) * zoom) / zoom + bob,
    );
    this.#wish.alpha = this.#wishing;
  }
}
