import { describe, expect, it } from 'vitest';
import { pack } from '../../web/src/world/atlas';
import { Gait, strideLength } from '../../web/src/world/beast/gait';
import { Camera, fitZoom, zoomSteps } from '../../web/src/world/camera';
import { Glide } from '../../web/src/world/glide';
import { nextOf } from '../../web/src/world/land/finds';
import { beyond } from '../../web/src/world/edge-marks';
import { FOESLOT_STRIDE, FoeSlot, Head, HEAD_STRIDE } from '../../web/src/generated/layout';
import { FOE_ACT, FOE_KIND, PLACE, type FoeAct, type FoeKind, type Place } from '../../web/src/generated/types';
import { borderNear, landEnds } from '../../web/src/world/land/border';
import { LANDS } from '../../web/src/world/land/lands';
import { gateBefore, goalOf } from '../../web/src/world/land/valley';
import { chillOf } from '../../web/src/world/light/chill';
import type { Moment } from '../../web/src/world/scene';
import { fireOf, leanTo, leanToFire, threatsOf, type Threat } from '../../web/src/world/watch';
import { readPng } from '../support/png';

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
    [1280, 720, 1],
    [1366, 768, 1],
    [1440, 900, 2],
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
    expect(zoomSteps(1280, 720)).toEqual([0, 1]);
    // Closer than that the town would lie above the upper edge.
    expect(zoomSteps(1100, 640)).toEqual([0]);
    expect(zoomSteps(400, 300)).toEqual([0]);
    expect(zoomSteps(2560, 1440)).toEqual([-1, 0, 1]);
  });
});

describe('a glide', () => {
  /** What it is after every picture of 16 ms until it is there. */
  const way = (glide: Glide) => {
    const values: number[] = [];
    while (glide.update(16)) values.push(glide.value);
    return values;
  };
  const steps = (values: readonly number[]) => values.slice(1).map((value, i) => value - values[i]!);

  it('sets out at once, never turns back, lands softly and exactly', () => {
    const glide = new Glide(2);
    glide.to(3, 400);
    const values = way(glide);
    expect(values).toHaveLength(25);
    expect(values.at(-1)).toBe(3);
    expect(glide.moves).toBe(false);
    const moved = steps([2, ...values]);
    for (const step of moved) expect(step).toBeGreaterThan(0);
    expect(moved[0]).toBeGreaterThan(0.03);
    expect(moved.at(-1)).toBeLessThan(0.01);
  });

  it('does not jerk when it is sent elsewhere on the way', () => {
    const glide = new Glide(1);
    glide.to(2, 400);
    const before = [1];
    for (let i = 0; i < 12; i++) {
      glide.update(16);
      before.push(glide.value);
    }
    glide.to(1, 400);
    const all = steps([...before, ...way(glide)]);
    // A step is up to 0.06 long. It would lose all of that at once.
    for (const jerk of steps(all).map(Math.abs)) expect(jerk).toBeLessThan(0.02);
    expect(glide.value).toBe(1);
  });

  it('is there at once if it has no time', () => {
    const glide = new Glide(1);
    glide.to(2, 400);
    glide.update(16);
    glide.to(2, 0);
    expect([glide.value, glide.update(16)]).toEqual([2, false]);
  });
});

/** With the height of the lower bar in device pixels, see ui/scale.ts. */
const SCREENS = [
  [1280, 720, 108],
  [1366, 768, 108],
  [1920, 1080, 108],
  [2560, 1440, 162],
  [3840, 2160, 216],
] as const;

