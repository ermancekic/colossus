/** The Dune Sea: what the interface makes of its rules. */
import { beforeAll, expect, test } from 'vitest';
import type { Hud } from '../../web/src/generated/types';
import { t } from '../../web/src/i18n';
import {
  againstDry,
  comeAtNight,
  factsOf,
  hasteAbout,
  isDry,
  isRestful,
  nextOf,
  placeOf,
  signAt,
} from '../../web/src/ui/play/dunes';
import { sleepLine } from '../../web/src/ui/play/hour';
import { callsOf } from '../../web/src/ui/play/Hush';
import type { GameSession } from '../../web/src/sim/contract';
import { edited, inTheDunes, MIDNIGHT, read, type State } from '../support/journeys';
import { loadSimulation } from '../support/simulation';

beforeAll(loadSimulation);

/** Lets the time pass, without a browser that would do it. */
function pass(session: GameSession, ticks: number): Hud {
  for (let left = ticks; left > 0; left--) session.advance(100);
  return session.hud.get();
}

const dunes = (facts: Parameters<typeof inTheDunes>[1], more: (state: State) => void = () => {}): GameSession => {
  const session = edited(read('full-town'), (state) => {
    inTheDunes(state, facts);
    more(state);
  });
  session.setSpeed(1);
  return session;
};

/** Until it is so, and how long that took. */
function until(session: GameSession, happens: (hud: Hud) => boolean, most = 1_500): number {
  for (let ticks = 0; ticks < most; ticks += 2) {
    if (happens(session.hud.get())) return ticks;
    pass(session, 2);
  }
  throw new Error('it never happens');
}
/** The same, and what the game says then. */
const until0 = (session: GameSession, happens: (hud: Hud) => boolean): Hud => {
  until(session, happens);
  return session.hud.get();
};
const next = (session: GameSession) => nextOf(session.hud.get());
const go = (session: GameSession, pace: 'rest' | 'steady') => session.send({ do: 'set_pace', pace });

test('the time beside the heat always runs to what comes next, and is kept', () => {
  const session = dunes({ heat: 500_000, ribs: [[500, 0]] });
  const kept = (what: string) => {
    const told = next(session)!;
    expect(told.what).toBe(what);
    const took = until(session, (hud) => nextOf(hud)?.what !== what);
    expect(Math.abs(took - told.ticks), `${what}: ${took} instead of ${told.ticks}`).toBeLessThanOrEqual(15);
  };
  pass(session, 40);
  kept('shade');
  // Only in the middle of it, so that it does not roll out of the shade again.
  pass(session, 30);
  go(session, 'rest');
  until(session, (hud) => hud.land?.cools !== null);
  kept('cool');
  expect(next(session)).toBeNull();
  go(session, 'steady');
  pass(session, 20);
  kept('sun');
  // There is no other shade. Then it tells where the dunes end.
  expect(next(session)!.what).toBe('border');
});

test('at night it runs to the light, and nobody is asked to lie down', () => {
  const session = dunes({ time: MIDNIGHT, ribs: [[900, 4]] });
  const hud = pass(session, 10);
  expect(nextOf(hud)?.what).toBe('light');
  expect(sleepLine(hud)).toBeNull();
  expect(placeOf(hud)).toMatchObject({ icon: 'dry', wrong: false });
  expect(placeOf(hud)!.text).toMatch(/^They walk until it is light: \d:\d\d$/);
  expect(comeAtNight(hud)).toBe(true);
  go(session, 'rest');
  expect(placeOf(pass(session, 20))?.wrong).toBe(true);
});

