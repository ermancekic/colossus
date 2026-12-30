/** The Shallow Sea: what is seen of it, and what the interface makes of its rules. */
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { fx, tide } from '../../web/src/assets/manifest';
import type { Event, Hud } from '../../web/src/generated/types';
import { t } from '../../web/src/i18n';
import type { DeepFacts } from '../../web/src/i18n/lands';
import type { GameSession } from '../../web/src/sim/contract';
import { callsOf } from '../../web/src/ui/play/Hush';
import { isFree, signAt } from '../../web/src/ui/play/dunes';
import { deepOf, isWading, isWashed } from '../../web/src/ui/play/tide';
import { edited, inTheSea, read } from '../support/journeys';
import { openScreen, type Screen } from '../support/screen';
import { loadSimulation } from '../support/simulation';

const save = read('full-town');
let screen: Screen;
beforeAll(async () => {
  await loadSimulation();
  screen = await openScreen();
});

const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
beforeEach(() => errors.mockClear());
afterEach(() => expect(errors).not.toHaveBeenCalled());

/** Nobody has a tale to tell, and all have come home. */
const sea = (facts: Parameters<typeof inTheSea>[1]): GameSession => {
  const session = edited(save, (state) => {
    inTheSea(state, facts);
    state.tales.wayside = null;
  });
  session.setSpeed(1);
  return session;
};
const hudOf = (session: GameSession): Hud => session.hud.get();
/** Lets the time pass, without a browser that would do it. */
function pass(session: GameSession, ticks: number): void {
  for (let left = ticks; left > 0; left--) session.advance(100);
}
/** Until we are out of the deep, and what has happened by then. */
function cross(session: GameSession, ahead: number): Event[] {
  const all: Event[] = [];
  session.onEvents((events) => all.push(...events));
  for (let i = 0; i < ahead / 2 + 400 && !all.some(({ ev }) => ev === 'deep_ends'); i++) pass(session, 1);
  return all;
}

const HEAVY = { ahead: 300, holds: 300 };
const LIGHT = { ahead: 300, holds: 2_000 };

test('the ring on the mark hangs the higher the heavier we are', () => {
  const ring = (facts: typeof HEAVY): number => {
    screen.show(sea(facts));
    screen.run(3_000);
    const [pole] = screen.find('behind', tide.gauge);
    expect(pole).toBeDefined();
    return pole!.parent!.children[1]!.y;
  };
  expect(ring(HEAVY)).toBeLessThan(ring(LIGHT) - 20);
});

test('what a wave takes drifts away behind us', () => {
  const session = sea({ ahead: 10, holds: 300 });
  screen.show(session);
  screen.run(300);
  expect(screen.find('front', fx.flotsam)).toHaveLength(0);
  let most = 0;
  for (let i = 0; i < 60; i++) {
    screen.run(300);
    most = Math.max(most, screen.find('front', fx.flotsam).length);
  }
  expect(most).toBeGreaterThan(0);
});

test('whoever does nothing loses what was told, and whoever throws enough away gets across dry', () => {
  const heedless = sea(HEAVY);
  pass(heedless, 2);
  const told = hudOf(heedless).land!.deep!;
  expect(told.over).toBeGreaterThan(200);
  const goods = (events: readonly Event[]) => events.flatMap((event) => (event.ev === 'deep_ends' ? [event] : []))[0]!;
  const lost = goods(cross(heedless, HEAVY.ahead));
  expect(lost.dry).toBe(false);
  // Meanwhile we have eaten something, and thrown nothing away.
  const sum = (all: readonly number[]) => all.reduce((a, b) => a + b, 0);
  expect(Math.abs(sum(lost.goods) - sum(told.takes))).toBeLessThan(0.35 * sum(told.takes));

  // So light that all our goods together are more than what is too much.
  const wise = sea({ ahead: 300, holds: 800 });
  pass(wise, 2);
  // A little more than has to be: a beast that gets tired carries less.
  const margin = ({ value, limit }: NonNullable<Hud['land']>) => limit! - value;
  for (let i = 0; i < 60 && margin(hudOf(wise).land!) < 40; i++) {
    const { amounts } = hudOf(wise).stores;
    const most = amounts.indexOf(Math.max(...amounts));
    wise.send({ do: 'discard', good: (['wood', 'stone', 'food', 'herbs'] as const)[most]!, amount: 5 });
    pass(wise, 1);
  }
  expect(hudOf(wise).land!.deep!.over).toBe(0);
  expect(goods(cross(wise, 300)).dry).toBe(true);
});

test('in a deep that is too much for us only one thing matters', () => {
  const session = sea({ ahead: 4, holds: 300 });
  pass(session, 4);
  expect([isWading(hudOf(session)), isWashed(hudOf(session))]).toEqual([true, true]);
  expect(callsOf(hudOf(session))).toEqual(['brace']);
  session.send({ do: 'brace', on: true });
  pass(session, 1);
  expect(callsOf(hudOf(session))).toEqual([]);

  const dry = sea({ ahead: 4, holds: 2_000 });
  pass(dry, 4);
  expect([isWading(hudOf(dry)), isWashed(hudOf(dry))]).toEqual([true, false]);
  expect(callsOf(hudOf(dry))).toEqual([]);
});

test('the advice before and in a deep changes with what we do', () => {
  const session = sea(HEAVY);
  pass(session, 2);
  const before = deepOf(hudOf(session))!;
  const { remedy, costs } = t.gauges.draft.worry;
  expect(remedy(before)).toMatch(/^Throw something overboard \(I\), or wait \d+:\d\d \(Q\)\.$/);
  expect(costs(before)).toMatch(/^It would cost \d+% health and \w+ goods(, and batter .+ houses)?\.$/);
  const told = (facts: Partial<DeepFacts>) => remedy({ ...before, ...facts });
  const price = (facts: Partial<DeepFacts>) => costs({ ...before, ...facts });
  expect(price({ chokes: null, pieces: 2, hurt: 0 })).toBe('It would cost two goods.');
  expect(price({ chokes: '3%', pieces: 1, hurt: 0 })).toBe('It would cost 3% health and one piece of our goods.');
  // The beds in there are gone as well.
  expect(price({ chokes: '3%', pieces: 40, hurt: 9 })).toContain('and 40 goods, and batter nine houses.');
  // Once we are in there it is too late to ask.
  expect(price({ time: null })).toBeUndefined();
  expect(told({ still: true })).toMatch(/^The ebb helps us: dry in /);
  const inside = { time: null, out: '0:18', wave: '0:04' };
  expect(told(inside)).toBe('Hold on (X), and do not stop. Out in 0:18.');
  expect(told({ ...inside, still: true })).toBe('Walk on (E), or one wave follows the other.');
  // Nobody is told to walk who cannot.
  expect(told({ ...inside, still: true, lies: true })).toBe('It cannot get up yet. Hold on (X).');
  expect(told({ ...inside, holds: true })).toContain('can still go overboard');
});

test('on the belt a number is whole or not there', () => {
  // A stretch of 56 pixels, and tokens of 22.
  expect(isFree(signAt(100, 56, []), [])).toBe(true);
  expect(isFree(signAt(100, 56, [128]), [128])).toBe(true);
  const crowded = [104, 126, 148];
  expect(isFree(signAt(100, 56, crowded), crowded)).toBe(false);
});
