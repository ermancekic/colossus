import { BUILDINGSLOT_STRIDE, BuildingSlot, Head, RESIDENTSLOT_STRIDE, ResidentSlot } from '../../generated/layout';
import { BUILDING_KIND, type BuildingKind, type Catalog } from '../../generated/types';
import type { GameSession } from '../../sim/contract';

/** Ids of everyone in the town, in a steady order. */
export function residentIds({ frame }: GameSession): number[] {
  const data = frame.current;
  return Array.from(
    { length: data[Head.ResidentsLen]! },
    (_, i) => data[data[Head.ResidentsAt]! + i * RESIDENTSLOT_STRIDE + ResidentSlot.Id]!,
  );
}

/** Ids of all buildings from tail to neck, the lower level first where two stand above each other. */
export function buildingIds({ frame }: GameSession): number[] {
  const data = frame.current;
  const rows = Array.from({ length: data[Head.BuildingsLen]! }, (_, i) => {
    const at = data[Head.BuildingsAt]! + i * BUILDINGSLOT_STRIDE;
    return {
      id: data[at + BuildingSlot.Id]!,
      col: data[at + BuildingSlot.Col]!,
      level: data[at + BuildingSlot.Level]!,
    };
  });
  return rows.sort((a, b) => a.col - b.col || a.level - b.level).map((row) => row.id);
}

/** How much of the back a post protects, permille. More than 1000 once it reaches the road in front of it and behind. */
export function coverOf([from, to]: [number, number], { columns, column_width }: Catalog): number {
  const half = (columns * column_width) / 2;
  const back = Math.min(to, half) - Math.max(from, -half);
  return Math.round(((back < 2 * half ? back : to - from) * 1000) / (2 * half));
}

/** Every kind of building the town has, finished or not. */
export function buildingKinds({ frame }: GameSession): Set<BuildingKind> {
  const data = frame.current;
  return new Set(
    Array.from({ length: data[Head.BuildingsLen]! }, (_, i) => {
      const at = data[Head.BuildingsAt]! + i * BUILDINGSLOT_STRIDE;
      return BUILDING_KIND[data[at + BuildingSlot.Kind]!]!;
    }),
  );
}

/** So much less than usual, in permille, that it is worth a word. A scratch is not. */
export const NOTABLE_WEAKNESS = 50;
/** The same for how much faster it tires under its load. */
export const NOTABLE_TOLL = 100;