describe('camera', () => {
  it.each(SCREENS)('keeps the nearest lane of the road above the lower bar at %i x %i', (width, height, bar) => {
    const camera = new Camera();
    for (const step of zoomSteps(width, height)) {
      camera.fit(width, height, fitZoom(width, height, step), bar);
      // Hounds and raiders run up to eight units before the walking line.
      expect(camera.homeY + 9 * camera.zoom).toBeLessThan(height - bar);
      expect(Number.isInteger(camera.homeY)).toBe(true);
    }
  });

  it('lets the beast look over a wide card on the road, but keeps the roofs in the picture', () => {
    const camera = new Camera();
    const card = 376;
    camera.fit(1366, 768, 1, 108);
    expect([0, 108].map((hidden) => camera.over(hidden, false))).toEqual([0, 0]);
    // Lying it has its head on the road, and the picture rises further.
    camera.move(0, -camera.over(card, true), 0);
    expect(768 - camera.groundY + 20).toBeGreaterThan(card);
    camera.move(0, -camera.over(card, false), 0);
    // The muzzle hangs 90 units above the walking line, the highest roofs stand at 290.
    expect(768 - camera.groundY + 90).toBeGreaterThan(card);
    expect(camera.groundY - 290).toBeGreaterThan(100);
    // From nearby there is less sky, and a town above the edge would be worse.
    camera.fit(1366, 768, 2, 108);
    camera.move(0, -camera.over(card, false), 0);
    expect(camera.groundY - 2 * 290).toBeGreaterThan(0);
    camera.fit(1366, 700, 2, 108);
    expect(camera.over(card, false)).toBe(0);
  });

  it('shows more of the earth below the road from far away, but never at the cost of the roofs', () => {
    const camera = new Camera();
    /** Units from the walking line down to the lower edge. */
    const below = (width: number, height: number, zoom: number, bar: number) => {
      camera.fit(width, height, zoom, bar);
      return (height - camera.homeY) / zoom;
    };
    expect(below(2560, 1440, 2, 162)).toBeGreaterThan(130);
    for (const [width, height, bar] of SCREENS) {
      const steps = zoomSteps(width, height).map((step) => fitZoom(width, height, step));
      const seen = steps.map((zoom) => below(width, height, zoom, bar));
      expect(seen).toEqual(seen.toSorted((a, b) => b - a));
      for (const [i, zoom] of steps.entries()) {
        // Where the road lies deepest it is because the bar or the feet need it, whatever is above.
        if (seen[i]! * zoom <= Math.max(56 * zoom, bar + 12 * zoom) + 1) continue;
        camera.fit(width, height, zoom, bar);
        expect(camera.homeY - 292 * zoom).toBeGreaterThan(2 * bar);
      }
    }
  });

  it('leaves no gap between the road and what lies before it, however far the picture rises or sinks', () => {
    const camera = new Camera();
    camera.fit(2560, 1440, 2, 162);
    for (let y = -400; y <= 400; y += 10) {
      camera.move(0, y, 0);
      const ahead = (camera.sink(1.3, 1.35) - camera.sink(1, 1)) / camera.zoom;
      expect(ahead).toBeGreaterThanOrEqual(0);
      // The road goes on behind the grass for a while.
      expect(ahead).toBeLessThan(14);
    }
  });
});

describe('the border between two landscapes', () => {
  const [meadow, highland, ruins] = [0, 1, 2];
  const leg = (
    start: number,
    end: number,
    goal: number,
    lands: readonly [before: number, here: number, next: number],
  ) => {
    const head = new Int32Array(HEAD_STRIDE);
    const units = { LegStart: start, LegEnd: end, GoalX: goal };
    for (const [name, value] of Object.entries(units)) head[Head[name as keyof typeof units]] = 1000 * value;
    [head[Head.PrevBiome], head[Head.Biome], head[Head.NextBiome]] = lands;
    return head;
  };

  it('is the nearer end of the leg, and has nothing behind it before the way is chosen', () => {
    const head = leg(1000, 3000, 9000, [meadow, ruins, -1]);
    expect(borderNear(head, 1100, null)).toEqual({ here: meadow, ahead: ruins, at: 1000 });
    expect(borderNear(head, 2900, null)).toEqual({ here: ruins, ahead: ruins, at: 3000 });
    head[Head.NextBiome] = highland;
    expect(borderNear(head, 2900, null).ahead).toBe(highland);
  });

  it('lies in the gate at the end of the journey: beyond it the grass of the valley grows', () => {
    const last = leg(7000, 9000, 9000, [highland, ruins, -1]);
    const goal = goalOf(last, null);
    expect(goal).toBe(9000);
    const { here, ahead, at } = borderNear(last, 8600, goal);
    expect([here, ahead]).toEqual([ruins, meadow]);
    // The water ends there as well.
    expect([landEnds(9000, goal), landEnds(7000, goal), landEnds(9000, null)]).toEqual([at, 7000, 9000]);
    expect(Math.abs(at - gateBefore(9000))).toBeLessThan(60);
    // The one who travels on has another goal at once, but nothing changes under the feet of the beast.
    last[Head.GoalX] = 17_000_000;
    expect(goalOf(last, goal)).toBe(goal);
    expect(borderNear(last, 8600, goal)).toEqual({ here, ahead, at });
    const further = leg(9000, 11000, 17000, [ruins, meadow, -1]);
    expect(borderNear(further, 9010, goalOf(further, goal)).here).toBe(meadow);
  });
});

