import { expect, test } from 'vitest';
import type { Hud, LandCause, LandReason, Named, Outcome } from '../../web/src/generated/types';
import { t } from '../../web/src/i18n';
import { adviceOf, callsOf, isHush } from '../../web/src/ui/play/Hush';
import { worriesOf } from '../../web/src/ui/play/told';

const reason = (cause: LandCause, count: number, change: number): LandReason => ({ cause, count, change });

test('the number of a land is explained in words: what drives it, then what holds it back', () => {
  const loud = { causes: [reason('pace', 1, 12), reason('drum', 1, 6), reason('building', 2, 10)] };
  expect(t.reasonsOfLand(loud, 'steady')).toEqual(['A steady walk, the drum, two building sites.']);
  const quieter = { causes: [reason('pace', 1, -25), reason('building', 1, 5)] };
  expect(t.reasonsOfLand(quieter, 'rest')).toEqual(['A building site.', 'What helps: we stand still.']);
  expect(t.reasonsOfLand({ causes: [] }, 'rest')).toEqual([]);
});

test('a fork tells what the land will cost us in time, and the tip only what of our town is to blame', () => {
  const { meets, meetsAbout } = t.gauges.stir;
  const [none, twice] = [
    { stops: 0, ticks: 0, rest: 0, amount: 0, hands: 0, road: 1_200 },
    { stops: 2, ticks: 296, rest: 0, amount: 0, hands: 0, road: 1_200 },
  ];
  expect(meets(none)).toBe('They listen. We are quiet enough.');
  expect(meets(twice)).toBe('They listen: about 2 stops, 0:30');
  expect(meets({ stops: 1, ticks: 148, rest: 0, amount: 0, hands: 0 })).toBe('They listen: about 1 stop, 0:15');
  expect(meetsAbout(none, [])).toBe('At a steady walk we get through before anybody wakes.');
  expect(meetsAbout(twice, [reason('creaking', 3, 3)])).not.toMatch(/drum|site/);
  expect(meetsAbout(twice, [reason('creaking', 3, 3)])).toContain('(W)');
  expect(meetsAbout(twice, [reason('drum', 1, 6)])).toContain('Take the drummer off it.');
});

test('a fork tells that the beast is too tired for the dunes before it tells how hot they are', () => {
  const { meets, meetsAbout } = t.gauges.heat;
  const fresh = { stops: 0, ticks: 0, rest: 0, amount: 0, hands: 0, road: 1_240 };
  expect(meets(fresh)).toBe('Hot, but we get through.');
  expect(meets({ ...fresh, rest: 400 })).toBe('Too tired: rest 0:40 first');
  const both = { ...fresh, stops: 2, ticks: 260 };
  expect(meets(both)).toBe('Too hot: 2 stops in the shade, 0:26');
  expect(meetsAbout(both, [])).toContain('the road takes 2:30.');
  expect(meetsAbout({ ...both, rest: 400 }, [])).toMatch(/\(Q\) on this side[^]*Too hot: 2 stops/);
});

test('the warning names both ways to be quiet, and what the faster one costs', () => {
  const { remedy } = t.gauges.stir;
  expect(remedy({ still: false, holds: false })).toBe('Stand still (Q). Hold on (X) is faster, but nobody works.');
  expect(remedy({ still: true, holds: false })).toBe('Good. Hold on (X) is faster, but nobody works.');
  expect(remedy({ still: false, holds: true })).toBe('Stand still (Q), too.');
  expect(remedy({ still: true, holds: true })).not.toMatch(/\([QX]\)/);
});

test('the signs of the Fallen City count beds, not attackers', () => {
  const { signs } = t.lands.ruins;
  expect([signs?.crows?.[0], signs?.calm?.[0]]).toEqual(['Many beds', 'Few beds']);
  for (const sign of ['crows', 'calm'] as const) expect(signs?.[sign]?.[1]).toContain('up');
});

type Foes = Hud['war']['here'];
const HUSHED: Foes = [{ kind: 'hushed', count: 3 }];
const RINGER: Foes = [{ kind: 'ringer', count: 1 }];
const hud = (here: Foes, beast: object = {}, war: object = {}, awake = true) =>
  ({
    war: { here, coming: null, arms: false, ...war },
    beast: { pace: 'steady', motion: 'walking', bracing: false, ...beast },
    land: { gauge: 'stir', awake, ticks: null, causes: [] },
    sky: { weather: null },
    load: { sway: 0 },
    people: { on_ground: 0 },
    frost: { lead: 2_000 },
  }) as unknown as Hud;

