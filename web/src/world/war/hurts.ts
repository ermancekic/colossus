import { Head, RESIDENTSLOT_STRIDE, ResidentSlot } from '../../generated/layout';
import { between, scatter } from '../life/rows';
import type { Noises } from '../life/noises';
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
  readonly #noises: Noises;
  /** Permille of health and milliseconds until the next drop, by resident. */
  readonly #health = new Map<number, number>();
  readonly #drips = new Map<number, number>();
  /** Those whom the heat has got, not a blade: they do not bleed until they are well again. */
  readonly #faint = new Set<number>();
  #clash = 0;

  constructor(parts: { people: People; blood: Blood; bursts: Bursts; foes: Foes; noises: Noises }) {
    this.#people = parts.people;
    this.#blood = parts.blood;
    this.#bursts = parts.bursts;
    this.#foes = parts.foes;
    this.#noises = parts.noises;
  }

  /** Somebody has dropped without a blow. */
  faint(id: number): void {
    this.#faint.add(id);
  }

  update({ frame: { current } }: Moment, step: number): void {
    const at = current[Head.ResidentsAt]!;
    const count = current[Head.ResidentsLen]!;
    for (let i = 0; i < count; i++) {
      const row = at + i * RESIDENTSLOT_STRIDE;
      const id = current[row + ResidentSlot.Id]!;
      const health = current[row + ResidentSlot.Health]!;
      const before = this.#health.get(id) ?? health;
      this.#health.set(id, health);
      if (health >= BLEEDS) this.#faint.delete(id);
      if ((health >= BLEEDS && health >= before) || this.#faint.has(id)) continue;
      // A fever takes life without a drop of blood.
      const fever = current[row + ResidentSlot.Ill]! > 0 && before - health < BLOW;
      if (fever) continue;
      const person = this.#people.get(id);
      if (!person?.shown) continue;
      if (before - health >= BLOW) this.#blood.splash(person.x, person.y - 8, Math.min(1, (before - health) / 380));
      if (health < BLEEDS) this.#drip(id, health, person.x, person.y, step);
    }
    this.#clash -= step;
    if (this.#clash > 0) return;
    this.#clash = CLASH_MS * between(0.7, 1.2);
    for (const { act, x, y, direction, id } of this.#foes.all()) {
      if (act !== 'fight') continue;
      this.#bursts.sparks(x + direction * 8, y - 9 - scatter(id) * 3, 5, 70);
      this.#noises.make('blow', x + direction * 8, y - 9);
    }
  }

  #drip(id: number, health: number, x: number, y: number, step: number): void {
    const left = (this.#drips.get(id) ?? 0) - step;
    if (left > 0) return void this.#drips.set(id, left);
    const [slow, fast] = DRIP_MS;
    this.#drips.set(id, (fast + ((slow - fast) * health) / BLEEDS) * between(0.7, 1.4));
    this.#blood.drip(x + between(-3, 3), y - 5);
  }
}
