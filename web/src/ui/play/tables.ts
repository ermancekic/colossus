import {
  BUILDINGSLOT_STRIDE,
  BuildingSlot,
  FOESLOT_STRIDE,
  FoeSlot,
  Head,
  RESIDENTSLOT_STRIDE,
  ResidentSlot,
} from '../../generated/layout';
import {
  BUILDING_KIND,
  FOE_ACT,
  PLACE,
  type BuildingInfo,
  type BuildingKind,
  type BuildingSpec,
  type Catalog,
  type JobHud,
  type Place,
} from '../../generated/types';
import { t } from '../../i18n';
import type { GameSession } from '../../sim/contract';

/** Ids of everyone in the town, in a steady order. */
export function residentIds({ frame }: GameSession): number[] {
  const data = frame.current;
  return Array.from(
    { length: data[Head.ResidentsLen]! },
    (_, i) => data[data[Head.ResidentsAt]! + i * RESIDENTSLOT_STRIDE + ResidentSlot.Id]!,
  );
}

const AMONG_HOUSES: ReadonlySet<Place> = new Set(['back', 'deck', 'ladder']);

/** Ids of the enemies who are up here and still mean harm, from tail to neck. */
export function invaderIds({ frame }: GameSession): number[] {
  const data = frame.current;
  const foes = Array.from({ length: data[Head.FoesLen]! }, (_, i) => {
    const at = data[Head.FoesAt]! + i * FOESLOT_STRIDE;
    return {
      id: data[at + FoeSlot.Id]!,
      x: data[at + FoeSlot.X]!,
      upHere:
        AMONG_HOUSES.has(PLACE[data[at + FoeSlot.Place]!]!) &&
        data[at + FoeSlot.Hp]! > 0 &&
        FOE_ACT[data[at + FoeSlot.Act]!] !== 'flee',
    };
  });
  return foes
    .filter(({ upHere }) => upHere)
    .sort((a, b) => a.x - b.x)
    .map(({ id }) => id);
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

/** The values of a kind of building, or of its better grade. */
export const specOf = ({ buildings, improved }: Catalog, kind: BuildingKind, better: boolean): BuildingSpec =>
  (better ? improved : buildings).find((spec) => spec.kind === kind)!;

/** All that has been improved, and so bears a name. */
export const housesWithNames = (session: GameSession): BuildingInfo[] =>
  buildingIds(session)
    .map((id) => session.building(id))
    .filter((info) => info !== null)
    .filter(({ name }) => name !== null);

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
/** From here on it is worth a word how much faster it tires under its load: one percent. */
export const NOTABLE_TOLL = 10;
/** From this load on hardly anything more fits, permille of what it carries gladly. */
const NEARLY_FULL = 900;

/** How a load is to be seen: it costs nothing, it costs strength, it costs a lot of it, or it is too much. */
export function toneOfLoad(load: number, tires: number): 'good' | 'fair' | 'heavy' | 'poor' {
  if (load > 1000) return 'poor';
  if (load > NEARLY_FULL) return 'heavy';
  return tires >= NOTABLE_TOLL ? 'fair' : 'good';
}

/** Why nobody can be sent there, or null if somebody can. */
export function whyNobodyGoes({ filled, slots, free }: JobHud, idle: number): string | null {
  if (filled === slots) return t.people.allThere;
  if (free > 0) return null;
  return idle > 0 ? t.people.nobodyFit : t.people.nobodyFree;
}
