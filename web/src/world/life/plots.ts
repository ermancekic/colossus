/** What the free places along the back mean for a building of some width. Pure arithmetic, without pictures. */
import type { Spot } from '../../generated/types';

/** The narrowest building needs so many columns: a gap below that stays empty for good. */
const NARROWEST = 2;

/** For every column of a level whether a building of this width could cover it, wherever its left edge stands. */
export function freeColumns(spots: readonly Spot[], columns: number, level: number, width: number): boolean[] {
  const free = new Array<boolean>(columns).fill(false);
  for (const spot of spots) {
    if (spot.level === level && !spot.blocked) free.fill(true, spot.col, spot.col + width);
  }
  return free;
}

/** Columns that nothing fits into any more once a building stands at `col`. */
export function wasted(free: readonly boolean[], col: number, width: number): number[] {
  const [left, right] = gaps(free, col, width);
  const lost: number[] = [];
  if (left > 0 && left < NARROWEST) for (let i = 1; i <= left; i++) lost.push(col - i);
  if (right > 0 && right < NARROWEST) for (let i = 0; i < right; i++) lost.push(col + width + i);
  return lost;
}

/** The place right beside `col` that wastes less room, or `col` itself. */
export function snug(free: readonly boolean[], col: number, width: number): number {
  const lost = wasted(free, col, width).length;
  if (lost === 0) return col;
  const [left, right] = gaps(free, col, width);
  for (const other of left <= right ? [col - 1, col + 1] : [col + 1, col - 1]) {
    const fits = other >= 0 && free.slice(other, other + width).filter(Boolean).length === width;
    if (fits && wasted(free, other, width).length < lost) return other;
  }
  return col;
}

/** Free columns between this place and the next thing on both sides. */
function gaps(free: readonly boolean[], col: number, width: number): [left: number, right: number] {
  let [left, right] = [0, 0];
  while (free[col - left - 1]) left++;
  while (free[col + width + right]) right++;
  return [left, right];
}
