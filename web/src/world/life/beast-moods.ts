import { Head } from '../../generated/layout';
import { BEAST_MOTION } from '../../generated/types';
import type { Moment, Scene } from '../scene';
import type { Effects } from './effects';

const BRISTLING = BEAST_MOTION.indexOf('bristling');
const DEAD = BEAST_MOTION.indexOf('dead');

/** What rises from the beast's head: anger marks and breath in the cold. */
export class BeastMoods {
  readonly #scene: Scene;
  readonly #effects: Effects;
  #sinceAnger = 0;
  #sinceBreath = 0;

  constructor(scene: Scene, effects: Effects) {
    this.#scene = scene;
    this.#effects = effects;
  }

  update({ frame: { current } }: Moment, step: number): void {
    const motion = current[Head.Motion]!;
    if (motion === DEAD) return;
    const { horn, nose } = this.#scene.beast;

    const angry = motion === BRISTLING ? 380 : current[Head.Anger]! > 600 ? 2400 : Infinity;
    this.#sinceAnger += step;
    if (this.#sinceAnger > angry) {
      this.#sinceAnger = 0;
      this.#effects.anger((horn.x + nose.x) / 2 - 10, horn.y - 8);
    }

    // Tired beasts breathe harder.
    const pause = 2200 + current[Head.Stamina]! * 1.4;
    this.#sinceBreath += step;
    if (this.#sinceBreath > pause && (current[Head.Cold]! > 80 || motion === BRISTLING)) {
      this.#sinceBreath = 0;
      this.#effects.breath(nose.x, nose.y);
    }
  }
}
