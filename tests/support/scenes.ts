/**
 * Saves shortly before something worth testing. They are not kept as files but
 * found anew in the journeys of `colossus trace`, so they follow the rules of
 * the simulation wherever these go.
 */
import { readFileSync } from 'node:fs';
import init, { Game } from '../../web/src/generated/colossus.js';
import type { Biome, BuildingKind, Command, Event, Hud, Placement } from '../../web/src/generated/types.ts';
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

/** The save of a scene right after this command. */
export function commanded({ buffer }: Scene, command: Command): string {
  const game = Game.load(buffer.toString());
  game.command(JSON.stringify(command));
  return game.save();
}

/** A journey that nobody has touched yet. */
export const beginning = (seed: string): string =>
  new Game(JSON.stringify({ seed, beast_name: 'Shaggs', known: [] })).save();

/** What this save is right now. */
export const asItIs = (save: string, name: string): Scene => asScene(name, save, hudOf(Game.load(save)));

/** The same in a journey that goes on from this save without a player, as long as it lasts. */
export function sceneAfter(save: string, name: string, lead: number, wanted: Wanted): Scene {
  const found = follow(save, name, lead, wanted);
  if (!found) throw new Error(`this journey never comes to: ${name}`);
  return found;
}

/** Worlds that `visited` looks at before it gives up, and ticks after the visit in each. */
const WORLDS = 60;
const STAYS = 600;

/**
 * The same after a visit to a land, see `colossus visit`. For what the few
 * recorded journeys may miss, whatever the balance.
 */
export function visited(land: Biome, occasion: string, name: string, lead: number, wanted: Wanted): Scene {
  for (let world = 0; world < WORLDS; world++) {
    const found = follow(colossus('visit', land, '--at', occasion, '--seed', `${world}`), name, lead, wanted, STAYS);
    if (found) return found;
  }
  throw new Error(`no visit comes to: ${name}`);
}

function follow(save: string, name: string, lead: number, wanted: Wanted, ticks = Infinity): Scene | null {
  const game = Game.load(save);
  const saves: string[] = [];
  for (let tick = 0; tick < ticks && !hudOf(game).outcome; tick++) {
    saves.push(game.save());
    if (saves.length > lead) saves.shift();
    game.step(1);
    if (wanted(eventsOf(game), () => hudOf(game), game)) return asScene(name, saves[0]!, hudOf(game));
  }
  return null;
}

/** For whatever only comes to pass in some of these. */
export function firstOf<T>(tries: readonly T[], find: (from: T) => Scene): Scene {
  let failed: unknown;
  for (const from of tries)
    try {
      return find(from);
    } catch (error) {
      failed = error;
    }
  throw failed;
}

/** What happens in this time if the command is given now, and how things are then. */
export function foresee(game: Game, command: Command, ticks: number): { events: Event[]; hud: Hud } {
  const trial = Game.load(game.save());
  trial.command(JSON.stringify(command));
  trial.step(ticks);
  return { events: eventsOf(trial), hud: hudOf(trial) };
}

/** The town of a fixture with these goods. A save of an older version may be edited, see save.rs. */
export function stocked(name: string, amounts: Goods): Scene {
  const file = JSON.parse(readFileSync(new URL(`../fixtures/${name}.colossus.json`, import.meta.url), 'utf8')) as {
    state: { stores: { amounts: Goods } };
  };
  file.state.stores.amounts = amounts;
  const game = Game.load(JSON.stringify({ ...file, version: 6 }));
  return asScene(`stocked ${name}`, game.save(), hudOf(game));
}
type Goods = Hud['stores']['amounts'];

/** Enough strength for whatever a test asks of the beast, in permille. */
export const STURDY = 400;

const DANGERS: ReadonlySet<Event['ev']> = new Set(['raid_coming', 'hounds_coming', 'demands_life']);
export const isPeaceful = (events: readonly Event[], { war, hounds, beast }: Hud): boolean =>
  !events.some(({ ev }) => DANGERS.has(ev)) &&
  !war.coming &&
  !war.arms &&
  war.here.length === 0 &&
  hounds.count === 0 &&
  beast.demand === null;

/** There is a place for this building, everything it needs, and hands that finish it in half a minute of peace. */
export const readyFor = (kind: BuildingKind): Scene =>
  scene(`ready for ${kind}`, 0, (_events, _hud, game) => {
    const { missing, spots } = JSON.parse(game.placement(JSON.stringify(kind))) as Placement;
    const spot = spots.find(({ blocked }) => blocked === null);
    if (!spot || missing.some((amount) => amount > 0)) return false;
    const { events, hud } = foresee(game, { do: 'build', kind, col: spot.col, level: spot.level }, 300);
    return isPeaceful(events, hud) && events.some((event) => event.ev === 'building_done' && event.kind === kind);
  });
