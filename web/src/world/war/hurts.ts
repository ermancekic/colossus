import { Head, RESIDENTSLOT_STRIDE, ResidentSlot } from '../../generated/layout';
import { between, scatter } from '../life/rows';
import type { People } from '../life/people';
import type { Blood } from '../red/blood';
import type { Moment } from '../scene';
import type { Bursts } from './bursts';
import type { Foes } from './foes';

/** Health below which somebody loses blood with every step. */
const BLEEDS = 600;
/** A loss smaller than this is hunger or cold, not a blow. */
const BLOW = 25;
const DRIP_MS = [2600, 700] as const;
const CLASH_MS = 520;

/** What blows do to the people: blood flies with every wound, and the wounded leave a trail. */
export class Hurts {
  readonly #people: People;
  readonly #blood: Blood;
  readonly #bursts: Bursts;
  readonly #foes: Foes;
  /** Permille of health and milliseconds until the next drop, by resident. */
  readonly #health = new Map<number, number>();
  readonly #drips = new Map<number, number>();
  #clash = 0;

  constructor(parts: { people: People; blood: Blood; bursts: Bursts; foes: Foes }) {
    this.#people = parts.people;
    this.#blood = parts.blood;
    this.#bursts = parts.bursts;
    this.#foes = parts.foes;
  }

  update({ frame: { current } }: Moment, step: number): void {
    const at = current[Head.ResidentsAt]!;
    const count = current[Head.ResidentsLen]!;
    for (let i = 0; i < count; i++) {
      const row = at + i * RESIDENTSLOT_STRIDE;
      const id = current[row + ResidentSlot.Id]!;
      const health = current[row + ResidentSlot.Health]!;
      const before = this.#health.get(id) ?? health;
      if (health !== before || !this.#health.has(id)) this.#health.set(id, health);
      if (health >= BLEEDS && health >= before) continue;
      const person = this.#people.get(id);
      if (!person?.shown) continue;
      if (before - health >= BLOW) this.#blood.splash(person.x, person.y - 8, Math.min(1, (before - health) / 380));
      if (health < BLEEDS) this.#drip(id, health, person.x, person.y, step);
    }
    this.#clash -= step;
    if (this.#clash > 0) return;
    this.#clash = CLASH_MS * between(0.7, 1.2);
    for (const { act, kind, x, y, direction, id } of this.#foes.all()) {
      if (act !== 'fight' || kind === 'crow') continue;
      this.#bursts.sparks(x + direction * 8, y - 9 - scatter(id) * 3, 5, 70);
    }
  }

  /** The dead are gone from the table; those who come anew start whole. */
  forget(id: number): void {
    this.#health.delete(id);
    this.#drips.delete(id);
  }

  #drip(id: number, health: number, x: number, y: number, step: number): void {
    const left = (this.#drips.get(id) ?? 0) - step;
    if (left > 0) return void this.#drips.set(id, left);
    const [slow, fast] = DRIP_MS;
    this.#drips.set(id, (fast + ((slow - fast) * health) / BLEEDS) * between(0.7, 1.4));
    this.#blood.drip(x + between(-3, 3), y - 5);
  }
}
