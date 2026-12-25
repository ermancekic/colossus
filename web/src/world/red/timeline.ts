/** Runs a scene of some seconds and tells once when a point in time is passed. */
export class Timeline {
  /** Milliseconds since it began, `Infinity` before the first time. */
  age = Infinity;
  /** True in the picture in which it ends. */
  over = false;
  #before = Infinity;
  #fresh = false;
  #due = 0;

  start(): void {
    this.age = 0;
    this.#fresh = true;
    this.#due = 0;
  }

  /** False while nothing runs. */
  advance(step: number, end: number): boolean {
    this.over = false;
    if (this.age >= end) {
      this.age = Infinity;
      return false;
    }
    // The first picture passes the very beginning, and only that one, even if the game stands still.
    this.#before = this.#fresh ? -1 : this.age;
    this.#fresh = false;
    this.age += step;
    this.over = this.age >= end;
    return true;
  }

  /** Whether this picture passes `time`, or, with a `period`, `time` and any whole number of periods after it. */
  passes(time: number, period = Infinity): boolean {
    if (this.age < time) return false;
    if (period === Infinity) return this.#before < time;
    return Math.floor((this.age - time) / period) !== Math.floor((this.#before - time) / period);
  }

  /** How many things that come every `period` milliseconds are due now. */
  every(period: number): number {
    this.#due += (this.age - Math.max(0, this.#before)) / period;
    const count = Math.floor(this.#due);
    this.#due -= count;
    return count;
  }
}
