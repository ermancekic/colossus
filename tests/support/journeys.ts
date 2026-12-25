import { readFileSync } from 'node:fs';
import { loadSession } from '../../web/src/game/session';
import type { Biome, BuildingKind, Encounter } from '../../web/src/generated/types';
import type { GameSession } from '../../web/src/sim/contract';

/** The parts of a save that tests change. */
export interface State {
  beast: { x: number; anger: number; motion: string; motion_age: number; motion_len: number };
  town: { buildings: Built[]; next_id: number };
  red: { level: number; stage: number };
  people: { job: number | null; place: string; level: number; x: number; act: unknown }[];
  route: { before: Biome | null; leg: { biome: Biome }; sites: { biome: Biome; kind: string }[] };
  tales: { wayside: { kind: Encounter; x: number; state: string; ending: string | null } | null };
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

/** A changed journey. Only a save of an older version may be edited, see save.rs. */
export function edited(text: string, change: (state: State) => void): GameSession {
  const file = JSON.parse(text) as { version: number; state: State };
  change(file.state);
  return loadSession(JSON.stringify({ ...file, version: 6 }));
}
