/** Saves of an older version, and what tests change in them. Also for the browser tests, so nothing here needs the game. */
import { readFileSync } from 'node:fs';
import type { Biome, BuildingKind, Encounter, MarkKind, Weather } from '../../web/src/generated/types.ts';

/** The parts of a save that tests change. */
export interface State {
  beast: { x: number; anger: number; stamina: number; motion: string; motion_age: number; motion_len: number };
  town: { buildings: Built[]; next_id: number };
  stores: { amounts: [wood: number, stone: number, food: number, herbs: number] };
  red: { level: number; stage: number };
  people: { job: number | null; place: string; level: number; x: number; act: unknown }[];
  route: {
    before: Biome | null;
    leg: { biome: Biome; start: number; length: number };
    sites: { biome: Biome; kind: string; x?: number; mirage?: boolean; passed?: boolean }[];
    index: number;
    marks?: { kind: MarkKind; x: number; state: string; sleepers: number; holds?: number }[];
  };
  tales: { wayside: { kind: Encounter; x: number; state: string; ending: string | null } | null };
  /** Only there once somebody has put it in: saves of old know of no land with rules of its own. */
  lands?: { leg: number; ruins?: Partial<Ruins>; desert?: Partial<Desert> };
  /** The same: the day begins in the morning, and the sky is clear. */
  sky?: { time: number; front?: { kind: Weather; from: number; to: number; state: string; gust: number } };
}
/** The Dune Sea. */
export interface Desert {
  /** In thousandths of a permille. */
  heat: number;
  quenched: boolean;
}
/** The Fallen City. */
export interface Ruins {
  stir: number;
  awake: boolean;
  empty: boolean;
  beds: number;
  /** Ticks until somebody walks in his sleep. */
  stroll: number;
}
export interface Built {
  id: number;
  work_left: number;
  work_total: number;
  kind: BuildingKind;
  col: number;
  level: number;
  wanted: number;
  hp: number;
  fire: number;
}

/** The text of a save in tests/fixtures. */
export const read = (name: string) =>
  readFileSync(new URL(`../fixtures/${name}.colossus.json`, import.meta.url), 'utf8');

/** The same journey, but we are in the middle of the Fallen City. */
export function inTheRuins(state: State, ruins: Partial<Ruins>): void {
  const { route } = state;
  route.leg.biome = 'ruins';
  for (const site of route.sites) site.biome = 'ruins';
  state.lands = { leg: route.index, ruins: { beds: 0, ...ruins } };
}

/** Noon, when the sun does its worst, and the middle of the night, in ticks since the morning began. */
export const NOON = 1_000;
export const MIDNIGHT = 2_600;

/**
 * The same journey, but we are in the middle of the Dune Sea: with ribs so many
 * units ahead, and so many of the Dry under them.
 */
export function inTheDunes(
  state: State,
  {
    ribs,
    time = NOON,
    ...desert
  }: Partial<Desert> & { ribs: readonly (readonly [ahead: number, lie: number])[]; time?: number },
): void {
  const { route, beast } = state;
  Object.assign(route.leg, { biome: 'desert', start: beast.x - 1_000_000, length: 4_000_000 });
  // Whoever gathers beside the mounds wakes them.
  route.sites = [];
  route.marks = ribs.map(([ahead, sleepers]) => ({
    kind: 'ribs',
    x: beast.x + ahead * 1_000,
    state: 'idle',
    sleepers,
  }));
  state.lands = { leg: route.index, desert };
  underSky(state, time);
}

/**
 * The same journey `time` ticks after the beginning of the morning, and in the
 * middle of some weather, or so many units `ahead` of it. It is `long` units.
 */
export function underSky(state: State, time: number, weather?: Weather, ahead = -600, long = 1_200): void {
  const from = state.beast.x + ahead * 1_000;
  const there = ahead > 0 ? 'Ahead' : 'Here';
  const front = weather && { kind: weather, from, to: from + long * 1_000, state: there, gust: 40 };
  state.sky = front ? { time, front } : { time };
}

/**
 * The same journey, but we are in the Sporewood, so many units before its edge.
 * The first so many of us are in bloom, and something has grown on every tent for
 * `cap` ticks.
 */
export function inTheWood(
  state: State,
  { ahead, blooms, cap = 0 }: { ahead: number; blooms: number; cap?: number },
): void {
  const { route, beast, people, town } = state;
  route.leg.biome = 'fungal';
  Object.assign(route.leg, { start: beast.x - 1_000_000, length: 1_000_000 + ahead * 1_000 });
  route.sites = [];
  Object.assign(beast, { pace: 'steady', motion: 'walking', speed: 2_000 });
  state.lands = { leg: route.index, ruins: {} };
  people.forEach((person, i) => {
    const bloom = i < blooms ? { source: 'cap', falls: null, held: null, torn: false } : null;
    Object.assign(person, { x: i * 9_000 - 60_000, level: 0, place: 'back', act: { Stand: { left: 20 } }, bloom });
  });
  for (const house of town.buildings) if (house.kind === 'tent') Object.assign(house, { cap });
}

/** From the middle of a deep to its ends, units. */
const DEEP_HALF = 210;

/**
 * The same journey, but we are out on the Shallow Sea, so many units before a deep.
 * With `holds` permille of the comfortable load we would get across dry right now.
 */
export function inTheSea(state: State, { ahead, holds }: { ahead: number; holds: number }): void {
  const { route, beast } = state;
  Object.assign(route.leg, { biome: 'sea', start: beast.x - 1_000_000, length: 4_000_000 });
  route.sites = [];
  Object.assign(beast, { pace: 'steady', motion: 'walking', speed: 2_000 });
  const x = beast.x + (ahead + DEEP_HALF) * 1_000;
  route.marks = [{ kind: 'deep', x, state: 'idle', sleepers: 0, holds }];
  state.lands = { leg: route.index };
}

/** The text of a changed journey. Only a save of an older version may be edited, see save.rs. */
export function changed(text: string, change: (state: State) => void): string {
  const file = JSON.parse(text) as { version: number; state: State };
  change(file.state);
  return JSON.stringify({ ...file, version: 6 });
}
