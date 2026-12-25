import { sites } from '../../assets/manifest';
import { Head } from '../../generated/layout';
import type { Moment, Scene } from '../scene';
import { Arch } from './arch';
import { clipOf, frameAt, type Clip } from './clips';

/**
 * Units from the gate to the goal of the journey. The goal is where the beast
 * lies down, and by then it has walked through with its tail.
 */
const BEFORE_GOAL = 590;

/** The gate to the Sunvale. */
export class Gate {
  readonly #arch: Arch;
  readonly #sway: Clip;
  /** World position, `null` before the first picture. */
  #x: number | null = null;

  constructor(scene: Scene) {
    this.#arch = new Arch(scene, { near: sites.gateNear, far: sites.gateFar, span: sites.gateGarland });
    this.#sway = clipOf(scene.textures, sites.gateGarland, 'sway');
  }

  update(moment: Moment): void {
    const arch = this.#arch;
    // Whoever travels on gets another goal, but the gate they have come through stays where it is.
    if (this.#x === null || !arch.isSeen(this.#x, moment)) {
      this.#x = moment.frame.current[Head.GoalX]! / 1000 - BEFORE_GOAL;
    }
    arch.show(this.#x, moment);
    arch.span.texture = frameAt(this.#sway, moment.clock);
  }

  destroy(): void {
    this.#arch.destroy();
  }
}
