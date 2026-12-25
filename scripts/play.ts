/**
 * `npm run play -- <name> …`: plays the running game with real mouse and
 * keyboard in Chrome, while time stands still between two calls. Made for
 * agents and other slow thinkers who want to play and look like a person.
 * `npm run play -- help` lists the steps.
 */
import type { BrowserContext, Page } from '@playwright/test';
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, mkdirSync, openSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createConnection, createServer, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { GPU_FLAGS } from '../tests/support/chrome.ts';

const HELP = `First start the game: npm start -- --no-open

npm run play -- <name> start [1920x1080] [http://127.0.0.1:5198/]   opens Chrome with an empty browser of its own
npm run play -- <name> '<step>' ['<step>' ...]                    does the steps in order
npm run play -- <name> stop                                       closes it and forgets all saves

One call at a time, a second one waits for the first. Time in the game passes only in these steps, and for
two or three seconds in reload, back and a new tab:
  run <seconds>                      let the game run
  until <seconds> <regexp>           let it run until this text is on the screen, at most so long
  film <seconds> <count> [x y w h]   let it run and take <count> pictures on one sheet, to judge movement
Input, each lets two pictures pass so that the game can answer:
  click x y [right|double]   move x y   drag x1 y1 x2 y2   wheel <dy> [x y]
  key <Key> (Space, Enter, Escape, ArrowLeft, a, 1, Shift+Tab, F1 ...)   hold <Key> <seconds>   type <text>
Looking, coordinates are always those of the full picture:
  look                      half size, still sharp at 1920x1080 because every pixel is drawn twice: use this one
  shot                      full size
  zoom x y w h [factor]     a part, three times as large unless told otherwise
  text                      all text on the screen
Other:
  file <path>               the next file dialog gets this file, for "Open a file"
  tab <n>                   another tab of the same browser, opened if it is new
  size 1366x768             another window size. The pixel ratio is fixed at the start: start 1536x864@1.25
  reload   back   wait <ms> (real time, for loading)   errors
  eval <javascript>         to find the cause of a fault, never to play
Pictures are numbered and stay in tmp/play/<name>/. New console errors are printed after every call.`;

/** Begins every line about something that did not work. */
const FAILED = 'FAILED:';

const root = fileURLToPath(new URL('..', import.meta.url));
const [name = 'help', ...rest] = process.argv.slice(2);
const folder = join(root, 'tmp', 'play', name);
/** On Windows sockets live in a place of their own and vanish with their server. */
const onWindows = process.platform === 'win32';
/** Paths of sockets must be short, and two checkouts may play at the same time. */
const socket = join(
  onWindows ? '\\\\.\\pipe' : tmpdir(),
  `colossus-play-${createHash('sha1').update(folder).digest('hex').slice(0, 12)}`,
);
const forgetSocket = (): void => {
  if (!onWindows) rmSync(socket, { force: true });
};

if (name === 'help' || !rest.length) console.log(HELP);
else if (rest[0] === 'serve') await serve(rest[1]!, rest[2]!);
else {
  const answer =
    rest[0] === 'start'
      ? await start(rest[1] ?? '1920x1080', rest[2] ?? `http://127.0.0.1:${process.env.PORT ?? 5198}/`)
      : await ask(rest).catch(() => `${FAILED} "${name}" is not running: npm run play -- ${name} start`);
  console.log(answer);
  if (answer.includes(FAILED)) process.exitCode = 1;
}

/** Opens the browser in a process of its own that outlives this one. */
async function start(size: string, url: string): Promise<string> {
  const alive = await ask(['errors']).catch(() => null);
  if (alive !== null) return `already running, ${alive}`;
  forgetSocket();
  mkdirSync(folder, { recursive: true });
  const log = openSync(join(folder, 'server.log'), 'a');
  const server = spawn(process.execPath, [fileURLToPath(import.meta.url), name, 'serve', size, url], {
    detached: true,
    windowsHide: true,
    stdio: ['ignore', log, log],
  });
  server.unref();
  // Up to 40 seconds, but no longer than it lives.
  for (let i = 0; i < 200 && server.exitCode === null; i++) {
    await sleep(200);
    const answer = await ask(['look']).catch(() => null);
    if (answer !== null) return answer;
  }
  server.kill();
  return `${FAILED} it did not start, see ${join(folder, 'server.log')}`;
}

function ask(steps: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const connection = createConnection(socket);
    let answer = '';
    connection.on('error', reject);
    connection.on('data', (chunk) => (answer += String(chunk)));
    connection.on('end', () => resolve(answer.trimEnd()));
    connection.write(JSON.stringify(steps) + '\n');
  });
}