test('whoever rests in the sun hears that this is no place for it, in the shade it depends on who lies there', () => {
  const at = (lie: number, ahead: number, still: boolean) => {
    const session = dunes({ heat: 400_000, ribs: [[ahead, lie]] });
    if (still) go(session, 'rest');
    return placeOf(pass(session, 30));
  };
  expect(at(0, 900, true)).toMatchObject({ icon: 'heat', wrong: true });
  expect(at(0, 900, false)).toBeNull();
  expect(at(0, 20, false)?.text).toContain('(Q)');
  expect(at(0, 20, true)).toBeNull();
  // Two of them come under the hooves first.
  expect(at(3, 60, false)).toMatchObject({ icon: 'stomp', does: { do: 'stomp' } });
  expect(at(3, 20, true)).toMatchObject({ icon: 'dry', wrong: true });
});

test('a beast that is too tired to get out again is not asked to wake them with a stomp', () => {
  const signs = new Map<boolean, Set<string | undefined>>();
  for (const stamina of [30_000, 45_000, 60_000, 300_000, 800_000]) {
    const session = dunes({ ribs: [[60, 6]] }, ({ beast }) => (beast.stamina = stamina));
    const hud = pass(session, 10);
    const tired = hud.alerts.some(({ code }) => code === 'trapped');
    signs.set(tired, (signs.get(tired) ?? new Set()).add(placeOf(hud)?.icon));
  }
  expect(signs).toEqual(
    new Map([
      [true, new Set(['dry'])],
      [false, new Set(['stomp'])],
    ]),
  );
});

test('whoever runs towards somebody in the shade is told to walk, before they hear it and once they are up', () => {
  const at = (lie: number, pace: 'steady' | 'fast') => {
    const session = dunes({ ribs: [[700, lie]] });
    atHome(session);
    session.send({ do: 'set_pace', pace });
    until(session, (hud) => (hud.land?.shade?.ticks ?? 0) < 120);
    return session;
  };
  const told = placeOf(at(6, 'fast').hud.get());
  expect(told).toMatchObject({ icon: 'dry', wrong: true, does: { do: 'set_pace', pace: 'steady' } });
  expect(told!.text).toContain('(E)');
  expect(placeOf(at(0, 'fast').hud.get())).toBeNull();
  expect(placeOf(at(6, 'steady').hud.get())).toBeNull();
  // Whoever does not listen hears it again.
  const session = at(6, 'fast');
  until(session, isDry);
  expect(againstDry(session.hud.get())).toMatchObject({ advice: 'Walk (E). They catch whoever runs.', calls: true });
  expect(callsOf(session.hud.get())).toEqual(['steady']);
  session.send({ do: 'set_pace', pace: 'steady' });
  expect(againstDry(pass(session, 5)).advice).not.toContain('runs');
});

test('nobody is sent into a hurry towards somebody who would hear it', () => {
  const hurries = (lie: number) => factsOf(pass(dunes({ heat: 600_000, ribs: [[500, lie]] }), 5)).hurries;
  expect([hurries(0), hurries(4)]).toEqual([true, false]);
  const tired = (stamina: number) =>
    hasteAbout(
      pass(
        dunes({ ribs: [[500, 0]] }, ({ beast }) => (beast.stamina = stamina)),
        5,
      ),
    );
  expect([tired(800_000), tired(400_000)]).toEqual([null, expect.stringContaining('50%')]);
});

test('nobody is asked to sit down by the fire where a rest is a mistake', () => {
  const EVENING = 2_150;
  const at = (ahead: number, lie: number, time: number) => {
    const session = dunes({ time, ribs: [[ahead, lie]] });
    return isRestful(pass(session, 5));
  };
  expect(at(900, 4, EVENING)).toBe(false);
  expect(at(20, 4, EVENING)).toBe(false);
  expect(at(20, 0, EVENING)).toBe(true);
  expect(at(900, 4, MIDNIGHT)).toBe(false);
  // Nobody is left who could come.
  expect(at(900, 0, MIDNIGHT)).toBe(true);
});

