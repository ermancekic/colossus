import type { Scene } from '../scene';
import type { Effects } from './effects';
import type { People } from './people';

/** Less chill than this cannot be seen in anybody's breath. */
const LEAST = 0.15;
/** Milliseconds between two breaths in the whole town, at first and when the frost is here. */
const EVERY_MS = [900, 150] as const;
/** Height of a mouth above the feet. */
const MOUTH = 10;

/** The breath of the people in the cold. */
export class Shivers {
  readonly #scene: Scene;
  readonly #people: People;
  readonly #effects: Effects;
  #due = 0;

  constructor(scene: Scene, people: People, effects: Effects) {
    this.#scene = scene;
    this.#people = people;
    this.#effects = effects;
  }

  update(step: number): void {
    const { chill } = this.#scene;
    if (chill < LEAST) return;
    this.#due -= step;
    if (this.#due > 0) return;
    this.#due = EVERY_MS[0] + (EVERY_MS[1] - EVERY_MS[0]) * chill;
    const person = this.#people.anybody();
    if (person) this.#effects.mist(person.x + 4 * person.direction, person.y - MOUTH, person.direction);
  }
}
