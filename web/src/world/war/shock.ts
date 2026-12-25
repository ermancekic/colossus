/** How fast the shock of a blow runs along the ground, in units per millisecond. */
const PACE = 0.95;
const REACH = 420;
const HOP_MS = 330;
/** Pixels things are thrown up right where the blow lands. */
const HEIGHT = 11;

/** The jolt that runs along the ground from a heavy blow. Everything that lies or stands there hops. */
export class Shock {
  #x = 0;
  #strength = 0;
  #age = Infinity;

  /** `x` from the beast's centre. */
  strike(x: number, strength: number): void {
    this.#x = x;
    this.#strength = strength;
    this.#age = 0;
  }

  update(step: number): void {
    this.#age += step;
  }

  /** Pixels something at `x` is off the ground right now. */
  lift(x: number): number {
    const away = Math.abs(x - this.#x);
    const time = (this.#age - away / PACE) / HOP_MS;
    if (away > REACH || time <= 0 || time >= 1) return 0;
    return HEIGHT * this.#strength * (1 - away / REACH) * 4 * time * (1 - time);
  }
}
