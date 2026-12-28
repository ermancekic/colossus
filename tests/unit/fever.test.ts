/** The Gray Fever: what is seen of it, and what is said about it. */
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { fx } from '../../web/src/assets/manifest';
import type { FeverHud, IllInfo } from '../../web/src/generated/types';
import { t } from '../../web/src/i18n';
import type { GameSession } from '../../web/src/sim/contract';
import { residentIds } from '../../web/src/ui/play/tables';
import { People } from '../../web/src/world/life/people';
import { edited, read, type State } from '../support/journeys';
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

/** Everybody stands around, and the first of them have the fever, so bad. Below 200 nobody knows it. No one else can catch it.
 * In a bed apart it is almost over. */
function sick(...severities: number[]): GameSession {
  return edited(save, (state: State) => {
    state.people.forEach((person, i) => {
      const severity = (severities[i] ?? 0) * 1_000;
      const act = { Stand: { left: 300 } };
      Object.assign(person, { x: i * 12_000 - 100_000, level: 0, place: 'back', job: null, act, immune: 99 });
      if (severity > 0) {
        const known = severity >= 200_000;
        const ill = {
          ailment: 'fever',
          severity,
          known,
          from: null,
          source: 'camp',
          eased: 0,
          burnt: 900_000,
          folded: null,
        };
        Object.assign(person, { ill });
      }
    });
    Object.assign(state, { plague: { going: true, known: true, last: 0, camp: null, gone: [] } });
  });
}

/** The people as they are drawn. */
function drawn(session: GameSession) {
  const seen = vi.spyOn(People.prototype, 'update');
  screen.show(session);
  screen.run(300);
  const people = seen.mock.instances[0] as unknown as People;
  seen.mockRestore();
  return people;
}

test('whoever coughs has a grey face, and whoever does not know it yet looks like everybody else', () => {
  const session = sick(900, 250, 100);
  const people = drawn(session);
  const [worst, first, hidden, well] = residentIds(session).map((id) => people.get(id)!.body.tint);
  expect([hidden, well]).toEqual([0xffffff, 0xffffff]);
  expect(first).toBeLessThan(0xffffff);
  expect(worst).toBeLessThan(first!);
  const [one, two, three] = residentIds(session).map((id) => session.resident(id)!);
  expect([one!.ill?.severity, two!.ill !== null, three!.ill]).toEqual([expect.any(Number), true, null]);
  expect(session.hud.get().fever).toMatchObject({ ill: 2, more: 1 });
});

test('the yellow rag hangs on the house it was hung on, until nobody is ill any more', () => {
  const session = sick(300);
  const house = session.hud.get().fever!.house!;
  const rags = () => screen.find('town', fx.rag);
  screen.show(session);
  screen.run(200);
  expect(rags()).toHaveLength(0);
  expect(session.send({ do: 'isolate', building: house, on: true }).ok).toBe(true);
  screen.run(200);
  expect(rags()).toHaveLength(1);
  // It takes somebody before the door, on a stool.
  let sat = false;
  for (let seconds = 0; seconds < 60 && session.hud.get().fever; seconds++) {
    screen.run(1_000);
    sat ||= screen.find('town', fx.stool).length > 0;
  }
  expect(session.hud.get().fever).toBeNull();
  expect(sat).toBe(true);
  screen.run(200);
  expect(rags()).toHaveLength(0);
});

// ---------------------------------------------------------------- words

const FEVER: FeverHud = {
  ill: 3,
  lie: 1,
  apart: 0,
  alone: 1,
  more: 2,
  dies_in: null,
  leaves_in: null,
  room: false,
  house: 7,
};

test('the worry says how many it will be soon, or who is in danger, and never both', () => {
  const told = (changes: Partial<FeverHud>) => t.fever.alert({ ...FEVER, ...changes }, 'Hob');
  expect(told({})).toBe('Fever: 3 sick, soon 5');
  expect(told({ more: 0 })).toBe('Fever: 3 sick');
  expect(told({ dies_in: 400 })).toBe('Hob is dying of the fever: 0:40');
  expect(told({ leaves_in: 200, dies_in: 400 })).toBe('Hob has folded the blanket: 0:20');
  expect(told({ ill: 0 })).toBe('Nobody coughs, but it is not over');
});

test('the advice names one house, by those who sleep there, and nothing that does not help', () => {
  const told = (changes: Partial<FeverHud>, house: string | null = null, names: string[] = [], cured = false) =>
    t.fever.remedy({ ...FEVER, ...changes }, house, names, cured);
  expect(told({}, 'the House', [], true)).toBe(
    'Our keepers have herbs for it. If it spreads, hang the yellow rag on the House.',
  );
  expect(told({}, 'the Tent', ['Hob', 'Nell'])).toBe('Hang the yellow rag on the Tent where Hob and Nell sleep.');
  expect(told({}, 'the House', ['Hob'])).toBe('Hang the yellow rag on the House where Hob sleeps.');
  expect(told({}, 'Lowell’s Cabin')).toBe('Hang the yellow rag on Lowell’s Cabin.');
  expect(told({ room: true, apart: 3 })).toContain('burn itself out');
  expect(told({ room: true, apart: 1 })).toContain('a bed apart for each');
  expect(told({})).toContain('No house is left');
  expect(told({ dies_in: 100 })).toContain('herbs');
});

test('the card of somebody ill says from whom, what is done and how it ends', () => {
  const ILL: IllInfo = {
    ailment: 'fever',
    severity: 640,
    from: 'Nell',
    care: 'nobody',
    lies: true,
    well_in: null,
    lies_in: null,
    height_in: 1200,
    dies_in: null,
    leaves_in: null,
    herbs: 3,
  };
  const told = (changes: Partial<IllInfo>) => t.fever.person.course({ ...ILL, ...changes }).join(' ');
  expect(told({})).toBe('Nobody looks after them. At its worst in 2:00. Three herbs would cure it now.');
  expect(told({ care: 'rag', well_in: 900 })).toBe('Lies under the yellow rag. Well again in 1:30.');
  expect(told({ lies: false, lies_in: 300 })).toBe('Has to lie down in 0:30. Three herbs would cure it now.');
  // Too late for the rag: then it does not promise that all will be well.
  expect(told({ care: 'rag', well_in: 900, dies_in: 500 })).not.toContain('Well again');
});

test('what the yellow rag costs is said before it hangs', () => {
  const costs = (leave: number, come: number) =>
    t.fever.rag.costs({ on: false, beds: 2, leave, come, watcher: null, blocked: null });
  expect(costs(2, 1)).toBe('One of the sick moves in, two of us lose their beds.');
  expect(costs(0, 2)).toBe('Two of the sick move in, nobody loses a bed.');
});

test('one says from whom somebody has it', () => {
  const ill = { ev: 'fell_ill', resident: 1, ailment: 'fever', x: 0 } as const;
  const told = t.events.fell_ill(
    [
      { ...ill, name: 'Nell', from: 'Hob', source: 'person' },
      { ...ill, name: 'Bram', from: null, source: 'camp' },
    ],
    'Shaggs',
  );
  expect(told).toBe('Nell has it from Hob. Bram has brought the cough aboard.');
});
