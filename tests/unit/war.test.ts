import { describe, expect, it } from 'vitest';
import { FOESLOT_STRIDE, Head, HEAD_STRIDE } from '../../web/src/generated/layout';
import type { FrameView } from '../../web/src/sim/contract';
import { at, type Keys } from '../../web/src/world/war/keys';
import { Shock } from '../../web/src/world/war/shock';
import { Views } from '../../web/src/world/war/views';

describe('keys', () => {
  const keys: Keys = [
    [0, 10],
    [100, 20],
    [300, -5],
  ];

  it('meets every value at its time and holds the first and the last', () => {
    expect([-50, 0, 100, 300, 900].map((time) => at(keys, time))).toEqual([10, 10, 20, -5, -5]);
  });

  it('stays between two values, and a sharp part comes late', () => {
    expect(at(keys, 50)).toBeCloseTo(15);
    expect(at(keys, 50, true)).toBeCloseTo(12.5);
  });
});

describe('shock', () => {
  it('lifts what is near first and highest, and lets it down again', () => {
    const shock = new Shock();
    expect(shock.lift(0)).toBe(0);
    shock.strike(100, 1);
    shock.update(160);
    const near = shock.lift(100);
    expect(near).toBeGreaterThan(8);
    expect(shock.lift(300)).toBe(0);
    shock.update(200);
    expect(shock.lift(100)).toBe(0);
    expect(shock.lift(300)).toBeGreaterThan(0);
    expect(shock.lift(300)).toBeLessThan(near);
    expect(shock.lift(900)).toBe(0);
  });
});

describe('views', () => {
  /** A frame with these foes, given by id and kind. */
  const buffer = (...rows: [id: number, kind: number][]): Int32Array => {
    const frame = new Int32Array(HEAD_STRIDE + rows.length * FOESLOT_STRIDE);
    frame[Head.FoesAt] = HEAD_STRIDE;
    frame[Head.FoesLen] = rows.length;
    rows.forEach((row, i) => frame.set(row, HEAD_STRIDE + i * FOESLOT_STRIDE));
    return frame;
  };
  const frame = (previous: Int32Array, current: Int32Array): FrameView => ({ previous, current, alpha: 0, serial: 0 });

  it('makes, keeps and drops one view per row and leaves out what others draw', () => {
    const made: number[] = [];
    const dropped: number[] = [];
    const views = new Views(
      { at: 'FoesAt', count: 'FoesLen', stride: FOESLOT_STRIDE, skips: (rows, row) => rows[row + 1] === 9 },
      (_buffer, _row, id) => {
        made.push(id);
        return { seen: 0 };
      },
      (_view, id) => dropped.push(id),
    );
    const first = buffer([4, 1], [5, 9], [6, 1]);
    const second = buffer([5, 9], [6, 1], [7, 1]);
    const before: boolean[] = [];
    views.update(frame(first, first), () => {});
    views.update(frame(first, second), (_view, _row, previous) => before.push(previous >= 0));
    expect(made).toEqual([4, 6, 7]);
    expect(dropped).toEqual([4]);
    expect(before).toEqual([true, false]);
    expect([...views.all()].length).toBe(2);
    expect(views.get(5)).toBeUndefined();
  });
});
