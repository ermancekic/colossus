import { describe, expect, it } from 'vitest';
import { pack } from '../../web/src/world/atlas';
import { Gait, strideLength } from '../../web/src/world/beast/gait';
import { fitZoom, zoomSteps } from '../../web/src/world/camera';

describe('atlas', () => {
  it('places pictures inside the width without overlaps', () => {
    const sizes = Array.from({ length: 80 }, (_, i) => ({ w: 5 + ((i * 37) % 90), h: 4 + ((i * 53) % 70) }));
    const { spots, height } = pack(sizes, 256);
    const boxes = sizes.map((size, i) => ({ ...size, ...spots[i]! }));
    for (const a of boxes) {
      expect(a.x + a.w).toBeLessThanOrEqual(256);
      expect(a.y + a.h).toBeLessThanOrEqual(height);
      for (const b of boxes) {
        const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
        expect(a === b || apart).toBe(true);
      }
    }
  });
});

describe('zoom', () => {
  it.each([
    [1366, 768, 2],
    [1920, 1080, 2],
    [2560, 1440, 3],
    [3840, 2160, 4],
    [400, 300, 1],
  ])('fits %i x %i with %i screen pixels per art pixel', (width, height, zoom) => {
    expect(fitZoom(width, height, 0)).toBe(zoom);
  });

  it('offers the far step only where it shows more than empty sky', () => {
    expect(zoomSteps(1920, 1080)).toEqual([0, 1]);
    expect(zoomSteps(1366, 768)).toEqual([0, 1]);
    expect(zoomSteps(400, 300)).toEqual([0, 1]);
    expect(zoomSteps(2560, 1440)).toEqual([-1, 0, 1]);
  });
});

describe('gait', () => {
  const hips = { hindNear: -112, foreNear: 112, hindFar: -94, foreFar: 130 };
  const FRAME = 1000 / 60;

  /** Walks for some seconds and calls `look` after every picture. */
  function walk(gait: Gait, from: number, speed: number, seconds: number, look?: (x: number) => void): number {
    let x = from;
    for (let t = 0; t < seconds * 1000; t += FRAME) {
      x += (speed * FRAME) / 1000;
      gait.update(x, speed, FRAME);
      look?.(x);
    }
    return x;
  }

  it.each([12, 20, 32])('keeps standing feet where they are at speed %i', (speed) => {
    const gait = new Gait(hips, 500);
    let before = gait.feet.map((foot) => ({ ...foot }));
    walk(gait, 500, speed, 20, () => {
      gait.feet.forEach((foot, i) => {
        if (foot.swing < 0 && before[i]!.swing < 0) expect(foot.x).toBe(before[i]!.x);
      });
      before = gait.feet.map((foot) => ({ ...foot }));
    });
  });

  it.each([12, 20, 32])('never lifts more than two feet and never overstretches at speed %i', (speed) => {
    const gait = new Gait(hips, 0);
    walk(gait, 0, speed, 20, (x) => {
      expect(gait.feet.filter((foot) => foot.swing >= 0).length).toBeLessThanOrEqual(2);
      for (const foot of gait.feet) expect(Math.abs(foot.x - x - foot.hip)).toBeLessThan(strideLength(speed) / 2 + 4);
    });
  });

  it('puts the feet down in the order of a walk', () => {
    const gait = new Gait(hips, 0);
    const steps: number[] = [];
    walk(gait, 0, 20, 30, () => gait.feet.forEach((foot, i) => foot.landed && steps.push(i)));
    const settled = steps.slice(4);
    expect(settled.length).toBeGreaterThan(20);
    settled.forEach((foot, n) => n && expect(foot).toBe((settled[n - 1]! + 1) % 4));
  });

  it('starts and stops without stumbling', () => {
    const gait = new Gait(hips, 0);
    let x = 0;
    let speed = 0;
    for (let t = 0; t < 60_000; t += FRAME) {
      // The simulation changes speed by 0.6 units per second and tick.
      const goal = Math.floor(t / 7000) % 2 ? 0 : 20;
      speed += Math.max(-0.1, Math.min(0.1, goal - speed));
      x += (speed * FRAME) / 1000;
      gait.update(x, speed, FRAME);
      expect(gait.feet.filter((foot) => foot.swing >= 0).length).toBeLessThanOrEqual(2);
      for (const foot of gait.feet) expect(Math.abs(foot.x - x - foot.hip)).toBeLessThan(42);
    }
  });

  it('brings every foot to the ground after stopping', () => {
    const gait = new Gait(hips, 0);
    const x = walk(gait, 0, 20, 5);
    walk(gait, x, 0, 2);
    for (const foot of gait.feet) expect(foot).toMatchObject({ swing: -1, lift: 0 });
  });
});
