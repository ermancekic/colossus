import { describe, expect, test } from 'vitest';
import type { Spot } from '../../web/src/generated/types';
import { frameAt, type Clip } from '../../web/src/world/life/clips';
import { freeColumns, nearest, snug, wasted } from '../../web/src/world/life/plots';
import { Flame, Pulse } from '../../web/src/world/life/pulse';
import { approach } from '../../web/src/world/math';
import { findRow, scatter } from '../../web/src/world/life/rows';

test('finds rows by id, wherever they moved', () => {
  const buffer = new Int32Array([0, 0, 7, 70, 8, 80, 9, 90]);
  expect(findRow(buffer, 2, 3, 2, 8, 1)).toBe(4);
  expect(findRow(buffer, 2, 3, 2, 9, 0)).toBe(6);
  expect(findRow(buffer, 2, 3, 2, 9, 5)).toBe(6);
  expect(findRow(buffer, 2, 2, 2, 9, 2)).toBe(-1);
});

test('shows each frame as long as it lasts, then starts over', () => {
  const frames = ['a', 'b', 'c'] as unknown as Clip['frames'];
  const clip: Clip = { frames, ends: [100, 150, 400], length: 400 };
  expect([0, 99, 100, 149, 150, 399, 400, 505].map((time) => frameAt(clip, time))).toEqual([...'aabbccab']);
});

test('approaches without overshooting', () => {
  expect(approach(0, 1, 0.4)).toBe(0.4);
  expect(approach(0.9, 1, 0.4)).toBe(1);
  expect(approach(0.2, 0, 0.4)).toBe(0);
});

test('a drum is struck with every foot, slowly while the beast rests, and not at all while the game is paused', () => {
  const pulse = new Pulse();
  // A journey that was saved while it stood still.
  expect([pulse.keep(1, 0), pulse.keep(1, 16)]).toEqual([false, true]);
  // Paused right on the stroke: the picture is drawn again and again.
  for (let i = 0; i < 100; i++) expect(pulse.keep(1, 0)).toBe(false);
  expect(pulse.since).toBe(0);
  expect([pulse.keep(1, 16), pulse.keep(2, 16)]).toEqual([false, true]);
  const taps = Array.from({ length: 600 }, () => pulse.keep(2, 16)).filter(Boolean);
  expect(taps).toHaveLength(3);
});

test('a lamp is lit once, also if the game is paused right then', () => {
  const flame = new Flame();
  for (let i = 0; i < 100; i++) expect(flame.burn(true, 0)).toBe(false);
  expect([flame.burn(true, 16), flame.burn(true, 16)]).toEqual([true, false]);
  for (let i = 0; i < 60; i++) expect(flame.burn(true, 16)).toBe(false);
  expect(flame.lit).toBe(1);
  for (let i = 0; i < 60; i++) expect(flame.burn(false, 16)).toBe(false);
  expect([flame.lit, flame.burn(true, 16)]).toEqual([0, true]);
});

test('scatters ids evenly and always the same way', () => {
  const values = Array.from({ length: 300 }, (_, id) => scatter(id));
  expect(scatter(17)).toBe(values[17]);
  expect(values.every((value) => value >= 0 && value < 1)).toBe(true);
  const average = values.reduce((sum, value) => sum + value) / values.length;
  expect(average).toBeGreaterThan(0.4);
  expect(average).toBeLessThan(0.6);
});

describe('places along the back', () => {
  /** `.` is free ground, `#` is taken. */
  const back = (ground: string, width: number) => {
    const spots = [...ground].map((_, col): Spot => {
      const under = ground.slice(col, col + width);
      const blocked = under === '.'.repeat(width) ? null : ({ why: 'occupied' } as const);
      return { col, level: 0, blocked, lean: 0, load: 0, tires: 0, reach: null, bonds: [] };
    });
    return freeColumns(spots, ground.length, 0, width);
  };

  test('are free where the whole building fits', () => {
    expect(
      back('##...#.##..', 2)
        .map((free) => (free ? '.' : '#'))
        .join(''),
    ).toBe('##...####..');
  });

  test('are found from anywhere nearby', () => {
    // A finished deck over the last four columns, and one free place on the back.
    const free = (col: number, level: number) => (level ? col === 4 : col === 0);
    const spots = [0, 1].flatMap((level) =>
      Array.from({ length: 8 }, (_, col): Spot => ({
        ...{ col, level, lean: 0, load: 0, tires: 0, reach: null, bonds: [] },
        blocked: free(col, level) ? null : level && col < 4 ? { why: 'needs_deck' } : { why: 'occupied' },
      })),
    );
    const found = (wanted: number, storeys: number) => {
      const spot = nearest(spots, wanted, storeys);
      return spot && [spot.col, spot.level];
    };
    expect(found(4.2, 1.3)).toEqual([4, 1]);
    // Below the planks, where the ground is full, and two columns beside it.
    expect(found(4.2, 0.2)).toEqual([4, 1]);
    expect(found(6.2, 1.1)).toEqual([4, 1]);
    expect(found(0.4, 0.2)).toEqual([0, 0]);
    expect(found(0.4, 1.4)).toEqual([0, 0]);
    // Between the two the nearer one.
    expect(found(2.1, 0.1)).toEqual([0, 0]);
    expect(found(2.1, 1)).toEqual([4, 1]);
    // Beside a good neighbour it clicks into place a little earlier.
    const row = [0, 1, 2].map((col): Spot => ({
      ...{ col, level: 0, blocked: null, lean: 0, load: 0, tires: 0, reach: null },
      bonds: col === 2 ? [{ bond: 'hoist', with: 1, works: true }] : [],
    }));
    expect([0.7, 1.2, 0.3].map((wanted) => nearest(row, wanted, 0)?.col)).toEqual([1, 2, 0]);
    // Too far away to be meant.
    expect(found(7, 1.2)).toBeNull();
  });

  test('move up to a neighbor if that saves the room between them', () => {
    // One column would be lost on the left, on the right, or on both sides.
    expect(snug(back('#......#', 2), 2, 2)).toBe(1);
    expect(snug(back('#......#', 2), 4, 2)).toBe(5);
    expect(snug(back('#....#', 2), 2, 2)).toBe(1);
    // Nothing is lost in the middle, and right beside a neighbor.
    expect(snug(back('#......#', 2), 3, 2)).toBe(3);
    expect(snug(back('#......#', 2), 1, 2)).toBe(1);
    // It cannot be helped here.
    expect(snug(back('#...#', 2), 1, 2)).toBe(1);
    expect(snug(back('#...#', 2), 2, 2)).toBe(2);
  });

  test('tell which columns are lost', () => {
    expect(wasted(back('#...#', 2), 1, 2)).toEqual([3]);
    expect(wasted(back('.....', 3), 1, 3)).toEqual([0, 4]);
    expect(wasted(back('......', 2), 2, 2)).toEqual([]);
  });
});
