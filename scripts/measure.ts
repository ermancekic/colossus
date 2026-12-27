/**
 * `npm run measure`: how smoothly does a big town run? Serves the production
 * build, loads saves the way a player does and watches Chrome for a while.
 *
 *   --headed        on the real display instead of an invisible one. The screen has to be on
 *   --seconds <n>   per scene, 20 unless told otherwise
 *   --only <text>   just the scenes with this in their name
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { cpus, loadavg } from 'node:os';
import { setTimeout } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { preview } from 'vite';
import { openPage } from '../tests/support/chrome.ts';
import { playFile, type SaveFile } from '../tests/support/game.ts';
import { scene, sceneAfter } from '../tests/support/scenes.ts';
import { changed, inTheDunes, inTheSea, inTheWood, NOON, read, underSky } from '../tests/support/states.ts';
import type { Weather } from '../web/src/generated/types.ts';

/** A picture that stays longer than this has kept the next one from its turn on a 60 Hz display. */
const LATE_MS = 25;
/** Percent of late pictures up to which a scene is called smooth. */
const LATE_SHARE = 1;
/** Percent. Beyond it, late pictures say more about the machine than about the game. */
const TOO_BUSY = 15;

const { values: options } = parseArgs({
  options: {
    headed: { type: 'boolean', default: false },
    seconds: { type: 'string', default: '20' },
    only: { type: 'string', default: '' },
  },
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
/** The first warband that comes for the Red Colossus of the fixture. */
const redRaid = () =>
  sceneAfter(readFileSync(fixture('red'), 'utf8'), 'red raid', 30, (events) =>
    events.some((event) => event.ev === 'raid_begins' && event.foes.every((foe) => foe.kind !== 'wyrm')),
  );
/** Flames, smoke over half of the sky and the light of both. */
const burning = () => scene('burning', 0, (events) => events.some((event) => event.ev === 'road_lit'));

/** Snow, ice at the edge and a darkened picture, until the wall itself is there. */
const frost = () =>
  sceneAfter(readFileSync(fixture('shaking'), 'utf8'), 'frost', 200, (events) =>
    events.some((event) => event.ev === 'frost_here'),
  );

/** Every shutter is open, and they come out of the doors. */
const awake = () => scene('the city wakes', 0, (events) => events.some((event) => event.ev === 'hushed_wake'));

const asFile = (name: string, save: string): SaveFile => ({
  name: `${name}.colossus.json`,
  mimeType: 'application/json',
  buffer: Buffer.from(save),
});
/** A storm right when it blows hardest: dark clouds, rain, leaves and wind in everything that hangs. Or fog, before and behind the beast. */
const inWeather = (weather: Weather): SaveFile =>
  asFile(
    weather,
    changed(read('full-town'), (state) => underSky(state, NOON, weather)),
  );
/** The same journey in the middle of the night, and with the frost so many units behind us. */
const atNight = (name: string, frost: number): SaveFile => {
  const save = changed(read(name), (state) => {
    underSky(state, 2_500);
    Object.assign(state.route, { frost_x: state.beast.x - 1_000 * frost });
  });
  return asFile(`${name} at night`, save);
};
/** A vault over the whole beast, its shade and strips of sun on everything, hot air behind it and many who lie there. */
const underRibs = (): SaveFile => {
  const save = changed(read('full-town'), (state) => inTheDunes(state, { ribs: [[60, 12]], heat: 700_000 }));
  return asFile('under the ribs', save);
};
/** The whole town upside down in the water, and waves that run through both. */
const inTheDeep = (): SaveFile =>
  asFile(
    'in a deep',
    changed(read('full-town'), (state) => inTheSea(state, { ahead: 10, holds: 500 })),
  );
/** Caps on the roofs and spores in the air, until the wood calls. */
const atTheEdge = (): SaveFile =>
  asFile(
    'the wood calls',
    changed(read('full-town'), (state) => inTheWood(state, { ahead: 480, blooms: 8, cap: 250 })),
  );

const scenes: Record<string, Scene> = {
  walking: { save: () => fixture('full-town'), speed: '1', rounds: 1 },
  'walking, speed 3': { save: () => fixture('full-town'), speed: '3', rounds: 1 },
  shaking: { save: () => fixture('shaking'), speed: '1', rounds: 4 },
  battle: { save: () => fixture('battle'), speed: '1', rounds: 2 },
  'Carrion Wyrm': { save: () => fixture('wyrm'), speed: '1', rounds: 2 },
  'the Frost is close': { save: frost, speed: '1', rounds: 1 },
  'the road burns': { save: burning, speed: '1', rounds: 2 },
  'red, attacked': { save: redRaid, speed: '1', rounds: 2 },
  'the Fallen City wakes': { save: awake, speed: '1', rounds: 2 },
  'a storm': { save: () => inWeather('storm'), speed: '1', rounds: 2 },
  'in the fog': { save: () => inWeather('fog'), speed: '1', rounds: 2 },
  'under the ribs': { save: underRibs, speed: '1', rounds: 2 },
  'the wood calls': { save: atTheEdge, speed: '1', rounds: 2 },
  'in a deep': { save: inTheDeep, speed: '1', rounds: 2 },
  'a full town at night': { save: () => atNight('full-town', 4_000), speed: '1', rounds: 1 },
  // Nothing fills the picture more often: the light of the night, the frost, smoke, fire and a battle.
  'the worst night': { save: () => atNight('battle', 420), speed: '1', rounds: 2 },
};
/** Until loading is over and the beast starts to shake where it should. */
const SETTLE_MS = 1500;
/** Loading takes this long only if other programs keep the graphics card busy. */
const PATIENCE_MS = 120_000;

interface Usage {
  /** Percent. */
  processors: number;
  graphics: number | null;
}

/** What other programs use. Call it while Chrome is not running. */
async function othersUse(): Promise<Usage> {
  const read = () => {
    const times = cpus().map((cpu) => cpu.times);
    return { idle: sum(times.map((t) => t.idle)), all: sum(times.flatMap((t) => Object.values(t))) };
  };
  const before = read();
  const graphics: number[] = [];
  for (let i = 0; i < 20; i++) {
    await setTimeout(100);
    graphics.push(...graphicsBusy());
  }
  const after = read();
  return {
    processors: 100 * (1 - (after.idle - before.idle) / (after.all - before.all)),
    graphics: graphics.length > 0 ? sum(graphics) / graphics.length : null,
  };
}

/** Only AMD cards on Linux tell. */
function graphicsBusy(): number[] {
  const cards = '/sys/class/drm';
  if (!existsSync(cards)) return [];
  return readdirSync(cards)
    .map((card) => `${cards}/${card}/device/gpu_busy_percent`)
    .filter((file) => /card\d+\/device/.test(file) && existsSync(file))
    .map((file) => Number(readFileSync(file, 'utf8')));
}

const isBusy = ({ processors, graphics }: Usage) => Math.max(processors, graphics ?? 0) > TOO_BUSY;
const describe = ({ processors, graphics }: Usage) =>
  `processors ${processors.toFixed(0)} %, load ${loadavg()[0]!.toFixed(1)}, ` +
  `graphics card ${graphics === null ? 'unknown' : `${graphics.toFixed(0)} %`}`;

const before = await othersUse();
console.log(`Other programs use: ${describe(before)}`);
if (isBusy(before)) console.log('That is too much for a verdict, and everything is going to take long.');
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
  page.setDefaultTimeout(PATIENCE_MS);
  await page.addInitScript(watchWork);
  for (const [name, { save, speed, rounds }] of Object.entries(scenes)) {
    if (!name.includes(options.only)) continue;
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
const after = await othersUse();

console.log(`Graphics card: ${card}`);
console.log(`Other programs use afterwards: ${describe(after)}`);
console.table(results);
if (errors.length > 0) console.log('Errors in the console:', errors);
const smooth = Object.values(results).every((scene) => scene['late %'] < LATE_SHARE);
if (isBusy(before) || isBusy(after))
  console.log('No verdict: other programs need the machine as well. Close them and measure again.');
else console.log(smooth ? 'Smooth.' : 'Not smooth everywhere.');
