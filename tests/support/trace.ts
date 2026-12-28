import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';
import type { Biome, Command, Event, NewGame } from '../../web/src/generated/types.ts';
import type { Game } from '../../web/src/generated/colossus.js';

/** What `colossus trace` prints, see crates/cli/src/trace.rs. */
export interface Trace {
  every: number;
  games: RecordedGame[];
}

export interface RecordedGame {
  options: NewGame;
  /** Ticks already done when the command was given, in order. */
  commands: [tick: number, command: Command][];
  /** One after every `every` ticks. */
  hashes: string[];
}

const root = new URL('../..', import.meta.url);

/** Runs the command line tool natively and returns what it prints. */
export function colossus(...args: string[]): string {
  return execFileSync('cargo', ['run', '--quiet', '--package', 'colossus-cli', '--', ...args], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 2 ** 28,
    env: { ...process.env, PATH: process.env.PATH + delimiter + join(homedir(), '.cargo', 'bin') },
  });
}

export interface Replay {
  /** Per game, like those of the trace. */
  hashes: string[][];
  /** Commands that were accepted, events that happened, attackers that came, lands on the way. */
  seen: string[];
}

/**
 * Plays the games of a trace again. Halfway through it saves, throws the game
 * away and goes on from the save. Also runs inside the browser, so it must not
 * use anything but its arguments. `listen` is told everything that happens.
 */
export function replay(Simulation: typeof Game, { every, games }: Trace, listen?: (event: Event) => void): Replay {
  const seen = new Set<string>();
  const hashes = games.map(({ options, commands, hashes: expected }) => {
    let game = new Simulation(JSON.stringify(options));
    const halfway = Math.floor(expected.length / 2);
    let next = 0;
    return expected.map((_, round) => {
      const end = (round + 1) * every;
      let tick = round * every;
      if (round === halfway) {
        const save = game.save();
        game.free();
        game = Simulation.load(save);
      }
      while (tick < end) {
        for (; commands[next]?.[0] === tick; next++) {
          const command = commands[next]![1];
          const { ok } = JSON.parse(game.command(JSON.stringify(command))) as { ok: boolean };
          if (ok) seen.add(command.do);
        }
        const until = Math.min(end, commands[next]?.[0] ?? end);
        game.step(until - tick);
        tick = until;
        for (const event of JSON.parse(game.take_events() || '[]') as Event[]) {
          seen.add(event.ev);
          listen?.(event);
          if (event.ev === 'raid_begins') for (const { kind } of event.foes) seen.add(kind);
          if (event.ev === 'leg_begins') seen.add(event.biome);
        }
      }
      return game.hash();
    });
  });
  return { hashes, seen: [...seen] };
}

/** A new command is missing here until somebody adds it: the type asks for all of them. */
const COMMANDS: Record<Command['do'], true> = {
  set_pace: true,
  mark_site: true,
  recall: true,
  choose_route: true,
  build: true,
  move: true,
  demolish: true,
  improve: true,
  set_workers: true,
  feed: true,
  pet: true,
  brace: true,
  set_reserve: true,
  discard: true,
  travel_on: true,
  bleed: true,
  goad: true,
  offer: true,
  stomp: true,
  toss: true,
  roar: true,
  shake_off: true,
  arms: true,
  decide: true,
  send_hands: true,
  burn_road: true,
  isolate: true,
  trim: true,
  let_grow: true,
};

/** Every land of the game. The type asks for a new one, too. */
const LANDS: Record<Biome, true> = { meadow: true, highland: true, ruins: true, desert: true, fungal: true, sea: true };

/** One sign at least of every part of the game, so that the comparison is worth something. */
const SIGNS: readonly (Event['ev'] | 'reaver' | 'wyrm')[] = [
  'land_warns',
  'hushed_wake',
  'hushed_lose_us',
  'ringer_wakes',
  'dry_rise',
  'cap_bursts',
  'deep_begins',
  'wave',
  'joined',
  'building_improved',
  'shake_ends',
  'raid_ends',
  'reaver',
  'wyrm',
  'foes_slain',
  'wounded',
  'person_lost',
  'buried',
  'fire_breaks_out',
  'hounds_gone',
  'encounter_begins',
  'encounter_ends',
  'red_rises',
  'offering_made',
  'ended',
  'day_turns',
  'weather_begins',
  'weather_ends',
];

/** What the games of a trace have to come across but did not. */
export const uncovered = ({ seen }: Replay): string[] =>
  [...Object.keys(COMMANDS), ...Object.keys(LANDS), ...SIGNS].filter((sign) => !seen.includes(sign));