test('whoever is woken far ahead stays in the shade, and we walk past them', () => {
  const seen = { lies: false, dark: false, shaded: false, armed: false, aboard: false };
  expect(t.war.thirst({ ...seen, still: false })).toBe('Keep walking. They are too slow.');
  expect(t.war.thirst({ ...seen, still: true })).toBe('Walk on (E). They are too slow.');
  // A beast that is too tired to get past them does not go there.
  expect(t.war.thirst({ ...seen, still: false, spent: true })).toContain('(Q)');
  expect(t.war.thirst({ ...seen, still: true, spent: true })).not.toContain('(E)');
  expect(t.war.thirst({ ...seen, still: false, aboard: true })).toBe('Stop (Q) here. The light gets them.');
  // With the Frost behind us the light has to do it while we walk.
  expect(t.war.thirst({ ...seen, still: false, aboard: true, chased: true })).toBe('Walk on. The light gets them.');
  expect(t.war.thirst({ ...seen, still: true, aboard: true, chased: true })).toBe('Walk (E). The light gets them.');
});

test('whenever the words against them name the key to walk, that key hops, and never without them', () => {
  const session = dunes({ ribs: [[60, 6]] });
  const hud = until0(session, isDry);
  const words = new Map<string, boolean>();
  for (let i = 0; i < 1 << 9; i++) {
    const [dark, shaded, aboard, still, lies, spent, near, fast, comes] = Array.from({ length: 9 }, (_, bit) =>
      Boolean((i >> bit) & 1),
    );
    const { advice, calls } = againstDry({
      ...hud,
      land: { ...hud.land!, light: dark ? 300 : 0, out: shaded ? 80 : null },
      war: { ...hud.war, aboard: aboard ? 2 : 0, climbing: comes ? 1 : 0, on_ground: 1 },
      beast: { ...hud.beast, pace: still ? 'rest' : fast ? 'fast' : 'steady', motion: lies ? 'exhausted' : 'walking' },
      alerts: spent
        ? [{ code: 'trapped', level: 2, subject: null, people: [], buildings: [], missing: [0, 0, 0, 0] }]
        : [],
      frost: { ...hud.frost, lead: near ? 200 : 2_000 },
    });
    expect(calls, advice).toBe(advice.includes('(E)'));
    words.set(advice, calls);
  }
  // With the frost at our heels nobody waits for the light to do its work.
  expect(words.get('Walk (E). The light gets them.')).toBe(true);
  expect(words.get('Walk on. The light gets them.')).toBe(false);
  expect(words.get('Stop (Q) here. The light gets them.')).toBe(false);
});

/** Nobody is down there any more, and nobody stands guard. */
const atHome = (session: GameSession) => {
  session.send({ do: 'recall' });
  until(session, ({ people }) => people.on_ground === 0);
};
const unguarded = ({ town, people }: State) => {
  const posts = town.buildings.filter(({ kind }) => kind === 'guardhouse' || kind === 'nest');
  town.buildings = town.buildings.filter((building) => !posts.includes(building));
  for (const person of people) if (posts.some(({ id }) => id === person.job)) person.job = null;
};

test('whoever walks on into the light as advised loses less than whoever stays', () => {
  const costs = (follows: boolean) => {
    const session = dunes({ ribs: [[400, 6]] }, unguarded);
    atHome(session);
    until(session, (hud) => (hud.route.marks[0]?.ahead ?? 0) < 60);
    let harm = 0;
    session.onEvents((events) => {
      harm += events.filter(({ ev }) => ev === 'wounded' || ev === 'person_lost' || ev === 'dry_drinks').length;
    });
    go(session, 'rest');
    until(session, isDry);
    expect(callsOf(session.hud.get())).toEqual(['steady']);
    expect(againstDry(session.hud.get())).toMatchObject({ advice: 'Walk on (E), into the light.', spared: true });
    if (follows) {
      go(session, 'steady');
      pass(session, 10);
      expect(callsOf(session.hud.get())).toEqual([]);
    }
    pass(session, 400);
    return { harm, gone: !isDry(session.hud.get()) };
  };
  const [walks, stays] = [costs(true), costs(false)];
  expect(walks.gone).toBe(true);
  expect(walks.harm).toBeLessThan(stays.harm);
});

