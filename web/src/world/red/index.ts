/** The Red Way as it is seen on the beast, in the town and on the path. Sky, light and air are in omens.ts. */
import { Head } from '../../generated/layout';
import type { Event } from '../../generated/types';
import type { Arrivals } from '../life/arrivals';
import type { Birds } from '../life/birds';
import type { Effects } from '../life/effects';
import type { People } from '../life/people';
import type { Town } from '../life/town';
import { smoothstep } from '../math';
import type { Moment, Scene } from '../scene';
import type { Blood } from './blood';
import { Deeds } from './deeds';
import { Fumes } from './fumes';
import { Hounds } from './hounds';
import { RedFire } from './red-fire';
import { Sparks } from './sparks';
import type { Hours } from '../light/hours';
import type { Tide } from './tide';
import { Totems } from './totems';
import { Wounds } from './wounds';

/** Milliseconds between two breaths of black smoke, at ease and in a hurry. */
const BREATH_MS = [2100, 900] as const;
/** Puffs in one breath. */
const BREATH = 5;

export interface Neighbors {
  readonly town: Town;
  readonly people: People;
  readonly effects: Effects;
  readonly arrivals: Arrivals;
  readonly blood: Blood;
  readonly swallows: Birds;
  readonly crows: Birds;
}

/** How much of either flock keeps the beast company: crows drive the swallows away, and so does the night. */
export const flocks = ({ stained, crimson, reign }: Tide, { night }: Hours): { swallows: number; crows: number } => ({
  swallows: (1 - 0.6 * stained) * (1 - crimson) * (1 - night),
  crows: 0.4 * stained + 0.3 * crimson + 0.3 * reign,
});

export class Red {
  readonly #scene: Scene;
  readonly #neighbors: Neighbors;
  readonly #fumes: Fumes;
  readonly #sparks: Sparks;
  readonly #wounds: Wounds;
  readonly #hounds: Hounds;
  readonly #totems: Totems;
  readonly #fire: RedFire;
  readonly #deeds: Deeds;
  #sinceBreath = 0;

  constructor(scene: Scene, neighbors: Neighbors) {
    const { town, effects, blood, swallows, crows } = neighbors;
    this.#scene = scene;
    this.#neighbors = neighbors;
    this.#fumes = new Fumes(scene);
    this.#sparks = new Sparks(scene);
    this.#totems = new Totems(scene, town);
    this.#wounds = new Wounds(scene, blood);
    this.#hounds = new Hounds(scene, effects, blood);
    this.#fire = new RedFire(scene, town);
    const scare = () => {
      swallows.scare();
      crows.scare();
    };
    this.#deeds = new Deeds(scene, {
      ...neighbors,
      fumes: this.#fumes,
      sparks: this.#sparks,
      wounds: this.#wounds,
      scare,
    });
  }

  hear(event: Event): void {
    this.#deeds.hear(event);
  }

  update(moment: Moment, step: number): void {
    const { crimson, reign } = this.#scene.tide;
    const { swallows, crows } = this.#neighbors;
    ({ swallows: swallows.share, crows: crows.share } = flocks(this.#scene.tide, this.#scene.hours));

    this.#deeds.update(moment, step);
    this.#wounds.update(moment, step, this.#deeds.spared);
    this.#hounds.update(moment);
    this.#totems.update(crimson, step);
    this.#fire.update(reign, moment);
    this.#breathe(moment, reign, step);
    this.#fumes.update(step);
    this.#sparks.update(step);
  }

  destroy(): void {
    for (const part of [this.#deeds, this.#wounds, this.#hounds, this.#totems, this.#fire, this.#fumes, this.#sparks]) {
      part.destroy();
    }
  }

  /** The Red Colossus breathes smoke. */
  #breathe({ frame: { current }, speed }: Moment, reign: number, step: number): void {
    if (reign < 0.3 || current[Head.Outcome]! > 0) return;
    const { nose } = this.#scene.beast;
    const pause = BREATH_MS[0] + (BREATH_MS[1] - BREATH_MS[0]) * smoothstep(10, 36, speed);
    const before = this.#sinceBreath;
    this.#sinceBreath = (before + step) % pause;
    // One puff after the other during the first half second.
    const puff = 520 / BREATH;
    if (this.#sinceBreath > 520 || Math.floor(before / puff) === Math.floor(this.#sinceBreath / puff)) return;
    this.#fumes.rise('breath', nose.x + 2, nose.y + 2, 46, 6, 0.85 * reign);
  }
}
