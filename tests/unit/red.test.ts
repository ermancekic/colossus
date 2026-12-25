import { describe, expect, it } from 'vitest';
import { Head } from '../../web/src/generated/layout';
import { Tide } from '../../web/src/world/red/tide';
import { Timeline } from '../../web/src/world/red/timeline';
import type { Moment } from '../../web/src/world/scene';

describe('tide', () => {
  const at = (stage: number, clock: number): Moment => {
    const current = new Int32Array(64);
    current[Head.Stage] = stage;
    return { frame: { previous: current, current, alpha: 1, serial: 0 }, clock } as unknown as Moment;
  };

  it('starts as red as the journey it is shown with', () => {
    const tide = new Tide();
    tide.update(at(2, 5000));
    expect(tide).toMatchObject({ stained: 1, crimson: 1, reign: 0 });
  });

  it('creeps in and goes back just as slowly', () => {
    const tide = new Tide();
    tide.update(at(0, 0));
    tide.update(at(3, 1000));
    expect(tide.crimson).toBeGreaterThan(0);
    expect(tide.crimson).toBeLessThan(0.05);
    tide.update(at(3, 60_000));
    expect(tide.reign).toBe(1);
    tide.update(at(1, 61_000));
    expect(tide.reign).toBeGreaterThan(0.95);
    expect(tide.stained).toBe(1);
  });
});

describe('timeline', () => {
  it('passes every moment once, whatever the length of the pictures', () => {
    for (const step of [7, 16, 33, 250]) {
      const line = new Timeline();
      line.start();
      let [begun, struck, ends] = [0, 0, 0];
      while (line.advance(step, 1000)) {
        if (line.passes(0)) begun++;
        if (line.passes(400)) struck++;
        if (line.over) ends++;
      }
      expect([begun, struck, ends]).toEqual([1, 1, 1]);
    }
  });

  it('begins only once while the game stands still', () => {
    const line = new Timeline();
    line.start();
    let begun = 0;
    for (let i = 0; i < 5; i++) if (line.advance(0, 1000) && line.passes(0)) begun++;
    expect(begun).toBe(1);
    expect(line.age).toBe(0);
  });

  it('spreads a stream evenly', () => {
    const line = new Timeline();
    line.start();
    let count = 0;
    while (line.advance(16, 1000)) count += line.every(10);
    expect(count).toBeGreaterThan(95);
    expect(count).toBeLessThan(105);
  });

  it('does nothing before it is started', () => {
    const line = new Timeline();
    expect(line.advance(16, 1000)).toBe(false);
  });
});
