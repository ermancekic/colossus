/**
 * Saves shortly before something worth testing. They are not kept as files but
 * found anew in the journeys of `colossus trace`, so they follow the rules of
 * the simulation wherever these go.
 */
import { readFileSync } from 'node:fs';
import init, { Game } from '../../web/src/generated/colossus.js';
import type { BuildingKind, Command, Event, Hud, Placement } from '../../web/src/generated/types.ts';
import { colossus, type RecordedGame, type Trace } from './trace.ts';

await init({
  module_or_path: readFileSync(new URL('../../web/src/generated/colossus_bg.wasm', import.meta.url)),
});

/** What a file chooser takes. */
export interface Scene {
  readonly name: string;
  readonly mimeType: string;
  readonly buffer: Buffer;
  /** What it leads to if nobody interferes. */
  readonly hud: Hud;
}

type Wanted = (events: readonly Event[], hud: () => Hud, game: Game) => boolean;

let trace: Trace | undefined;
const journeys = () => (trace ??= JSON.parse(colossus('trace')) as Trace).games;

/** Plays a journey and stops after every tick, before the next commands. */
function* play({ options, commands }: RecordedGame): Generator<Game> {
  const game = new Game(JSON.stringify(options));
  let next = 0;
  for (let tick = 0; ; tick++) {
    yield game;
    for (; commands[next]?.[0] === tick; next++) game.command(JSON.stringify(commands[next]![1]));
    game.step(1);
  }
}

function saveAfter(journey: RecordedGame, ticks: number): string {
  let tick = 0;
  for (const game of play(journey)) if (tick++ === ticks) return game.save();
  throw new Error('a journey never ends by itself');
}

const asScene = (name: string, save: string, hud: Hud): Scene => ({
  name: `${name}.colossus.json`,
  mimeType: 'application/json',
  buffer: Buffer.from(save),
  hud,
});

const eventsOf = (game: Game) => JSON.parse(game.take_events() || '[]') as Event[];
const hudOf = (game: Game) => JSON.parse(game.hud()) as Hud;

/**
 * `lead` ticks before the first tick of any journey whose events, or what came
 * of them, are wanted. It has to come without the player of that journey, too.
 */
export function scene(name: string, lead: number, wanted: Wanted): Scene {
  for (const journey of journeys()) {
    let tick = -1;
    for (const game of play(journey)) {
      if (++tick === journey.hashes.length * trace!.every) break;
      const events = eventsOf(game);
      if (events.length === 0 || tick < lead || !wanted(events, () => hudOf(game), game)) continue;
      const save = saveAfter(journey, tick - lead);
      const alone = Game.load(save);
      if (lead === 0) return asScene(name, save, hudOf(alone));
      for (let left = lead; left > 0; left--) {
        alone.step(1);
        if (wanted(eventsOf(alone), () => hudOf(alone), alone)) return asScene(name, save, hudOf(alone));
      }
    }
  }
  throw new Error(`no journey of the trace comes to: ${name}`);
}

/** What happens in this time if the command is given now, and how things are then. */
export function foresee(game: Game, command: Command, ticks: number): { events: Event[]; hud: Hud } {
  const trial = Game.load(game.save());
  trial.command(JSON.stringify(command));
  trial.step(ticks);
  return { events: eventsOf(trial), hud: hudOf(trial) };
}

/** Enough strength for whatever a test asks of the beast, in permille. */
export const STURDY = 400;

/** There is a place for this building, everything it needs, and nobody who disturbs the work. */
export const readyFor = (kind: BuildingKind): Scene =>
  scene(`ready for ${kind}`, 0, (_events, hud, game) => {
    const { missing, spots } = JSON.parse(game.placement(JSON.stringify(kind))) as Placement;
    if (missing.some((amount) => amount > 0) || spots.every((spot) => spot.blocked !== null)) return false;
    const { war, beast, people } = hud();
    const peace = war.coming === null && war.here.length === 0 && beast.demand === null;
    return peace && beast.stamina > STURDY && people.idle > 1;
  });

/** Lets a journey go on by itself, only fed and scratched, until the summary is wanted. */
export function playOn(name: string, save: string, wanted: (hud: Hud) => boolean): Scene {
  const game = Game.load(save);
  for (let rounds = 0; rounds < 1_000; rounds++) {
    const hud = hudOf(game);
    if (wanted(hud)) return asScene(name, game.save(), hud);
    if (hud.outcome) break;
    for (const command of ['{"do":"feed"}', '{"do":"pet"}']) game.command(command);
    game.step(10);
  }
  throw new Error(`the journey does not come to: ${name}`);
}