test('against those who only listen the quiet buttons call, until it is done', () => {
  expect(callsOf(hud(HUSHED))).toEqual(['rest', 'brace']);
  expect(callsOf(hud(HUSHED, { pace: 'rest' }))).toEqual(['brace']);
  expect(callsOf(hud(HUSHED, { pace: 'rest', bracing: true }))).toEqual([]);
  // They have lost us already, or somebody has decided to be loud.
  expect(callsOf(hud(HUSHED, {}, {}, false))).toEqual([]);
  expect(callsOf(hud(HUSHED, {}, { arms: true }))).toEqual([]);
  expect(callsOf(hud([...HUSHED, ...RINGER], { pace: 'rest', bracing: true }))).toEqual(['horn']);
  // With the Frost at the tail nobody has the time to stand still.
  const cold = { frost: { lead: 130 } };
  expect(callsOf({ ...hud(HUSHED), ...cold } as Hud)).toEqual([]);
  expect(callsOf({ ...hud(HUSHED, { pace: 'rest' }), ...cold } as Hud)).toEqual(['steady']);
  expect(adviceOf({ ...hud(HUSHED), ...cold } as Hud)).toContain('Walk on (E)');
  expect(callsOf(hud(RINGER, {}, {}, false))).toEqual(['horn']);
  const mixed: Foes = [...HUSHED, { kind: 'crow', count: 2 }];
  expect([isHush(hud(mixed)), callsOf(hud(mixed))]).toEqual([false, []]);
});

test('that they are awake is said once, by the line that knows what helps', () => {
  const alerts = [{ code: 'stirring', level: 2 }];
  const told = (here: Foes, awake: boolean) =>
    worriesOf({ ...hud(here, {}, {}, awake), alerts } as unknown as Hud).map(({ code }) => code);
  expect(told(HUSHED, true)).toEqual([]);
  // Nobody has got up yet, or somebody else is here, whom that line does not know.
  expect(told([], false)).toEqual(['stirring']);
  expect(told([...HUSHED, { kind: 'crow', count: 2 }], true)).toEqual(['stirring']);
});

test('the end says of every land how we did where others failed', () => {
  const end = (passed: Outcome['record']['passed'], book: Partial<Named>[] = [], lost: object = {}) => {
    const outcome = { kind: 'arrived', cause: null, leaves: 1, record: { passed, book, tales: [], wyrms: 0 }, ...lost };
    return t.end.story(outcome as unknown as Outcome, 'Bramble', 3, [])[1];
  };
  const meadow = { biome: 'meadow', clean: true } as const;
  const highland = { biome: 'highland', clean: true } as const;
  const ruins = (clean: boolean) => ({ biome: 'ruins', clean }) as const;
  expect(end([meadow, ruins(true), ruins(true)])).toBe(
    'We did not think there was time. We were quieter than they were.',
  );
  expect(end([ruins(true), ruins(false)])).toBe('We were as loud as they were. But our town has legs.');
  // The short way is only paid for if somebody lies there.
  expect(end([meadow, meadow, highland], [{ fate: 'fell', leg: 1 }])).toContain('nobody asked for the price');
  expect(end([meadow, highland, meadow], [{ fate: 'fell', leg: 1 }])).toContain('and paid for it');
  const frozen = { kind: 'beast_died', cause: 'frost' };
  expect(end([meadow], [], frozen)).toBe('We, too, thought there was time.');
  // Lost on the third stretch: the way behind us ends with the second.
  expect(end([meadow, highland], [{ fate: 'fell', leg: 1 }], frozen)).toContain('and paid for it');
  // What is said with a smile in the valley is not said over graves.
  expect(end([ruins(false)], [], { cause: 'nobody_left' })).toBe('We were as loud as they were.');
  expect(end([ruins(true)], [], { cause: 'nobody_left' })).toBe('We were quieter than they were. It was not enough.');
  expect(end(undefined)).toBeUndefined();
});

test('nobody is sent to a single land for grass or berries', () => {
  const general = [
    ...Object.values(t.remedies),
    ...Object.values(t.beast.about),
    ...Object.values(t.hints).map(({ text }) => text),
    ...[true, false].flatMap((larder) => [true, false].map((grazes) => t.feedIt({ larder, grazes }))),
  ];
  for (const text of general) expect(text).not.toMatch(/Meadowlands|High Fells|[Bb]erries/);
});
