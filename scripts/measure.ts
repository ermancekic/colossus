/**
 * `npm run measure`: how smoothly does a big town run? Serves the production
 * build, loads saves the way a player does and watches Chrome for a while.
 *
 *   --headed        on the real display instead of an invisible one. The screen has to be on
 *   --seconds <n>   per scene, 20 unless told otherwise
 */
import { cpus, loadavg } from 'node:os';
import { setTimeout } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { preview } from 'vite';
import { openPage } from '../tests/support/chrome.ts';
import { playFile, type SaveFile } from '../tests/support/game.ts';
import { scene } from '../tests/support/scenes.ts';

/** A picture that stays longer than this has kept the next one from its turn on a 60 Hz display. */
const LATE_MS = 25;
/** Percent of late pictures up to which a scene is called smooth. */
const LATE_SHARE = 1;
/** Percent. Beyond it, late pictures say more about the machine than about the game. */
const TOO_BUSY = 15;

const { values: options } = parseArgs({
  options: { headed: { type: 'boolean', default: false }, seconds: { type: 'string', default: '20' } },
});
const root = fileURLToPath(new URL('..', import.meta.url));

interface Recording {
  /** Milliseconds from one picture to the next, by the clock of the display. */
  frames: number[];
  /** Milliseconds of script per picture. */
  work: number[];
  /** Milliseconds of every task over 50 ms. */
  longTasks: number[];
}

interface Watch {
  requestFrame: typeof requestAnimationFrame;
  work: number[];
}

/** Runs in the page before the game does and times everything the game does per picture. */
function watchWork(): void {
  const watch: Watch = { requestFrame: window.requestAnimationFrame.bind(window), work: [] };
  Object.assign(window, { watch });
  window.requestAnimationFrame = (callback) =>
    watch.requestFrame((now) => {
      const started = performance.now();
      callback(now);
      watch.work.push(performance.now() - started);
    });
}

/** Runs in the page. */
function record(milliseconds: number): Promise<Recording> {
  const { watch } = window as unknown as { watch: Watch };
  watch.work.length = 0;
  const longTasks: number[] = [];
  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) longTasks.push(entry.duration);
  });
  observer.observe({ type: 'longtask' });
  return new Promise((resolve) => {
    const frames: number[] = [];
    let first = 0;
    let last = 0;
    const next = (now: number) => {
      if (last) frames.push(now - last);
      first ||= now;
      last = now;
      if (now - first < milliseconds) return void watch.requestFrame(next);
      observer.disconnect();
      resolve({ frames, work: [...watch.work], longTasks });
    };
    watch.requestFrame(next);
  });
}

/** Runs in the page. */
function graphicsCard(): string {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return 'none, WebGL 2 is missing';
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
}

const sum = (numbers: readonly number[]) => numbers.reduce((total, number) => total + number, 0);

function percentile(numbers: readonly number[], share: number): number {
  const sorted = numbers.toSorted((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0;
}

function summary({ frames, work, longTasks }: Recording) {
  const ms = (value: number) => Number(value.toFixed(1));
  return {
    fps: ms((frames.length * 1000) / sum(frames)),
    'median ms': ms(percentile(frames, 0.5)),
    'p95 ms': ms(percentile(frames, 0.95)),
    'p99 ms': ms(percentile(frames, 0.99)),
    'worst ms': ms(Math.max(...frames)),
    'late %': ms((100 * frames.filter((time) => time > LATE_MS).length) / frames.length),
    'long tasks': longTasks.length,
    'script median ms': ms(percentile(work, 0.5)),
    'script p99 ms': ms(percentile(work, 0.99)),
  };
}

interface Scene {
  save: () => SaveFile;
  /** Key that sets the speed. */
  speed: '1' | '3';
  /** Starts over this often, for scenes that do not last. */
  rounds: number;
}

const fixture = (name: string) => `${root}tests/fixtures/${name}.colossus.json`;
const redRaid = () =>
  scene(
    'red raid',
    30,
    (events, hud) =>
      hud().beast.stage === 3 &&
      events.some((event) => event.ev === 'raid_begins' && event.foes.every((foe) => foe.kind !== 'wyrm')),
  );

const scenes: Record<string, Scene> = {
  walking: { save: () => fixture('full-town'), speed: '1', rounds: 1 },
  'walking, speed 3': { save: () => fixture('full-town'), speed: '3', rounds: 1 },
  shaking: { save: () => fixture('shaking'), speed: '1', rounds: 4 },
  battle: { save: () => fixture('battle'), speed: '1', rounds: 2 },
  'Carrion Wyrm': { save: () => fixture('wyrm'), speed: '1', rounds: 2 },
  'red, attacked': { save: redRaid, speed: '1', rounds: 2 },
};
/** Until loading is over and the beast starts to shake where it should. */
const SETTLE_MS = 1500;

/** Share of all processors that is busy, in percent. */
async function busy(milliseconds: number): Promise<number> {
  const read = () => {
    const times = cpus().map((cpu) => cpu.times);
    return { idle: sum(times.map((t) => t.idle)), all: sum(times.flatMap((t) => Object.values(t))) };
  };
  const before = read();
  await setTimeout(milliseconds);
  const after = read();
  return 100 * (1 - (after.idle - before.idle) / (after.all - before.all));
}

// Without Chrome, so before it starts and after it is gone.
const busyBefore = await busy(2_000);
const server = await preview({
  root: `${root}web`,
  configFile: `${root}vite.config.ts`,
  preview: { port: 5196 },
  logLevel: 'warn',
});
const { browser, page, errors } = await openPage('about:blank', { headless: !options.headed });
const results: Record<string, ReturnType<typeof summary>> = {};
let card = '';
try {
  await page.addInitScript(watchWork);
  for (const [name, { save, speed, rounds }] of Object.entries(scenes)) {
    const file = save();
    const all: Recording = { frames: [], work: [], longTasks: [] };
    for (let round = 0; round < rounds; round++) {
      await page.goto('http://127.0.0.1:5196');
      await playFile(page, file);
      await page.keyboard.press(speed);
      await page.waitForTimeout(SETTLE_MS);
      const part = await page.evaluate(record, (Number(options.seconds) * 1000) / rounds);
      for (const key of ['frames', 'work', 'longTasks'] as const) all[key].push(...part[key]);
    }
    results[name] = summary(all);
  }
  card = await page.evaluate(graphicsCard);
} finally {
  await browser.close();
  await server.close();
}
const others = Math.max(busyBefore, await busy(2_000));

console.log(`Graphics card: ${card}`);
console.log(`Without the game the machine is ${others.toFixed(0)} % busy, load ${loadavg()[0]!.toFixed(1)}.`);
console.table(results);
if (errors.length > 0) console.log('Errors in the console:', errors);
if (others > TOO_BUSY)
  console.log('No verdict: other programs need the machine as well. Close them and measure again.');
else
  console.log(
    Object.values(results).every((scene) => scene['late %'] < LATE_SHARE) ? 'Smooth.' : 'Not smooth everywhere.',
  );
