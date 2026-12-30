import { Container, Sprite, type Texture } from 'pixi.js';
import { peopleExtras, ui, type IconName } from '../../assets/manifest';
import { Head } from '../../generated/layout';
import { BEAST_MOTION, WISH, type Command, type Wish } from '../../generated/types';
import type { Moment, Scene } from '../scene';
import { iconOf } from './clips';
import type { Effects } from './effects';
import { approach } from '../math';

const BRISTLING = BEAST_MOTION.indexOf('bristling');
const DEAD = BEAST_MOTION.indexOf('dead');

const WISH_ICONS: Record<Wish, IconName> = {
  rest: 'rest',
  snack: 'food',
  scratch: 'scratch',
  stroll: 'slow',
  horn: 'horn',
};
/** What fulfills a wish. */
const GRANTS: Record<Wish, Command> = {
  rest: { do: 'set_pace', pace: 'rest' },
  snack: { do: 'feed' },
  scratch: { do: 'pet' },
  stroll: { do: 'set_pace', pace: 'slow' },
  horn: { do: 'recall' },
};
/** Around the middle of the token a click still counts. */
const GRASP = 14;
/** It lights up under the mouse. */
const RESTING = 0xe4dcd6;
/** Top of the head: this part of the way from the nose to the horn, and as far again across it. */
const CROWN = { along: 0.9, across: 0.78 };

/** Its dreams come and go like those over our tents: milliseconds from one to the next, and how long they stay. */
const DREAMS = { every: 5200, lasts: 3400 } as const;

/** What rises from the beast's head: its wish, anger marks, breath in the cold and what it dreams at night. */
export class BeastMoods {
  readonly #scene: Scene;
  readonly #effects: Effects;
  /** A wooden token with a picture of what it wants. */
  readonly #wish = new Container();
  readonly #board: Sprite;
  readonly #picture = new Sprite();
  readonly #wishes: readonly Texture[];
  readonly #dream: Sprite;
  /** Top of the head right now, wherever the beast turns it. */
  readonly crown = { x: 0, y: 0 };
  /** The mouse is over the token. */
  pointed = false;
  #wants: Wish | null = null;
  /** How far the wish has popped up, 0..1. */
  #wishing = 0;
  #sinceAnger = 0;
  #sinceBreath = 0;

  constructor(scene: Scene, effects: Effects) {
    this.#scene = scene;
    this.#effects = effects;
    this.#wishes = WISH.map((wish) => iconOf(scene.textures, WISH_ICONS[wish]));
    this.#picture.anchor.set(0.5);
    this.#board = new Sprite(scene.textures.tag(ui.medal, 'plain')[0]!);
    this.#wish.addChild(this.#board, this.#picture);
    this.#dream = new Sprite({ texture: scene.textures.tag(peopleExtras.thought, 'tired')[0]!, visible: false });
    scene.layers.signs.addChild(this.#dream, this.#wish);
  }

  update({ frame: { current }, clock }: Moment, step: number): void {
    const { horn, nose } = this.#scene.beast;
    const dx = horn.x - nose.x;
    const dy = horn.y - nose.y;
    this.crown.x = nose.x + dx * CROWN.along + dy * CROWN.across;
    this.crown.y = nose.y + dy * CROWN.along - dx * CROWN.across;

    const motion = current[Head.Motion]!;
    this.#showWish(motion === DEAD ? 0 : current[Head.Wish]!, clock, step);
    this.#showDream(clock);
    if (motion === DEAD) return;

    const angry = motion === BRISTLING ? 380 : current[Head.Anger]! > 600 ? 2400 : Infinity;
    this.#sinceAnger += step;
    if (this.#sinceAnger > angry) {
      this.#sinceAnger = 0;
      this.#effects.anger(this.crown.x, this.crown.y - 6);
    }

    // Tired beasts breathe harder, and so do those who feel the frost behind them.
    const { chill } = this.#scene;
    const pause = (2200 + current[Head.Stamina]! * 1.4) * (1 - 0.45 * chill);
    this.#sinceBreath += step;
    if (this.#sinceBreath > pause && (current[Head.Cold]! > 80 || chill > 0.1 || motion === BRISTLING)) {
      this.#sinceBreath = 0;
      this.#effects.breath(nose.x, nose.y);
    }
  }

  /** The command that grants the wish whose token is at this point. */
  grants(x: number, y: number): Command | null {
    const { position } = this.#wish;
    const hit = this.#wants && Math.hypot(x - position.x, y - position.y) < GRASP;
    return hit ? GRANTS[this.#wants!] : null;
  }

  destroy(): void {
    this.#dream.destroy();
    this.#wish.destroy({ children: true });
  }

  /** By day it only dozes. */
  #showDream(clock: number): void {
    const { beast, hours, zoom } = this.#scene;
    const time = clock % DREAMS.every;
    this.#dream.visible = beast.asleep && hours.dark > 0.5 && !this.#wants && time < DREAMS.lasts;
    if (!this.#dream.visible) return;
    const rises = Math.min(1, time / 260);
    const y = this.crown.y - 2 - 6 * rises - Math.round(Math.sin(clock * 0.0012));
    this.#dream.position.set(Math.round(this.crown.x * zoom) / zoom, Math.round(y * zoom) / zoom);
    this.#dream.alpha = rises;
  }

  /** `wish`: 0 none, 1 + `Wish`. */
  #showWish(wish: number, clock: number, step: number): void {
    this.#wants = wish > 0 ? WISH[wish - 1]! : null;
    this.#wishing = approach(this.#wishing, wish > 0 ? 1 : 0, step / 220);
    this.#wish.visible = this.#wishing > 0;
    if (!this.#wish.visible) return;
    if (wish > 0) this.#picture.texture = this.#wishes[wish - 1]!;
    const { zoom } = this.#scene;
    // Holds still and rises a little under the mouse, so that it can be taken.
    const bob = this.pointed ? -2 : Math.round(Math.sin(clock * 0.0035) * 2);
    this.#board.tint = this.pointed ? 0xffffff : RESTING;
    this.#wish.position.set(
      Math.round(this.crown.x * zoom) / zoom,
      Math.round((this.crown.y - 14 * this.#wishing) * zoom) / zoom + bob,
    );
    this.#wish.alpha = this.#wishing;
  }
}
