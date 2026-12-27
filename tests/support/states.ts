/** Saves of an older version, and what tests change in them. Also for the browser tests, so nothing here needs the game. */
import { readFileSync } from 'node:fs';
import type { Biome, BuildingKind, Encounter, Weather } from '../../web/src/generated/types.ts';

/** The parts of a save that tests change. */
export interface State {
  beast: { x: number; anger: number; motion: string; motion_age: number; motion_len: number };
  town: { buildings: Built[]; next_id: number };
  stores: { amounts: [wood: number, stone: number, food: number, herbs: number] };
  red: { level: number; stage: number };
  people: { job: number | null; place: string; level: number; x: number; act: unknown }[];
  route: { before: Biome | null; leg: { biome: Biome }; sites: { biome: Biome; kind: string }[]; index: number };
  tales: { wayside: { kind: Encounter; x: number; state: string; ending: string | null } | null };
  /** Only there once somebody has put it in: saves of old know of no land with rules of its own. */
  lands?: { leg: number; ruins: Partial<Ruins> };
  /** The same: the day begins in the morning, and the sky is clear. */
  sky?: { time: number; front?: { kind: Weather; from: number; to: number; state: string; gust: number } };
}
/** The Fallen City. */
export interface Ruins {
  stir: number;
  awake: boolean;
  empty: boolean;
  beds: number;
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

/** The text of a changed journey. Only a save of an older version may be edited, see save.rs. */
export function changed(text: string, change: (state: State) => void): string {
  const file = JSON.parse(text) as { version: number; state: State };
  change(file.state);
  return JSON.stringify({ ...file, version: 6 });
}
