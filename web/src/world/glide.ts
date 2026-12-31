/** A value that takes its time to get somewhere: it sets out at once, lands softly, and does not jerk when it is sent elsewhere on the way. */
export class Glide {
  value: number;
  #goal: number;
  #from: number;
  /** How fast it was when it was sent there, per millisecond. */
  #speed = 0;
  #age = 0;
  #lasts = 1;

  constructor(value: number) {
    this.value = this.#goal = this.#from = value;
  }

  get moves(): boolean {
    return this.value !== this.#goal;
  }

  /** `ms`: how long it takes to get there. 0 is at once. */
  to(goal: number, ms: number): void {
    if (ms === 0) this.value = this.#goal = goal;
    if (goal === this.#goal) return;
    this.#speed = this.moves ? this.#pace() : (goal - this.value) / ms;
    this.#from = this.value;
    this.#goal = goal;
    this.#age = 0;
    this.#lasts = ms;
  }

  /** Whether it has moved. */
  update(ms: number): boolean {
    if (!this.moves) return false;
    this.#age += ms;
    const part = this.#age / this.#lasts;
    const [from, way, push] = [this.#from, this.#goal - this.#from, this.#speed * this.#lasts];
    this.value = part >= 1 ? this.#goal : from + way * part ** 2 * (3 - 2 * part) + push * part * (1 - part) ** 2;
    return true;
  }

  /** How fast it is right now. */
  #pace(): number {
    const part = this.#age / this.#lasts;
    const way = this.#goal - this.#from;
    return (6 * way * part * (1 - part)) / this.#lasts + this.#speed * (1 - part) * (1 - 3 * part);
  }
}
