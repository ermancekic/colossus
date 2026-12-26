import { readFileSync } from 'node:fs';
import { loadSession } from '../../web/src/game/session';
import type { Biome, BuildingKind, Encounter, Weather } from '../../web/src/generated/types';
import type { GameSession } from '../../web/src/sim/contract';

/** The parts of a save that tests change. */
export interface State {
  beast: { x: number; anger: number; motion: string; motion_age: number; motion_len: number };
  town: { buildings: Built[]; next_id: number };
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

/** The same journey `time` ticks after the beginning of the morning, and in the middle of some weather. */
export function underSky(state: State, time: number, weather?: Weather): void {
  const { x } = state.beast;
  const front = weather && { kind: weather, from: x - 600_000, to: x + 600_000, state: 'Here', gust: 40 };
  state.sky = front ? { time, front } : { time };
}

/** A changed journey. Only a save of an older version may be edited, see save.rs. */
export function edited(text: string, change: (state: State) => void): GameSession {
  const file = JSON.parse(text) as { version: number; state: State };
  change(file.state);
  return loadSession(JSON.stringify({ ...file, version: 6 }));
}
