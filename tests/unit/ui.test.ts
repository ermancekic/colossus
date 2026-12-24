import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Event } from '../../web/src/generated/types';
import type { GameSession } from '../../web/src/sim/contract';
import { languages } from '../../web/src/i18n';
import { formats } from '../../web/src/i18n/format';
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
  emit({ ev: 'joined', names: ['Mara'] }, { ev: 'site_empty', site: 1 }, { ev: 'joined', names: ['Till', 'Birk'] });
  const [joined, empty, ...rest] = messages.list.get();
  expect(rest).toEqual([]);
  expect(empty).toMatchObject({ icon: 'info' });
  expect(joined).toMatchObject({ events: [{ names: ['Mara'] }, { names: ['Till', 'Birk'] }] });
});

test('different fates are not told in one sentence', () => {
  const { messages, emit } = eventSource();
  emit({ ev: 'person_lost', name: 'Mara', loss: 'fell' }, { ev: 'person_lost', name: 'Till', loss: 'starved' });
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
  const lost = (names: string[]) => names.map((name) => ({ ev: 'person_lost', name, loss: 'left_behind' }) as const);
  expect(languages.de.events.person_lost(lost(['Mara']), 'Zottel')).toBe('Mara ist zurückgeblieben.');
  expect(languages.de.events.person_lost(lost(['Mara', 'Till']), 'Zottel')).toBe('Mara und Till sind zurückgeblieben.');
  expect(languages.en.events.person_lost(lost(['Mara', 'Till']), 'Zottel')).toBe('Mara and Till were left behind.');
  const done = (['tent', 'house', 'tent'] as const).map((kind, id) => ({ ev: 'building_done', id, kind }) as const);
  expect(languages.de.events.building_done(done, 'Zottel')).toBe('Fertig gebaut: 2×\u00a0Zelt und Haus.');
});

test('numbers and times follow the language', () => {
  const [de, en] = [formats('de'), formats('en')];
  expect([de.number(12345), en.number(12345)]).toEqual(['12.345', '12,345']);
  expect([de.percent(-355), en.percent(-355)]).toEqual(['\u221236\u00a0%', '\u221236%']);
  expect([de.signed(3), de.signed(0), de.signed(-3)]).toEqual(['+3', '0', '\u22123']);
  expect(de.clock(1859)).toBe('3:05');
  expect([de.duration(251), de.duration(1859)]).toEqual(['26\u00a0s', '3\u00a0min']);
  expect(de.goods([10, 0, 0, 4], languages.de.goods)).toBe('10 Holz und 4 Kräuter');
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
  expect(layout.get()).toEqual({ scale: 2, width: 960, height: 540, compact: false });
  expect([fitScale(1366, 768), fitScale(2560, 1440), fitScale(3840, 2160)]).toEqual([2, 3, 4]);
  vi.unstubAllGlobals();
});