test('a beast whose strength ends in such a shade is told so while it can still rest before it', () => {
  const trapped = ({ alerts }: Hud) => alerts.find(({ code }) => code === 'trapped')?.level ?? 0;
  let told = 0;
  for (let stamina = 60_000; stamina <= 220_000; stamina += 10_000) {
    const session = dunes({ ribs: [[600, 4]] }, ({ beast }) => (beast.stamina = stamina));
    atHome(session);
    until(session, (hud) => trapped(hud) > 0 || hud.beast.motion === 'exhausted' || hud.land?.out !== null);
    if (trapped(session.hud.get()) !== 2) continue;
    told++;
    // Nobody who follows that advice hears at once that it was wrong.
    go(session, 'rest');
    until(session, ({ beast }) => beast.motion === 'resting');
    if (trapped(session.hud.get()) > 0) expect(placeOf(session.hud.get())).toBeNull();
    go(session, 'steady');
    // Whoever does not listen lies there, right beside them.
    until(session, ({ beast }) => beast.motion === 'exhausted');
    // The shade ends 120 units from its middle, and the beast is far longer than what is missing.
    expect(Math.abs(session.hud.get().route.marks[0]!.ahead), `with ${stamina}`).toBeLessThan(160);
  }
  expect(told).toBeGreaterThan(1);
  const { remedy } = t.gauges.heat.trapped;
  expect(remedy({ inside: false, still: false, dark: false })).toContain('(Q)');
  expect(remedy({ inside: true, still: false, dark: false })).not.toContain('(Q)');
});

test('the advice against the heat never sends anybody to a rest in the sun', () => {
  const facts = {
    ...{ shade: null, cools: false, still: false, next: '0:24', border: null, hurries: true },
    ...{ rest: null, slow: false, dark: false },
  };
  const { remedy } = t.gauges.heat;
  expect(remedy(facts)).toBe('Do not stop here. Shade in 0:24, sooner in a hurry\xa0(R).');
  expect(remedy({ ...facts, hurries: false })).not.toContain('(R)');
  expect(remedy({ ...facts, next: null, border: '0:31' })).toContain('We are through in 0:31');
  expect(remedy({ ...facts, shade: 0 })).toContain('(Q)');
  expect(remedy({ ...facts, shade: 3 })).toMatch(/\(Q\).*\(E\)/);
  // Unless it drops before that.
  expect(remedy({ ...facts, rest: '0:08' })).toBe('Rest (Q) for 0:08, or it drops on the way.');
  expect(remedy({ ...facts, cools: true, rest: '0:08', still: true })).toMatch(/^Good. Rest for 0:08.*\(E\)/);
  const session = dunes({ heat: 700_000, ribs: [[400, 2]] });
  const now = pass(session, 10);
  expect(factsOf(now)).toMatchObject({ shade: null, cools: false, still: false, border: null, rest: null });
  expect(now.alerts.some(({ code }) => code === 'heat')).toBe(true);
});

test('a worn-out beast in the sun gets to the shade if we do what we are told, and more often than in any other way', () => {
  const PACES = { Q: 'rest', E: 'steady' } as const;
  const drops = { told: 0, steady: 0, slow: 0 };
  const said = new Set<string>();
  // The heat may be too much for it as well, but that is over soon.
  const worn = ({ beast, land }: Hud) => beast.motion === 'exhausted' && !land?.awake;
  const walk = (stamina: number, ahead: number, way: keyof typeof drops) => {
    const session = dunes({ heat: 300_000, ribs: [[ahead, 0]] }, ({ beast }) => (beast.stamina = stamina));
    if (way === 'slow') session.send({ do: 'set_pace', pace: 'slow' });
    until(session, (hud) => {
      if (way === 'told' && hud.alerts.some(({ code }) => code === 'beast_tired') && !hud.land?.out) {
        const advice = t.gauges.heat.tired(factsOf(hud));
        said.add(advice.replace(/\d:\d\d/, '0:00'));
        const key = /^[^.]*\(([QE])\)/.exec(advice)?.[1] as keyof typeof PACES | undefined;
        if (key) session.send({ do: 'set_pace', pace: PACES[key] });
      }
      return hud.land?.out != null || worn(hud);
    });
    drops[way] += Number(worn(session.hud.get()));
  };
  for (let stamina = 15_000; stamina < 160_000; stamina += 15_000)
    for (const ahead of [350, 500, 650])
      for (const way of ['told', 'steady', 'slow'] as const) walk(stamina, ahead, way);
  expect(drops.told).toBe(0);
  expect(Math.min(drops.steady, drops.slow)).toBeGreaterThan(3);
  expect([...said].join()).toMatch(/Keep walking.*Rest \(Q\)|Rest \(Q\).*Keep walking/);
});

