import { describe, expect, it } from 'vitest';
import { isFrozen, toldIn } from '../../web/src/game/ending';
import { Head, HEAD_STRIDE } from '../../web/src/generated/layout';
import { BEAST_MOTION, type Outcome } from '../../web/src/generated/types';
import { Freezing, type Cue } from '../../web/src/world/beast/freezing';
import { valueAt } from '../../web/src/world/math';
import type { Moment } from '../../web/src/world/scene';

const STEP = 40;

/** A beast at the zero of the world, with the front of the Frost so many units from its centre. */
class Watched {
  readonly freezing = new Freezing();
  readonly cues: Cue[] = [];
  readonly #frame = new Int32Array(HEAD_STRIDE);
  #clock = 0;

  /** Lets time pass. `health` in permille. */
  pass(
    ms: number,
    { frost = -1e6, health = 1000, dies = false, told = dies as boolean, motion = 'walking' } = {},
  ): this {
    this.#frame[Head.Health] = health;
    this.#frame[Head.Motion] = BEAST_MOTION.indexOf(motion as (typeof BEAST_MOTION)[number]);
    for (let left = ms; left > 0; left -= STEP) {
      const moment = {
        frame: { previous: this.#frame, current: this.#frame, alpha: 1, serial: 0 },
        clock: (this.#clock += STEP),
        beastX: 0,
        frost,
      } as unknown as Moment;
      this.freezing.update(moment, dies, told);
      this.cues.push(...this.freezing.cues);
    }
    return this;
  }
}

const HERE = -60;

describe('the rime on a beast that lives', () => {
  it('comes with the Frost, piece by piece, the further the less life is left', () => {
    const beast = new Watched().pass(1000);
    expect(beast.freezing.front).toBe(-Infinity);
    const healthy = beast.pass(30_000, { frost: HERE, health: 950 }).freezing.front;
    expect(healthy).toBeGreaterThan(-218);
    expect(healthy).toBeLessThan(-130);
    const weak = beast.pass(60_000, { frost: HERE, health: 80 }).freezing.front;
    expect(weak).toBeGreaterThan(-20);
    expect(beast.cues.filter((cue) => cue === 'bites').length).toBeGreaterThan(3);
    // It is rime, and whatever stands there still stands there.
    expect([beast.freezing.solid, beast.freezing.taken(-200), beast.freezing.throes]).toEqual([0, 0, null]);
  });

  it('never gets far ahead of the Frost', () => {
    const beast = new Watched().pass(100).pass(60_000, { frost: -190, health: 10 });
    expect(beast.freezing.front).toBeLessThan(-80);
  });

  it('bursts off once the beast gets away', () => {
    const beast = new Watched().pass(100).pass(40_000, { frost: HERE, health: 300 }).pass(4_000);
    expect(beast.freezing.front).toBe(-Infinity);
    expect(beast.cues.filter((cue) => cue === 'bursts')).toHaveLength(1);
  });

  it('is there at once in a journey that goes on', () => {
    const { freezing, cues } = new Watched().pass(STEP, { frost: HERE, health: 500 });
    expect(freezing.front).toBeGreaterThan(-100);
    expect(cues).toEqual([]);
  });
});

describe('a beast that dies of the cold', () => {
  const caught = () => new Watched().pass(100).pass(30_000, { frost: HERE, health: 200 });

  it('freezes from its tail to its muzzle, and never thaws', () => {
    const beast = caught();
    let before = beast.freezing.front;
    beast.cues.length = 0;
    while (!beast.freezing.still) {
      beast.pass(200, { dies: true, frost: HERE });
      expect(beast.freezing.front).toBeGreaterThanOrEqual(before);
      before = beast.freezing.front;
    }
    expect(before).toBeGreaterThan(300);
    expect([-200, 0, 260].map((x) => beast.freezing.taken(x))).toEqual([1, 1, 1]);
    // It tears itself up and screams twice before it falls silent.
    const told = beast.cues.filter((cue) => cue !== 'bites' && cue !== 'heart');
    expect(told).toEqual(['grips', 'screams', 'slams', 'strains', 'wails', 'gasps', 'stands']);
  });

  it('cries out where everybody can see its face, and looks ahead at the end', () => {
    const { freezing } = caught().pass(6_000, { dies: true });
    expect([freezing.close, freezing.throes!.face]).toEqual([true, 'scream']);
    const beast = caught().pass(15_000, { dies: true });
    expect([beast.freezing.close, beast.freezing.throes!.face]).toEqual([false, 'gasp']);
    // Whoever is left is on the way by then.
    expect(beast.freezing.trek).toBeGreaterThan(5_000);
  });

  it('is found as it stands there by whoever has seen enough', () => {
    const beast = caught().pass(3_000, { dies: true });
    beast.cues.length = 0;
    beast.pass(STEP, { dies: true, told: false });
    expect([beast.freezing.still, beast.cues]).toEqual([true, []]);
  });

  it('is told until it stands still, and a little longer', () => {
    const outcome = (kind: Outcome['kind'], cause: Outcome['cause']) => ({ kind, cause }) as Outcome;
    expect(isFrozen(outcome('beast_died', 'frost'))).toBe(true);
    expect([null, outcome('beast_died', 'hunger'), outcome('arrived', null)].map(isFrozen)).toEqual([
      false,
      false,
      false,
    ]);
    const frozen = outcome('beast_died', 'frost');
    expect(toldIn(frozen, false)).toBeGreaterThan(20_000);
    expect(toldIn(frozen, true)).toBeLessThan(8_000);
  });
});

it('a beast that has died of something else is buried slowly, without a cry', () => {
  const dead = { frost: HERE, health: 0, motion: 'dead' };
  const beast = new Watched().pass(100).pass(4_000, dead);
  expect(beast.freezing.front).toBeLessThan(-100);
  beast.pass(60_000, dead);
  expect([beast.freezing.front > 300, beast.cues, beast.freezing.throes]).toEqual([true, [], null]);
});

it('a curve holds its ends and eases in between', () => {
  const curve = [
    [100, 2],
    [300, 6],
  ] as const;
  expect([0, 100, 200, 300, 900].map((time) => valueAt(curve, time))).toEqual([2, 2, 4, 6, 6]);
});
