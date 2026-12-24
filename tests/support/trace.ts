import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';
import type { Command, NewGame } from '../../web/src/generated/types.ts';
import type { Game } from '../../web/src/generated/colossus.js';

/** What `colossus trace` prints, see crates/cli/src/trace.rs. */
export interface Trace {
  every: number;
  games: { options: NewGame; commands: [tick: number, command: Command][]; hashes: string[] }[];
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

/**
 * Plays the games of a trace again and returns the hashes. Halfway through it
 * saves, throws the game away and goes on from the save. Also runs inside the
 * browser, so it must not use anything but its arguments.
 */
export function replay(Simulation: typeof Game, { every, games }: Trace): string[][] {
  return games.map(({ options, commands, hashes }) => {
    let game = new Simulation(JSON.stringify(options));
    const halfway = Math.floor(hashes.length / 2);
    let next = 0;
    return hashes.map((_, round) => {
      const end = (round + 1) * every;
      let tick = round * every;
      if (round === halfway) {
        const save = game.save();
        game.free();
        game = Simulation.load(save);
      }
      while (tick < end) {
        for (; commands[next]?.[0] === tick; next++) game.command(JSON.stringify(commands[next]![1]));
        const until = Math.min(end, commands[next]?.[0] ?? end);
        game.step(until - tick);
        tick = until;
      }
      return game.hash();
    });
  });
}