interface Clip {
  x: number;
  y: number;
  width: number;
  height: number;
}

async function serve(size: string, url: string): Promise<void> {
  const [plain, ratio = '1'] = size.split('@');
  let [width, height] = numbers(plain!.split('x')) as [number, number];
  const browser = await chromium.launch({ channel: 'chrome', args: GPU_FLAGS });
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: Number(ratio),
    locale: 'en-US',
    acceptDownloads: true,
  });
  await context.clock.install();
  /** Another browser with a clock of its own, puts pictures together. */
  const desk = await (await browser.newContext()).newPage();
  const pages: Page[] = [];
  const errors: string[] = [];
  const news: string[] = [];
  let page: Page;
  let file = '';
  let played = 0;
  // Goes on counting, so that a second session never overwrites the pictures of the first.
  let count = Math.max(0, ...readdirSync(folder).map((entry) => parseInt(entry, 10) || 0));

  const pass = async (ms: number, until?: RegExp): Promise<boolean> => {
    for (let left = ms; left > 0; left -= 250) {
      const part = Math.min(250, left);
      await context.clock.runFor(part);
      played += part;
      if (until?.test(await textOf(page))) return true;
    }
    return false;
  };

  const open = async (): Promise<void> => {
    page = await context.newPage();
    pages.push(page);
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(String(error)));
    page.on('dialog', (dialog) => {
      news.push(`browser dialog "${dialog.message()}" was accepted`);
      void dialog.accept();
    });
    page.on('filechooser', (chooser) => {
      if (file) void chooser.setFiles(file);
      else news.push('a file dialog opened without a step "file <path>" before it');
    });
    page.on('download', async (download) => {
      const path = join(folder, download.suggestedFilename());
      await download.saveAs(path);
      news.push(`downloaded ${path}`);
    });
    await page.goto(url);
    // The title comes once the pictures are loaded, which takes real time.
    for (let i = 0; i < 100 && !/New journey/i.test(await textOf(page)); i++) {
      await pass(200);
      await sleep(100);
    }
    await pass(1_500);
  };

  const keep = (kind: string, picture: Buffer): string => {
    const path = join(folder, `${String(++count).padStart(4, '0')}-${kind}.png`);
    writeFileSync(path, picture);
    return path;
  };

  const film = async (seconds: number, many: number, clip?: Clip): Promise<string> => {
    const pictures: Buffer[] = [];
    for (let i = 0; i < many; i++) {
      if (i) await pass((seconds * 1_000) / (many - 1));
      pictures.push(await page.screenshot({ clip }));
    }
    const wide = clip?.width ?? width;
    const columns = Math.min(many, Math.max(1, Math.floor(1920 / Math.min(wide, 640))));
    return keep('film', await sheet(desk, pictures, columns, Math.min(1, 1920 / columns / wide)));
  };

  const step = async (line: string): Promise<string | void> => {
    const [verb, ...words] = line.trim().split(/\s+/) as [string, ...string[]];
    const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0] = numbers(words);
    const text = line.trim().slice(verb.length + 1);
    const at = (x: number, y: number, w: number, h: number): Clip => ({ x, y, width: w, height: h });
    switch (verb) {
      case 'run':
        await pass(a * 1_000);
        return;
      case 'until': {
        const wanted = new RegExp(words.slice(1).join(' '), 'i');
        const before = played;
        const seen = await pass(a * 1_000, wanted);
        return `${seen ? 'seen' : 'NOT seen'} after ${((played - before) / 1_000).toFixed(1)} s: ${wanted}`;
      }
      case 'film':
        if (!(b >= 2)) throw new Error('say how many pictures, at least two: film <seconds> <count>');
        return film(a, b, words.length > 2 ? at(c, d, e, f) : undefined);
      case 'look':
        return keep('look', await sheet(desk, [await page.screenshot()], 1, width >= 1900 && ratio === '1' ? 0.5 : 1));
      case 'shot':
        return keep('shot', await page.screenshot());
      case 'zoom':
        return keep('zoom', await sheet(desk, [await page.screenshot({ clip: at(a, b, c, d) })], 1, e || 3));
      case 'text':
        return textOf(page);
      case 'errors':
        return errors.length ? errors.join('\n') : 'no console errors so far';
      case 'eval':
        return JSON.stringify(await page.evaluate(text));
      case 'file':
        file = text;
        return;
      case 'wait':
        await sleep(a);
        return;
      case 'reload':
        await page.reload();
        await sleep(1_500);
        await pass(2_500);
        return;
      case 'back':
        await page.goBack();
        await pass(500);
        return;
      case 'click':
        await page.mouse.move(a, b, { steps: 3 });
        await pass(34);
        await page.mouse.click(a, b, {
          button: words[2] === 'right' ? 'right' : 'left',
          clickCount: words[2] === 'double' ? 2 : 1,
        });
        break;
      case 'move':
        await page.mouse.move(a, b, { steps: 4 });
        break;
      case 'drag':
        await page.mouse.move(a, b);
        await page.mouse.down();
        await page.mouse.move(c, d, { steps: 12 });
        await pass(34);
        await page.mouse.up();
        break;
      case 'wheel':
        if (words.length > 2) await page.mouse.move(b, c);
        await page.mouse.wheel(0, a);
        break;
      case 'key':
        await page.keyboard.press(words[0]!);
        break;
      case 'hold':
        await page.keyboard.down(words[0]!);
        await pass(b * 1_000);
        await page.keyboard.up(words[0]!);
        break;
      case 'type':
        await page.keyboard.type(text);
        break;
      case 'size':
        [width, height] = numbers(words[0]!.split('x')) as [number, number];
        await page.setViewportSize({ width, height });
        break;
      case 'tab':
        if (pages[a - 1]) page = pages[a - 1]!;
        else await open();
        await page.bringToFront();
        break;
      default:
        throw new Error('no such step, see: npm run play -- help');
    }
    await pass(34);
  };

  await open();
  await standStill(context, page!);
  /** Errors that have been reported already. Those from loading come with the first answer. */
  let told = 0;
  const answer = async (steps: string[], connection: Socket): Promise<void> => {
    for (const line of steps) {
      if (line === 'stop') {
        connection.end('closed');
        await browser.close();
        forgetSocket();
        process.exit();
      }
      appendFileSync(join(folder, 'steps.log'), `${(played / 1_000).toFixed(1)} ${line}\n`);
      const result = await step(line).catch((error: unknown) => `${FAILED} "${line}", ${String(error)}`);
      for (const words of [result, ...news.splice(0)]) if (words) connection.write(`${words}\n`);
    }
    if (errors.length > told) connection.write(`NEW CONSOLE ERRORS:\n${errors.slice(told).join('\n')}\n`);
    told = errors.length;
    connection.end();
  };
  let busy = Promise.resolve();
  const server = createServer((connection) => {
    let input = '';
    connection.on('error', () => {});
    connection.on('data', (chunk) => {
      input += String(chunk);
      if (input.endsWith('\n')) busy = busy.then(() => answer(JSON.parse(input) as string[], connection));
    });
  });
  server.listen(socket);
}

