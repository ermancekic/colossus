import { Head } from '../../generated/layout';
import { findRow } from '../life/rows';
import type { FrameView } from '../../sim/contract';

/** What a table of the frame is made of. Every row starts with its id. */
export interface Table {
  readonly at: keyof typeof Head;
  readonly count: keyof typeof Head;
  readonly stride: number;
  /** Rows that somebody else draws. */
  readonly skips?: (buffer: Int32Array, row: number) => boolean;
}

interface Seen {
  seen: number;
}

/** Keeps one view per row of a table: makes it when the id appears, drops it when the id is gone. */
export class Views<V extends Seen> {
  readonly #table: Table;
  readonly #make: (buffer: Int32Array, row: number, id: number) => V;
  readonly #drop: (view: V, id: number) => void;
  readonly #views = new Map<number, V>();
  #pass = 0;

  constructor(
    table: Table,
    make: (buffer: Int32Array, row: number, id: number) => V,
    drop: (view: V, id: number) => void,
  ) {
    this.#table = table;
    this.#make = make;
    this.#drop = drop;
  }

  /** `show` gets the row in the current buffer and the one before, -1 if it is new. */
  update({ current, previous }: FrameView, show: (view: V, row: number, before: number) => void): void {
    const { at, count, stride, skips } = this.#table;
    const start = current[Head[at]]!;
    const length = current[Head[count]]!;
    let shown = 0;
    this.#pass++;
    for (let i = 0; i < length; i++) {
      const row = start + i * stride;
      if (skips?.(current, row)) continue;
      shown++;
      const id = current[row]!;
      let view = this.#views.get(id);
      if (!view) {
        view = this.#make(current, row, id);
        this.#views.set(id, view);
      }
      view.seen = this.#pass;
      show(view, row, findRow(previous, previous[Head[at]]!, previous[Head[count]]!, stride, id, i));
    }
    if (this.#views.size === shown) return;
    for (const [id, view] of this.#views) {
      if (view.seen === this.#pass) continue;
      this.#views.delete(id);
      this.#drop(view, id);
    }
  }

  get(id: number): V | undefined {
    return this.#views.get(id);
  }

  all(): IterableIterator<V> {
    return this.#views.values();
  }
}
