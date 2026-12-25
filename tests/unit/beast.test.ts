import { describe, expect, it } from 'vitest';
import { FOESLOT_STRIDE, FoeSlot, Head, HEAD_STRIDE } from '../../web/src/generated/layout';
import { BEAST_MOTION, type Event } from '../../web/src/generated/types';
import { joined } from '../../web/src/world/beast/acts';
import { Temper, type Face } from '../../web/src/world/beast/temper';
import { frameAt, type Clip } from '../../web/src/world/life/clips';
import type { Moment } from '../../web/src/world/scene';

const STEP = 50;

describe('the face of the beast', () => {
  /** Every face it shows while time passes, with these values in the frame. */
  function faces(
    head: Partial<Record<keyof typeof Head, number>>,
    events: readonly Event[] = [],
    enraged = false,
  ): Set<Face> {
    const frame = new Int32Array(HEAD_STRIDE + 2 * FOESLOT_STRIDE);
    const values = { Mood: 900, Stamina: 1000, Health: 1000, ...head };
    for (const [slot, value] of Object.entries(values)) frame[Head[slot as keyof typeof Head]] = value;
    for (let i = 0; i < 2; i++) frame[HEAD_STRIDE + i * FOESLOT_STRIDE + FoeSlot.Hostile] = 1;
    const temper = new Temper();
    temper.enraged = enraged;
    for (const event of events) temper.hear(event);
    const shown = new Set<Face>();
    for (let clock = 0; clock < 3000; clock += STEP) {
      const moment: Moment = {
        frame: { previous: frame, current: frame, alpha: 1, serial: 0 },
        dt: STEP,
        realDt: STEP,
        clock,
        beastX: 0,
        frost: -1e6,
        speed: 20,
      };
      temper.update(moment, STEP, { x: 230, y: -110 }, null);
      shown.add(temper.face);
    }
    return shown;
  }
  const petted: Event = { ev: 'petted' };
  /** Those with a smile in them. */
  const smiles = (shown: Set<Face>) => shown.has('happy') || shown.has('calm');

  it('smiles when it is well, and more when it is scratched', () => {
    expect(faces({ Mood: 700 })).toEqual(new Set(['calm']));
    expect(faces({ Mood: 700 }, [petted])).toEqual(new Set(['happy']));
  });

  it.each([
    ['goaded', { Goaded: 180 }],
    ['attacked', { FoesLen: 1, FoesAt: HEAD_STRIDE }],
    ['chained', { ChainsLen: 1 }],
    ['miserable', { Mood: 120 }],
  ])('never smiles while it is %s, not even when it is scratched', (_, head) => {
    expect(smiles(faces(head))).toBe(false);
    expect(smiles(faces(head, [petted]))).toBe(false);
  });

  it('looks angry as long as its card says so, and miserable otherwise', () => {
    expect(faces({}, [], true)).toEqual(new Set(['angry']));
    expect(smiles(faces({}, [petted], true))).toBe(false);
    expect(faces({}, [{ ev: 'wish_made', wish: 'rest' }], true)).toEqual(new Set(['angry']));
    expect(faces({ Mood: 120 })).toEqual(new Set(['tired']));
  });

  it('forgets all of it once it has arrived', () => {
    const arrived = { Outcome: 1, Wounds: 1, FoesLen: 1, FoesAt: HEAD_STRIDE };
    expect(smiles(faces(arrived, [{ ev: 'bled', food: 24, wound: 2 }]))).toBe(true);
  });

  it('feels a wound for a while, and an open one all the time', () => {
    expect(smiles(faces({}, [{ ev: 'bled', food: 24, wound: 2 }]))).toBe(false);
    expect(smiles(faces({ Wounds: 0b100 }))).toBe(false);
  });

  it('presses its eyes shut now and then while it hurts', () => {
    expect(faces({ Goaded: 180, Wounds: 1 })).toEqual(new Set(['angry', 'pain']));
    expect(faces({ Wounds: 1 })).toEqual(new Set(['tired']));
  });

  it('grits its teeth when it bristles', () => {
    expect(faces({ Motion: BEAST_MOTION.indexOf('bristling'), MotionLen: 40 })).toEqual(new Set(['angry']));
  });
});

describe('one clip after the other', () => {
  const clip = (names: string, ...times: number[]): Clip => {
    let length = 0;
    const ends = times.map((time) => (length += time));
    return { frames: [...names] as unknown as Clip['frames'], ends, length };
  };
  const seen = (all: Clip, ...times: number[]) => times.map((time) => frameAt(all, time)).join('');

  it('holds the last picture of each until its time is over', () => {
    const all = joined([
      { clip: clip('ab', 100, 100), lasts: 300 },
      { clip: clip('c', 50), lasts: 200 },
    ]);
    expect(all.length).toBe(500);
    expect(seen(all, 0, 99, 100, 299, 300, 499)).toBe('aabbcc');
  });

  it('repeats those that are repeated, and cuts them off', () => {
    const all = joined([
      { clip: clip('ab', 100, 100), lasts: 350, again: true },
      { clip: clip('c', 50), lasts: 50 },
    ]);
    expect(all.length).toBe(400);
    expect(seen(all, 0, 150, 250, 349, 350, 399)).toBe('ababcc');
  });
});
