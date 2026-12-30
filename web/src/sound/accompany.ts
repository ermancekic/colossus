import { isFrozen } from '../game/ending';
import type { FoeKind, Hud } from '../generated/types';
import type { Shot, ViewState } from '../game/view-state';
import type { GameSession } from '../sim/contract';
import { sounds } from '.';
import { Conductor, type Plot } from './score';

/** Whom to fight, and whom rather not: those have a music of their own. */
const FIGHTERS: ReadonlySet<FoeKind> = new Set<FoeKind>([
  'hound',
  'reaver',
  'archer',
  'butcher',
  'cart',
  'troll',
  'heron',
  'old_heron',
]);
const DREADED: ReadonlySet<FoeKind> = new Set<FoeKind>(['hushed', 'dry', 'host']);
/** One of these alone is worth the drums. Of the others it takes a few: a scout is no battle. */
const GREAT: ReadonlySet<FoeKind> = new Set<FoeKind>(['butcher', 'cart', 'troll', 'old_heron']);
const A_FEW = 2;
/** Ticks before the first of them is here in which the drums begin already. */
const SOON = 60;
/** Ticks a second. */
const TICKS = 10;
/** How often it is asked for, in milliseconds, and how long the story by the fire lasts. */
const EVERY_MS = 250;
const CIRCLE_MS = 24_000;

/** What of all that is going on the music needs to know. `still`: the beast has frozen to death, and it is over. */
export function plotOf(hud: Hud, shot: Shot, circle: boolean, still = false): Plot {
  const { war, hounds, route, frost, sky, beast, outcome } = hud;
  const fighting = war.here.filter(({ kind }) => FIGHTERS.has(kind));
  const many = fighting.reduce((sum, { count }) => sum + count, 0);
  const near = war.aboard + war.climbing + war.on_ground > 0 || (war.coming?.ticks ?? Infinity) < SOON;
  const great = fighting.some(({ kind }) => GREAT.has(kind));
  const wyrmComes = war.coming?.foes.some(({ kind }) => kind === 'wyrm') ?? false;
  const arrived = outcome?.kind === 'arrived' || outcome?.kind === 'arrived_red';
  return {
    shot,
    outcome: outcome && (arrived ? 'arrived' : isFrozen(outcome) && shot === 'freezing' && !still ? 'dies' : 'lost'),
    leg: route.leg,
    biome: route.biome,
    last: route.leg === route.legs - 1,
    night: sky.part === 'night',
    stage: beast.stage,
    fight: near && (great || many >= A_FEW),
    wyrm: war.wyrm !== null,
    dread: war.here.some(({ kind }) => DREADED.has(kind)),
    coming: wyrmComes ? 'wyrm' : war.coming !== null || hounds.coming !== null ? 'fight' : null,
    frost: frost.lead / TICKS,
    circle,
  };
}

let conductor: Conductor | null = null;

/** Lets the music go along with a journey, and the world fall silent while something else has the word. Returns what ends that. */
export function accompany(session: GameSession, view: ViewState): () => void {
  let circle = -Infinity;
  const forget = session.onEvents((events) => {
    if (events.some(({ ev }) => ev === 'evening_circle')) circle = performance.now() + CIRCLE_MS;
  });

  const listen = () => {
    // At the end the game stands still, but its music has only begun.
    const stands = session.speed.get() === 0 && session.hud.get().outcome === null;
    sounds.stillness = view.hushed.get() ? 'hushed' : stands ? 'paused' : 'none';
  };
  const stops = [session.speed.subscribe(listen), view.hushed.subscribe(listen)];
  listen();

  let timer: ReturnType<typeof setInterval> | undefined;
  const cancel = sounds.whenAwake((deck) => {
    conductor ??= new Conductor(deck);
    conductor.reset();
    let last = performance.now();
    timer = setInterval(() => {
      const now = performance.now();
      const plot = sounds.hears('music')
        ? plotOf(session.hud.get(), view.shot.get(), now < circle, view.still.get())
        : null;
      conductor!.update(plot, (now - last) / 1000);
      last = now;
    }, EVERY_MS);
  });
  return () => {
    clearInterval(timer);
    cancel();
    forget();
    for (const stop of stops) stop();
    sounds.stillness = 'none';
  };
}
