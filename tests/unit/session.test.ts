import { readFileSync } from 'node:fs';
import { beforeAll, expect, test, vi } from 'vitest';
import { createSession, loadSession } from '../../web/src/game/session';
import { Head } from '../../web/src/generated/layout';
import type { Event } from '../../web/src/generated/types';
import { t } from '../../web/src/i18n';
import { altarTrouble } from '../../web/src/ui/play/Deeds';
import { buildingIds } from '../../web/src/ui/play/tables';
import { loadSimulation } from '../support/simulation';

beforeAll(loadSimulation);

const start = () => createSession({ seed: 'session', beast_name: 'Heather', known: [] });

test('real time becomes ticks of 100 ms, the rest shows as progress between two frames', () => {
  const session = start();
  const { frame } = session;
  const serial = frame.serial;
  session.advance(60);
  expect(frame.serial).toBe(serial);
  expect(frame.alpha).toBeCloseTo(0.6);
  session.advance(60);
  expect(frame.serial).toBe(serial + 1);
  expect(frame.alpha).toBeCloseTo(0.2);
  expect(frame.current[Head.Tick]).toBe(1);
  expect(frame.previous[Head.Tick]).toBe(0);
});

test('speed multiplies time, and nothing moves while paused', () => {
  const session = start();
  session.setSpeed(3);
  session.advance(200);
  expect(session.frame.current[Head.Tick]).toBe(6);
  session.setSpeed(0);
  session.advance(5_000);
  expect(session.frame.current[Head.Tick]).toBe(6);
});

test('a long gap, like a hidden tab, is not made up for', () => {
  const session = start();
  session.advance(3_600_000);
  expect(session.frame.current[Head.Tick]).toBe(8);
  session.advance(100);
  expect(session.frame.current[Head.Tick]).toBe(9);
});

test('an accepted command shows at once, a refused one changes nothing', () => {
  const session = start();
  const heard: Event[] = [];
  const stop = session.onEvents((events) => heard.push(...events));
  const hash = session.hash();

  expect(session.send({ do: 'demolish', building: 9_999 })).toEqual({ ok: false, reject: { why: 'unknown_id' } });
  expect(session.hash()).toBe(hash);
  expect(heard).toEqual([]);

  session.setSpeed(0);
  expect(session.send({ do: 'set_pace', pace: 'fast' })).toEqual({ ok: true, reject: null });
  expect(session.hud.get().beast.pace).toBe('fast');
  expect(heard).toEqual([{ ev: 'pace_changed', pace: 'fast' }]);

  stop();
  session.send({ do: 'set_pace', pace: 'slow' });
  expect(heard).toHaveLength(1);
});

test('the summary is refreshed about five times a second', () => {
  const session = start();
  const refreshed = vi.fn();
  session.hud.subscribe(refreshed);
  for (let i = 0; i < 60; i++) session.advance(1000 / 60);
  expect(refreshed.mock.calls.length).toBeGreaterThanOrEqual(4);
  expect(refreshed.mock.calls.length).toBeLessThanOrEqual(6);
});

test('a loaded game goes on exactly like the saved one', () => {
  const session = start();
  session.advance(700);
  const loaded = loadSession(session.save());
  expect(loaded.beastName).toBe('Heather');
  for (const game of [session, loaded]) for (let i = 0; i < 300; i++) game.advance(100);
  expect(loaded.hash()).toBe(session.hash());
});

test('an improvement is told before it is paid for, and everything that can be improved has a word', () => {
  const session = start();
  const [cabin] = session.catalog.improved;
  const tent = buildingIds(session)
    .map((id) => session.building(id)!)
    .find(({ kind }) => kind === cabin!.kind)!;
  expect(tent).toMatchObject({ grade: 0, improvable: true, improving: false, name: null });
  const { load, spec } = session.improvement(tent.id)!;
  expect(spec).toEqual(cabin);
  expect(session.send({ do: 'improve', building: tent.id })).toEqual({ ok: true, reject: null });
  const { weight, comfort } = session.hud.get().load;
  expect(Math.trunc((weight * 1000) / comfort)).toBe(load);
  expect(session.improvement(tent.id)).toBeNull();
  for (const then of session.catalog.improved) {
    const now = session.catalog.buildings.find(({ kind }) => kind === then.kind)!;
    const { name, effect, gain, catch: but } = t.improve.better[then.kind]!;
    expect(t.called({ kind: then.kind, name: 'Una' })).toBe(`Una’s ${name}`);
    for (const text of [effect(then), gain(then, now), but]) expect(text).toMatch(/^(\d|[A-Z]).*[.?]$/);
    // Whatever is told in numbers is really more.
    for (const [more, less] of [
      [then.beds, now.beds],
      [then.slots, now.slots],
    ] as const)
      if (more > less) expect(gain(then, now)).toMatch(new RegExp(`${more} .*instead of ${less}`));
  }
});

test('nobody looks for an altar that is gone or not finished yet', () => {
  const file = new URL('../fixtures/red.colossus.json', import.meta.url);
  const session = loadSession(readFileSync(file, 'utf8'));
  const trouble = () => altarTrouble(session, session.hud.get().deeds);
  expect(trouble()).toBeNull();
  const altar = buildingIds(session)
    .map((id) => session.building(id)!)
    .find(({ kind }) => kind === 'altar')!;
  expect(session.send({ do: 'demolish', building: altar.id }).ok).toBe(true);
  expect(trouble()).toBe('gone');
  expect(session.send({ do: 'build', kind: 'altar', col: altar.col, level: 0 }).ok).toBe(true);
  expect(trouble()).toBe('unfinished');
});