describe('the plane before the eye', () => {
  it.each(Object.entries(LANDS))('leaves out only whole things in the %s', (_, { art, near }) => {
    const { width, data } = readPng(`web/public/assets/${art.near.file}.png`);
    const drawn = (column: number) => data.some((color, i) => i % width === column && color >>> 24 > 0);
    for (const { from, to } of near.rare) {
      expect([from - 1, to].map(drawn), `columns beside ${from} to ${to}`).toEqual([false, false]);
      expect(drawn((from + to) >> 1)).toBe(true);
    }
  });
});

describe('leaning towards danger', () => {
  const homeOf = (width: number, height: number) => {
    const camera = new Camera();
    camera.fit(width, height, fitZoom(width, height, 0));
    return camera.home;
  };
  const at = (kind: Threat['kind'], ...places: number[]): Threat[] => places.map((x) => ({ kind, x }));

  it.each(SCREENS)('shows the whole wyrm and most of the town at %i x %i', (width, height) => {
    const home = homeOf(width, height);
    const lean = leanTo(at('wyrm', 395), home);
    expect(home.right + lean).toBeGreaterThan(470);
    expect(home.left + lean).toBeLessThan(-160);
  });

  it('goes back to those behind and comes home with them', () => {
    const home = homeOf(1920, 1080);
    const leans = [-760, -560, -480, -390, -340, -180].map((x) => leanTo(at('reaver', x), home));
    expect(leans[0]).toBe(-210);
    leans.forEach((lean, i) => i && expect(lean).toBeGreaterThanOrEqual(leans[i - 1]!));
    expect(leans.at(-1)).toBeCloseTo(0);
  });

  it('never loses the town, however far away they are', () => {
    const home = homeOf(1366, 768);
    expect(home.right + leanTo(at('hound', -800), home)).toBeGreaterThanOrEqual(186);
    expect(home.left + leanTo(at('reaver', 800), home)).toBeLessThanOrEqual(-168);
  });

  it('chooses the side that is nearer, and the wyrm before everybody else', () => {
    const home = homeOf(1920, 1080);
    expect(leanTo([...at('hound', -450), ...at('archer', 760)], home)).toBeLessThan(0);
    expect(leanTo([...at('hound', -700), ...at('archer', 600)], home)).toBeGreaterThan(0);
    const small = homeOf(1300, 900);
    expect(leanTo([...at('hound', -330), ...at('wyrm', 395)], small)).toBeGreaterThan(0);
  });

  it.each(SCREENS)('shows the whole road fire with the town beside it at %i x %i', (width, height) => {
    const home = homeOf(width, height);
    // Lit 95 units behind the tail, 65 to each side.
    const lean = leanToFire(-295, -5000, home);
    expect(home.left + lean).toBeLessThan(-360);
    expect(home.right + lean).toBeGreaterThanOrEqual(186);
    // The fire stands still while the beast walks on, and is never farther in than when it was lit.
    expect(leanToFire(-360, -5000, home)).toBeLessThanOrEqual(lean);
  });

  it('knows how long the road burns already, however soon the fire is out', () => {
    const current = new Int32Array(HEAD_STRIDE);
    const seen = () => fireOf({ frame: { current }, beastX: 500 } as unknown as Moment);
    expect(seen()).toBeNull();
    // A small one, made of a tent.
    [current[Head.RoadFire], current[Head.RoadFireAge], current[Head.RoadFireX]] = [30, 12, 205_000];
    expect(seen()).toEqual({ x: -295, ticks: 12 });
  });

  it('shows the wall of the frost that comes behind the fire, too', () => {
    const home = homeOf(1920, 1080);
    expect(leanToFire(-295, -430, home)).toBeLessThan(leanToFire(-295, -5000, home));
    expect(leanToFire(-295, -900, home)).toBe(leanToFire(-295, -5000, home));
  });

  it('takes nobody for a threat who has given up, whatever they still do', () => {
    const rows: [kind: FoeKind, act: FoeAct, place: Place, x: number, hostile: number][] = [
      ['cart', 'roll', 'ground', 700, 0],
      ['troll', 'idle', 'ground', -300, 0],
      ['crow', 'fly', 'air', -400, 0],
      ['reaver', 'fall', 'air', 100, 1],
      ['reaver', 'climb', 'rope', 60, 1],
      ['archer', 'frozen', 'ground', 500, 1],
    ];
    const current = new Int32Array(HEAD_STRIDE + rows.length * FOESLOT_STRIDE);
    [current[Head.FoesAt], current[Head.FoesLen]] = [HEAD_STRIDE, rows.length];
    rows.forEach(([kind, act, place, x, hostile], i) => {
      const row = HEAD_STRIDE + i * FOESLOT_STRIDE;
      current[row + FoeSlot.Kind] = FOE_KIND.indexOf(kind);
      current[row + FoeSlot.Act] = FOE_ACT.indexOf(act);
      current[row + FoeSlot.Place] = PLACE.indexOf(place);
      current[row + FoeSlot.X] = (1000 + x) * 1000;
      current[row + FoeSlot.Hostile] = hostile;
    });
    const frame = { previous: current, current, alpha: 1, serial: 0 };
    const moment = { frame, dt: 0, realDt: 0, clock: 0, beastX: 1000, goal: null, frost: -1e6, speed: 0 };
    expect(threatsOf(moment, [])).toEqual([{ kind: 'archer', x: 500 }]);
  });

  it('counts who is still beyond the edge, the worst one first', () => {
    const threats = [...at('reaver', -500, -600, -300), ...at('butcher', -640), ...at('archer', 700)];
    expect(beyond(threats, -1, -384)).toEqual({ count: 3, worst: 'butcher' });
    expect(beyond(threats, 1, 576)).toEqual({ count: 1, worst: 'archer' });
    expect(beyond(threats, 1, 800).count).toBe(0);
  });
});

describe('the breath of the frost', () => {
  it('is felt from about a minute on and grows until it is here', () => {
    const chills = [180, 64, 45, 30, 15, 0].map(chillOf);
    expect(chills[0]).toBe(0);
    expect(chills[1]).toBe(0);
    expect(chills[2]).toBeGreaterThan(0.2);
    expect(chills[3]).toBeGreaterThan(0.6);
    expect(chills[4]).toBeGreaterThan(0.98);
    expect(chills.at(-1)).toBe(1);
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

it.each([7, 8])('nobody finds the same thing twice before nearly all others: %i of them', (count) => {
  const found = Array.from({ length: 6 * count }, (_, i) => nextOf(i - 2 * count, count));
  for (const [i, thing] of found.entries()) {
    expect(thing).toBeGreaterThanOrEqual(0);
    expect(found.slice(i + 1, i + count - 1)).not.toContain(thing);
  }
  for (let thing = 0; thing < count; thing++) expect(found.filter((other) => other === thing)).toHaveLength(6);
  expect(found.slice(0, count)).not.toEqual(found.slice(count, 2 * count));
});
