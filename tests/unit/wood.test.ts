/** The Sporewood: what is seen of it, and what the interface makes of its rules. */
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { fx } from '../../web/src/assets/manifest';
import type { Hud } from '../../web/src/generated/types';
import { t } from '../../web/src/i18n';
import type { GameSession } from '../../web/src/sim/contract';
import { callsOf } from '../../web/src/ui/play/Hush';
import { residentIds } from '../../web/src/ui/play/tables';
import { againstHosts, edgeOf, isHosted } from '../../web/src/ui/play/wood';
import { edited, inTheWood, read } from '../support/journeys';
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

const wood = (facts: Parameters<typeof inTheWood>[1]): GameSession => {
  const session = edited(save, (state) => inTheWood(state, facts));
  session.setSpeed(1);
  return session;
};
const hudOf = (session: GameSession): Hud => session.hud.get();
/** Lets the time pass, without a browser that would do it. */
function pass(session: GameSession, ticks: number): void {
  for (let left = ticks; left > 0; left--) session.advance(100);
}

test('a cap grows on its roof', () => {
  const session = wood({ ahead: 40_000, blooms: 0, cap: 60 });
  screen.show(session);
  screen.run(300);
  const seen = new Set<number>();
  for (let i = 0; i < 20; i++) {
    const [cap] = screen.find('town', fx.cap);
    if (cap) seen.add(cap.texture.frame.x);
    screen.run(400);
  }
  expect(seen.size, 'it gets larger').toBeGreaterThan(1);
});

test('whoever is in bloom wears it on the head, and nobody else does', () => {
  const session = wood({ ahead: 40_000, blooms: 3 });
  screen.show(session);
  screen.run(300);
  const people = residentIds(session).map((id) => session.resident(id)!);
  expect(people.filter(({ bloom }) => bloom !== null)).toHaveLength(3);
  const shown = screen.find('town', fx.bloom).length;
  expect(shown).toBeGreaterThan(0);
  expect(shown).toBeLessThanOrEqual(3);
});

test('a click on a cap sends somebody at once, and opens no card', () => {
  const session = wood({ ahead: 40_000, blooms: 0, cap: 200 });
  screen.show(session);
  screen.run(300);
  const sent = vi.spyOn(session, 'send');
  const trims = () => sent.mock.calls.filter(([command]) => command.do === 'trim').length;
  // Along the roofs of the tents that stand on the back.
  for (let y = 560; y < 660 && trims() === 0; y += 6)
    for (let x = 560; x < 1100 && trims() === 0; x += 6) screen.click(x, y);
  expect(trims()).toBe(1);
  const house = sent.mock.calls.map(([command]) => command).find((command) => command.do === 'trim');
  expect(session.building(house!.building)!.cap!.hand).not.toBeNull();
});

test('the number counts people, and the edge says when it calls', () => {
  const session = wood({ ahead: 640, blooms: 4 });
  pass(session, 5);
  const { value, limit, edge } = hudOf(session).land!;
  expect(t.gauges.bloom.number(String(value), String(limit), false)).toBe(`4 in bloom, ${limit} can hold`);
  let ticks = 0;
  while (hudOf(session).land!.edge!.calls_in > 0) {
    pass(session, 1);
    ticks++;
  }
  expect(Math.abs(ticks - edge!.calls_in), 'what is promised is kept').toBeLessThan(12);
  expect(callsOf(hudOf(session))).toEqual(['brace']);
  const advice = t.gauges.bloom.edge.remedy(edgeOf(hudOf(session))!);
  expect(advice).toMatch(/^Hold on \(X\), and do not stop\. Out of the wood in 0:\d\d\.$/);
});

test('whoever follows the advice at the edge keeps everybody, and whoever does not loses them', () => {
  const lost = (follows: boolean): number => {
    const session = wood({ ahead: 460, blooms: 3 });
    let gone = 0;
    session.onEvents((events) => {
      for (const event of events) if (event.ev === 'person_lost' && event.loss === 'stayed') gone++;
    });
    for (let i = 0; i < 280; i++) {
      if (follows && callsOf(hudOf(session)).includes('brace')) session.send({ do: 'brace', on: true });
      pass(session, 1);
    }
    return gone;
  };
  expect(lost(true)).toBe(0);
  expect(lost(false)).toBe(3);
});

test('the advice at the edge changes with what we do', () => {
  const told = (facts: Partial<NonNullable<ReturnType<typeof edgeOf>>>) =>
    t.gauges.bloom.edge.remedy({
      calls: null,
      out: '0:18',
      tears: null,
      loose: 3,
      holds: false,
      lies: false,
      drops: false,
      ...facts,
    });
  expect(told({ holds: true, loose: 0, drops: true })).toBe(
    'Slow down (E), or it drops on the way. Out of the wood in 0:18.',
  );
  expect(told({ calls: '0:12' })).toBe('Then hold on (X), and do not stop.');
  expect(told({})).toBe('Hold on (X), and do not stop. Out of the wood in 0:18.');
  expect(told({ holds: true, loose: 0 })).toBe('Good. Do not stop. Out of the wood in 0:18.');
  expect(told({ holds: true, loose: 1 })).toContain('Nobody is left to hold the last one.');
  expect(told({ out: null, tears: '0:05' })).toBe('Walk (E)! They tear away in 0:05.');
  expect(told({ out: null, tears: '0:05', lies: true })).toBe('It cannot get up yet. Hold on (X), and feed it (F).');
  expect(told({ holds: true, loose: 0, tears: '0:05' })).toContain('We are too slow.');
  expect(told({ holds: true, loose: 0, tears: '0:00' })).toBe('We are too slow. They tear away now.');
});

test('against the Hosts everybody holds on first, then the beast shakes, and nobody is called to arms', () => {
  const hud = (war: object, bracing = false) =>
    ({
      beast: { bracing, motion: 'walking' },
      land: null,
      sky: { weather: null },
      route: { marks: [] },
      war: {
        coming: null,
        here: [{ kind: 'host', count: 6 }],
        aboard: 4,
        climbing: 0,
        arms: false,
        blows: { shake_off: 0, refused: [false, false, false, false] },
        ...war,
      },
    }) as unknown as Hud;
  const first = againstHosts(hud({}));
  expect([first.advice, first.calls]).toEqual(['Hold on (X), then shake them off (G).', true]);
  expect(callsOf(hud({}))).toEqual(['brace']);
  const holds = againstHosts(hud({}, true));
  expect([holds.advice, holds.calls]).toEqual(['Now shake them off (G).', false]);
  expect(againstHosts(hud({ aboard: 0 })).advice).toContain('(C)');
  expect(againstHosts(hud({ arms: true })).advice).toContain('Stand down (M)');
  const waits = againstHosts(hud({ blows: { shake_off: 230, refused: [] } }));
  expect([waits.advice, waits.left, waits.calls]).toEqual(['Do not fight them up here.', '0:23', false]);
  // They are not alone, or somebody else is announced: then it is a fight like any other.
  expect(
    isHosted(
      hud({
        here: [
          { kind: 'host', count: 2 },
          { kind: 'reaver', count: 1 },
        ],
      }),
    ),
  ).toBe(false);
});