test('while it lies there worn out the time beside the heat runs to when it gets up, and that is kept', () => {
  // At dusk it takes longer than the strength it wins back now would tell.
  for (const time of [1_000, 2_150]) {
    const session = dunes({ heat: 300_000, time, ribs: [] }, ({ beast }) => (beast.stamina = 0));
    const told = nextOf(until0(session, ({ beast }) => beast.motion === 'exhausted'))!;
    expect(told.what).toBe('rises');
    const took = until(session, ({ beast }) => beast.motion !== 'exhausted');
    expect(Math.abs(took - told.ticks), `${took} instead of ${told.ticks}`).toBeLessThanOrEqual(20);
  }
});

test('every line about the dry fits below the belt of a small laptop', () => {
  const both = [true, false];
  const facts = (bits: number) => {
    const [lies, feeds, spent, still, dark, shaded, aboard, armed] = Array.from(
      { length: 8 },
      (_, i) => ((bits >> i) & 1) === 1,
    ) as [boolean, boolean, boolean, boolean, boolean, boolean, boolean, boolean];
    return { lies, feeds, spent, still, dark, shaded, aboard, armed, light: dark ? '1:24' : null };
  };
  expect(t.war.thirst({ ...facts(0), runs: true }).length).toBeLessThanOrEqual(36);
  for (let bits = 0; bits < 1 << 8; bits++) {
    const { armed, lies, ...others } = facts(bits);
    const advice = t.war.thirst({ armed, lies, ...others });
    expect(advice.length, advice).toBeLessThanOrEqual(36);
    if (armed) expect(advice).not.toContain('(M)');
    if (lies) expect(advice).not.toMatch(/\([EQWRVCG]\)/);
  }
  for (const awake of both) expect(t.gauges.heat.trapped.briefly.length + Number(awake)).toBeLessThanOrEqual(25);
});

test('a sign on the belt keeps clear of the tokens around it', () => {
  // Nothing there: in the middle. A token on the right, in the middle, and on both sides.
  expect(signAt(100, 32, [])).toBe(108);
  expect(signAt(100, 32, [130])).toBe(100);
  expect(signAt(100, 32, [100])).toBe(116);
  expect(signAt(100, 32, [116])).toBe(92);
});

test('the book says to whom somebody went, and keeps a line for a name that we sold', () => {
  const named = { look: 0, trade: null, joined: 0, brought: 0, built: 0, fate: null, leg: 0 };
  const lowell = { ...named, id: 1, name: 'Lowell', fate: 'fell', leg: 3 } as const;
  const una = { ...named, id: 2, name: 'Una', fate: 'stayed', leg: 5, to: 1 } as const;
  expect(t.book.fate(una, [lowell, una])).toBe('went to Lowell, stretch 6');
  const sold = { ...lowell, name: 'Somebody', sold: true };
  expect(t.book.name(sold)).toBe('a name that we sold');
  expect(t.book.fate(una, [sold, una])).toBe('went to a name that we sold, stretch 6');
  const lost = { ev: 'person_lost', name: 'Una', loss: 'stayed', to: 'Lowell', x: 0 } as const;
  expect(t.events.person_lost([lost], 'Bramble')).toBe('Una went to Lowell.');
});
