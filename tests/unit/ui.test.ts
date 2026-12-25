import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Event } from '../../web/src/generated/types';
import type { GameSession } from '../../web/src/sim/contract';
import { t } from '../../web/src/i18n';
import { same } from '../../web/src/ui/hooks';
import { Messages } from '../../web/src/ui/play/messages';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** A session that does nothing but pass on events. */
function eventSource() {
  let send: (events: readonly Event[]) => void = () => {};
  const session = { onEvents: (listener: typeof send) => ((send = listener), () => {}) } as unknown as GameSession;
  return { messages: new Messages(session), emit: (...events: Event[]) => send(events) };
}

test('events of the same kind that come together make one message', () => {
  const { messages, emit } = eventSource();
  emit({ ev: 'joined', names: ['Wren'] }, { ev: 'site_empty', site: 1 }, { ev: 'joined', names: ['Hob', 'Nell'] });
  const [joined, empty, ...rest] = messages.list.get();
  expect(rest).toEqual([]);
  expect(empty).toMatchObject({ icon: 'info' });
  expect(joined).toMatchObject({ events: [{ names: ['Wren'] }, { names: ['Hob', 'Nell'] }] });
});

test('different fates are not told in one sentence', () => {
  const { messages, emit } = eventSource();
  emit(
    { ev: 'person_lost', name: 'Wren', loss: 'fell', x: 0 },
    { ev: 'person_lost', name: 'Hob', loss: 'starved', x: 0 },
  );
  expect(messages.list.get()).toHaveLength(2);
});

test('only the latest messages stay, and not forever', () => {
  const { messages, emit } = eventSource();
  for (let id = 0; id < 9; id++) {
    emit({ ev: 'building_done', id, kind: 'tent' });
    vi.advanceTimersByTime(6_000);
  }
  expect(messages.list.get().length).toBeLessThanOrEqual(4);
  vi.advanceTimersByTime(60_000);
  expect(messages.list.get()).toEqual([]);
});

test('a refusal replaces the one before', () => {
  const { messages } = eventSource();
  messages.refuse({ why: 'no_lift' });
  messages.refuse({ why: 'no_beds' });
  expect(messages.list.get()).toMatchObject([{ reject: { why: 'no_beds' } }]);
});

test('sentences fit one and several people', () => {
  const lost = (names: string[]) => names.map((name) => ({ ev: 'person_lost', name, loss: 'shaken', x: 0 }) as const);
  expect(t.events.person_lost(lost(['Wren']), 'Bramble')).toBe('Wren was thrown off, and nobody saw where.');
  expect(t.events.person_lost(lost(['Wren', 'Hob']), 'Bramble')).toBe(
    'Wren and Hob were thrown off, and nobody saw where.',
  );
  const done = (['tent', 'house', 'tent'] as const).map((kind, id) => ({ ev: 'building_done', id, kind }) as const);
  expect(t.events.building_done(done, 'Bramble')).toBe('Finished: 2×\u00a0Tent and House.');
});

test('every tale and every ending fits on its card and names everybody', () => {
  const facts = { beast: 'Bramble', joined: ['Wren', 'Hob'], lost: ['Nell'] };
  const texts = [
    ...Object.values(t.tales).map((tale) => tale.text(facts.beast)),
    ...Object.values(t.endings).map((ending) => ending(facts)),
  ];
  for (const text of texts) {
    expect(text).toMatch(/^[A-Z“].*[.?!]$/);
    expect(text).not.toMatch(/undefined| {2}/);
    expect(text.length, text).toBeLessThanOrEqual(300);
  }
  expect(t.endings.well_rope_torn(facts)).toContain('Nell');
});

test('numbers, times and goods', () => {
  const { number, percent, signed, clock, duration, goods } = t.format;
  expect(number(12345)).toBe('12,345');
  expect(percent(-355)).toBe('\u221236%');
  expect([signed(3), signed(0), signed(-3)]).toEqual(['+3', '0', '\u22123']);
  expect(clock(1859)).toBe('3:05');
  expect([duration(251), duration(1859)]).toEqual(['26\u00a0s', '3\u00a0min']);
  expect(goods([10, 0, 0, 4], t.goods)).toBe('10 wood and 4 herbs');
});

test('comparing plain data goes all the way down', () => {
  expect(same({ a: [1, { b: null }] }, { a: [1, { b: null }] })).toBe(true);
  expect(same({ a: [1, { b: null }] }, { a: [1, { b: 0 }] })).toBe(false);
  expect(same([1, 2], [1, 2, 3])).toBe(false);
  expect(same(null, {})).toBe(false);
});

test('the interface is enlarged by whole numbers that leave enough room', async () => {
  vi.stubGlobal('innerWidth', 1920);
  vi.stubGlobal('innerHeight', 1080);
  vi.stubGlobal('devicePixelRatio', 1);
  vi.stubGlobal('addEventListener', () => {});
  const { fitScale, layout } = await import('../../web/src/ui/scale');
  expect(layout.get()).toEqual({ scale: 2, width: 960, height: 540, compact: false, bar: 108 });
  expect([fitScale(1366, 768), fitScale(2560, 1440), fitScale(3840, 2160)]).toEqual([2, 3, 4]);
  vi.unstubAllGlobals();
});
