import { expect, test } from 'vitest';
import type { Absence, EncounterHud, Reject, SiteInfo } from '../../web/src/generated/types';
import { isRisky } from '../../web/src/game/risk';
import { t } from '../../web/src/i18n';
import { awaits, isBeyondUs, lookOf, prospectOf } from '../../web/src/ui/play/prospect';

/** Berries that nobody has asked for yet, close by. */
const site = (changes: Partial<SiteInfo> = {}): SiteInfo => ({
  id: 1,
  kind: 'berries',
  biome: 'meadow',
  good: 'food',
  amount: 30,
  max: 30,
  crew: [],
  ahead: 100,
  marked: false,
  chance: 'now',
  comes_in: null,
  leaves_in: 120,
  hands: 3,
  absent: [],
  bed: null,
  hindrance: null,
  ill: 0,
  mirage: false,
  wakes: 0,
  spores: 0,
  drifts: false,
  ...changes,
});
const told = (changes: Partial<SiteInfo>, lies = false) => prospectOf(site(changes), lies).text;
const travellers = { kind: 'travellers', good: null, amount: 3, max: 3 } as const;

test('a place says one thing at a time: when a crew goes, or why it does not', () => {
  expect(told({})).toBe('Within reach for another 0:12.');
  expect(told({ leaves_in: null })).toBe('Within reach as long as we rest.');
  expect(told({ chance: 'coming', comes_in: 200 })).toBe('Within reach in 0:20.');
  expect(told({ chance: 'coming', comes_in: 200, marked: true })).toBe('A crew of 3 goes down in 0:20.');
  expect(told({ marked: true })).toBe('A crew of 3 is getting ready.');
  expect(told({ marked: true, crew: [{ id: 1, name: 'Wren' }] })).toBe('One of us is at it.');
  // They know best when to come home, and go again by themselves.
  expect(prospectOf(site({ marked: true, hindrance: 'danger' }), false)).toEqual({
    text: 'Our crew waits for the fight to end.',
    tone: 'open',
  });
  expect(told({ marked: true, hindrance: 'too_fast' })).toContain('too fast');
  const late = (amount: number) => prospectOf(site({ marked: true, chance: 'late', amount }), false).tone;
  expect([late(30), late(24)]).toEqual(['bad', 'open']);
  // Whoever sleeps now may be up by then.
  expect(told({ chance: 'coming', comes_in: 200, hindrance: 'no_hands' })).toBe('Within reach in 0:20.');
  expect(told({ chance: 'late' })).toContain('Too late');
  expect(told({ chance: 'gone', marked: true })).toBe('We are past it.');
  // Whoever lies there worn out cannot be told to rest.
  expect(told({ chance: 'late' }, true)).toBe('Out of reach.');
  expect(told({ marked: true, hindrance: 'too_fast' }, true)).toBe('Out of reach.');
  expect(told({}, true)).toBe('Within reach for another 0:12.');
});

test('a place names the reason when none of the gatherers is free', () => {
  const absent = (...list: [name: string, why: Absence][]) => {
    const people = list.map(([name, why], id) => ({ person: { id, name }, why }));
    return prospectOf(site({ marked: true, hands: 0, hindrance: 'no_hands', absent: people }), false);
  };
  expect(absent(['Tamsin', 'sleeps'], ['Finch', 'eats'], ['Rafe', 'sleeps'])).toEqual({
    text: 'Tamsin and Rafe sleep, Finch eats.',
    tone: 'bad',
    kept: true,
  });
  // No alarm while everything goes as it should.
  expect(absent(['Tamsin', 'brings'], ['Finch', 'brings'])).toEqual({
    text: 'They are bringing a load home.',
    tone: 'open',
    kept: true,
  });
  expect(absent(['Tamsin', 'sleeps'], ['Finch', 'brings'])).toEqual({
    text: 'Finch is bringing a load home, Tamsin sleeps.',
    tone: 'open',
    kept: true,
  });
});

test('travelers climb up to us, as many as there are beds', () => {
  expect(told({ ...travellers, marked: true, chance: 'coming', comes_in: 200 })).toBe(
    'They will climb up to us in 0:20.',
  );
  expect(told({ ...travellers, marked: true, hands: 2 })).toBe(
    '2 of them will climb up to us. There is no bed for more.',
  );
  expect(told({ ...travellers, hindrance: 'no_beds', hands: 0 })).toContain('no bed for them');
  const tent = { kind: 'tent', grade: 0, ticks: 80 } as const;
  expect(told({ ...travellers, marked: true, hands: 0, bed: tent })).toBe('They wait for the Tent, 0:08.');
  expect(told({ ...travellers, marked: true, hands: 0, bed: { ...tent, ticks: null } })).toBe(
    'They wait for the Tent.',
  );
  const cabin = { ...tent, grade: 1 };
  expect(told({ ...travellers, marked: true, hands: 0, bed: cabin })).toBe('They wait for the Cabin, 0:08.');
  expect(told({ ...travellers, marked: true, hands: 1, bed: tent })).toBe(
    '1 of them will climb up to us. More wait for the Tent, 0:08.',
  );
  expect(told({ ...travellers, amount: 0 })).toBe('Nobody is waiting there anymore.');
});

test('the token of a place shows whether it is chosen, within reach or over', () => {
  expect(lookOf(site())).toBe('reach');
  expect(lookOf(site({ chance: 'coming' }))).toBe('plain');
  expect(lookOf(site({ chance: 'late' }))).toBe('plain');
  expect(lookOf(site({ marked: true, chance: 'coming' }))).toBe('marked');
  expect(lookOf(site({ chance: 'gone' }))).toBe('spent');
  expect(lookOf(site({ amount: 0, marked: true }))).toBe('spent');
});

test('whoever waits by the road says who it is and when, and what we lack for it', () => {
  const lacks = (missing: number[]): Reject => ({ why: 'not_enough', missing }) as Reject;
  const scales = (blocked: (Reject | null)[], changes: Partial<EncounterHud> = {}) =>
    ({
      kind: 'weighing_house',
      state: 'waiting',
      arrives: 0,
      choices: [...blocked, null].map((why) => ({ blocked: why })),
      ...changes,
    }) as unknown as EncounterHud;
  const poor = [lacks([0, 2, 0, 0]), lacks([8, 0, 0, 0])];
  expect(awaits(scales(poor), false)).toBe(
    'The Weighing House. Whoever stops there needs something to give. We are short of 2 stone, or of 8 wood.',
  );
  expect(awaits(scales(poor), true)).toContain('until the fight is over');
  expect(awaits(scales(poor, { arrives: 200 }), false)).toBe('The Weighing House. We are there in 0:20.');
  expect(awaits(scales([{ why: 'no_beds' }]), false)).toContain('nothing we could do');
  // With one answer left the card comes and speaks for itself.
  expect([poor, [null, poor[1]!]].map((blocked) => isBeyondUs(scales(blocked)))).toEqual([true, false]);
  expect(isBeyondUs(scales(poor, { arrives: 1 }))).toBe(false);
});

test('a click on a place where somebody lies in the sand, or coughs, only looks at it', () => {
  expect([{}, { wakes: 3 }, { ill: 1 }, { wakes: null }].map((facts) => isRisky(site(facts)))).toEqual([
    false,
    true,
    true,
    false,
  ]);
  expect(t.site.byToken(false, true)).not.toBe(t.site.byToken(false, false));
});

test('nobody is sent down into the Frost', () => {
  expect(told({ hindrance: 'frost' })).toBe('Nobody climbs down into the Frost.');
});
