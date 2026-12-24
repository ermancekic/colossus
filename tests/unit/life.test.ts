import { expect, test } from 'vitest';
import { frameAt, type Clip } from '../../web/src/world/life/clips';
import { approach, findRow, scatter } from '../../web/src/world/life/rows';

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

test('scatters ids evenly and always the same way', () => {
  const values = Array.from({ length: 300 }, (_, id) => scatter(id));
  expect(scatter(17)).toBe(values[17]);
  expect(values.every((value) => value >= 0 && value < 1)).toBe(true);
  const average = values.reduce((sum, value) => sum + value) / values.length;
  expect(average).toBeGreaterThan(0.4);
  expect(average).toBeLessThan(0.6);
});
