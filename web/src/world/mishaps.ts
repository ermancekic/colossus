/** Pictures in a row in which a part has failed, until it is taken for broken for good. */
const LASTING = 60;

/**
 * Keeps an error in one part of the picture from stopping all of it: that part
 * is left out this time, the rest goes on, and the next picture tries it
 * again. The console hears of every error once.
 */
export class Mishaps {
  readonly #onLasting: () => void;
  readonly #told = new Set<string>();
  /** How often in a row a part has failed. */
  readonly #failed = new Map<string, number>();

  /** `onLasting`: a part does not come back by itself. Called once until it works again. */
  constructor(onLasting: () => void) {
    this.#onLasting = onLasting;
  }

  /** Does the work of one part of the picture. */
  readonly attempt = (part: string, work: () => void): void => {
    try {
      work();
      if (this.#failed.size > 0) this.#failed.delete(part);
    } catch (error) {
      this.#tell(part, error);
      const times = (this.#failed.get(part) ?? 0) + 1;
      this.#failed.set(part, times);
      if (times === LASTING) this.#onLasting();
    }
  };

  /** Another journey is shown. */
  reset(): void {
    this.#failed.clear();
  }

  #tell(part: string, error: unknown): void {
    const text = `${part}: ${String(error)}`;
    if (this.#told.has(text)) return;
    this.#told.add(text);
    console.error(`Left out of the picture, ${part}:`, error);
  }
}
