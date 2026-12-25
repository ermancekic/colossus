import { expect, test } from 'vitest';
import type { SiteInfo } from '../../web/src/generated/types';
import { lookOf, prospectOf } from '../../web/src/ui/play/prospect';

/** Berries that nobody has asked for yet, close by. */
const site = (changes: Partial<SiteInfo> = {}): SiteInfo => ({
  id: 1,
  kind: 'berries',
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
  hindrance: null,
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
  expect(told({ marked: true, hindrance: 'danger' })).toBe('Our crew waits for the fight to end.');
  expect(told({ marked: true, hindrance: 'too_fast' })).toContain('too fast');
  expect(told({ hindrance: 'no_hands' })).toContain('Nobody can go');
  // Whoever sleeps now may be up by then.
  expect(told({ chance: 'coming', comes_in: 200, hindrance: 'no_hands' })).toBe('Within reach in 0:20.');
  expect(told({ chance: 'late' })).toContain('Too late');
  expect(told({ chance: 'gone', marked: true })).toBe('We are past it.');
  // Whoever lies there worn out cannot be told to rest.
  expect(told({ chance: 'late' }, true)).toBe('Out of reach.');
  expect(told({ marked: true, hindrance: 'too_fast' }, true)).toBe('Out of reach.');
  expect(told({}, true)).toBe('Within reach for another 0:12.');
});

test('travelers climb up to us, as many as there are beds', () => {
  expect(told({ ...travellers, marked: true, chance: 'coming', comes_in: 200 })).toBe(
    'They will climb up to us in 0:20.',
  );
  expect(told({ ...travellers, marked: true, hands: 2 })).toBe(
    '2 of them will climb up to us. There is no bed for more.',
  );
  expect(told({ ...travellers, hindrance: 'no_beds', hands: 0 })).toContain('no free bed');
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