function numbers(words: string[]): number[] {
  return words.map(Number);
}

function textOf(page: Page): Promise<string> {
  return page.evaluate(() => document.body.innerText.replace(/\n{2,}/g, '\n').trim());
}

/** From here on time passes only when it is told to. */
async function standStill(context: BrowserContext, page: Page): Promise<void> {
  // On a busy machine the clock may have passed the chosen moment before the order arrives.
  for (const ahead of [50, 500, 5_000]) {
    const now = await page.evaluate(() => Date.now());
    const done = await context.clock.pauseAt(now + ahead).then(
      () => true,
      () => false,
    );
    if (done) return;
  }
  throw new Error('the clock does not stand still');
}

/** Pictures side by side, enlarged without blurring. */
async function sheet(desk: Page, pictures: Buffer[], columns: number, scale: number): Promise<Buffer> {
  const sources = pictures.map((picture) => `data:image/png;base64,${picture.toString('base64')}`);
  const result = await desk.evaluate(
    async ({ sources, columns, scale }) => {
      const images = await Promise.all(
        sources.map(async (source) => createImageBitmap(await (await fetch(source)).blob())),
      );
      const [w, h] = [Math.round(images[0]!.width * scale), Math.round(images[0]!.height * scale)];
      const canvas = document.createElement('canvas');
      canvas.width = columns * (w + 4) - 4;
      canvas.height = Math.ceil(images.length / columns) * (h + 4) - 4;
      const brush = canvas.getContext('2d')!;
      brush.imageSmoothingEnabled = images.length > 1 && scale < 1;
      brush.imageSmoothingQuality = 'high';
      images.forEach((image, i) => {
        brush.drawImage(image, (i % columns) * (w + 4), Math.floor(i / columns) * (h + 4), w, h);
      });
      return canvas.toDataURL('image/png');
    },
    { sources, columns, scale },
  );
  return Buffer.from(result.slice(result.indexOf(',') + 1), 'base64');
}
