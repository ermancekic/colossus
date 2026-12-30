/**
 * Tries a packed game: `node scripts/desktop.ts <folder> [picture.png]`. It has to
 * open, set out on a journey, save it when the window is closed, find it again, and
 * get over a graphics card that starts anew. Speaks to the window the way the
 * developer tools of a browser do, so that nothing about it is different from the
 * game people download. Needs nothing installed.
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

const [folder, picture] = process.argv.slice(2);
if (!folder) throw new Error('Which folder? desktop/out/colossus-linux-x64, for example.');
const program = join(resolve(folder), process.platform === 'win32' ? 'Colossus.exe' : 'colossus');
const BEAST = 'Bramble';
const PATIENCE_MS = 30_000;
/** Of 255. The land has 120 to 150 at the start of a journey, a window without it 43 at most, and one whose card is gone is white. */
const LIT = { least: 75, most: 200 };
/** What PixiJS says about a card that goes while it is at work. The picture has to come back all the same. */
const GONE = /^PixiJS Error: Could not (retrieve|initialize) shader/;
// Nobody who tries it out writes into real saves.
const home = mkdtempSync(join(tmpdir(), 'colossus-'));
const errors: string[] = [];
/** What the program itself has said, the graphics card with it. */
let said = '';

interface Reply {
  id?: number;
  method?: string;
  params?: any;
  result?: any;
  error?: { message: string };
}

async function open() {
  const started = performance.now();
  const game = spawn(program, [`--user-data-dir=${home}`, '--remote-debugging-port=0'], { stdio: 'pipe' });
  said = '';
  const port = await new Promise<string>((found, failed) => {
    game.stderr.on('data', (words) => {
      said += words;
      const [, port] = /DevTools listening on ws:\/\/[^:]+:(\d+)/.exec(said) ?? [];
      if (port) found(port);
    });
    game.on('error', failed);
    game.on('exit', (code) => failed(new Error(`It ended at once (${code}):\n${said}`)));
    setTimeout(() => failed(new Error(`It does not open:\n${said}`)), PATIENCE_MS).unref();
  });
  type Target = { type: string; webSocketDebuggerUrl: string };
  const findPage = async () =>
    ((await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as Target[]).find(
      ({ type }) => type === 'page',
    );
  const target = await until('the page', findPage);
  const line = new WebSocket(target.webSocketDebuggerUrl);
  await once(line, 'open');

  const waiting = new Map<number, (reply: Reply) => void>();
  line.addEventListener('message', ({ data }) => {
    const reply = JSON.parse(data) as Reply;
    if (reply.id) waiting.get(reply.id)?.(reply);
    if (reply.method === 'Runtime.exceptionThrown') errors.push(reply.params.exceptionDetails.exception?.description);
    if (reply.method === 'Runtime.consoleAPICalled' && reply.params.type === 'error')
      errors.push(reply.params.args.map((arg: any) => arg.value ?? arg.description).join(' '));
  });
  let last = 0;
  const send = (method: string, params = {}) =>
    new Promise<any>((done, failed) => {
      waiting.set(++last, ({ result, error }) => (error ? failed(new Error(error.message)) : done(result)));
      line.send(JSON.stringify({ id: last, method, params }));
    });
  const run = async (expression: string) => {
    const { result } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    return result.value;
  };
  await send('Runtime.enable');

  const window = {
    run,
    send,
    /** Waits until there is land behind the words, lit by the sun. */
    look: () =>
      until('land in the picture', async () => {
        const { data } = await send('Page.captureScreenshot');
        return run(`(async () => {
          const picture = await createImageBitmap(await (await fetch('data:image/png;base64,${data}')).blob());
          const context = new OffscreenCanvas(1, 1).getContext('2d');
          const [width, height] = [picture.width / 5, picture.height / 5];
          context.imageSmoothingQuality = 'high';
          context.drawImage(picture, 1.5 * width, 3 * height, width, height, 0, 0, 1, 1);
          const light = Math.max(...context.getImageData(0, 0, 1, 1).data.slice(0, 3));
          return light > ${LIT.least} && light < ${LIT.most} && !document.querySelector('dialog[open]');
        })()`);
      }),
    /** Waits for a button with these words and presses it. */
    press: async (words: string) => {
      const button = `[...document.querySelectorAll('button')].findLast((one) => (one.ariaLabel ?? one.innerText).trim() === ${JSON.stringify(words)})`;
      await until(`“${words}”`, () => run(`Boolean(${button})`));
      await run(`${button}.click()`);
    },
    sees: (words: string) =>
      until(`“${words}”`, () =>
        run(
          `document.body.innerText.includes(${JSON.stringify(words)}) || Boolean(document.querySelector('[aria-label=${JSON.stringify(words)}]'))`,
        ),
      ),
    gone: async () => {
      await Promise.race([
        once(game, 'exit'),
        wait(PATIENCE_MS, undefined, { ref: false }).then(() => {
          throw new Error('It does not end.');
        }),
      ]);
    },
    kill: () => game.kill(),
  };
  await window.sees('New journey');
  console.log(`✓ the title is there after ${((performance.now() - started) / 1000).toFixed(1)} s`);
  return window;
}

async function until<T>(what: string, look: () => Promise<T | undefined | false>): Promise<T> {
  for (const end = performance.now() + PATIENCE_MS; performance.now() < end; await wait(200)) {
    // Between two pages there is nobody to ask.
    const found = await look().catch(() => undefined);
    if (found) return found;
  }
  throw new Error(`There is no ${what}.`);
}

let game: Awaited<ReturnType<typeof open>> | null = null;
try {
  game = await open();
  if (await game.run(`fetch('https://example.com').then(() => true, () => false)`))
    throw new Error('It reaches the internet, and it never should.');
  console.log('✓ it stays offline');

  await game.press('New journey');
  await game.sees('What is your beast called?');
  await game.run(`document.querySelector('dialog input').select()`);
  await game.send('Input.insertText', { text: BEAST });
  await game.press('Set out');
  await game.sees(`Look at ${BEAST}`);
  // Ends the flight down from the clouds. There is none where the system asks for less motion, on a Windows server for example.
  await game.run(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))`);
  await wait(4_000);
  if (picture) {
    const { data } = await game.send('Page.captureScreenshot');
    writeFileSync(picture, Buffer.from(data, 'base64'));
  }
  await game.look();
  console.log('✓ the land is in the picture');
  await game.press('Menu (Esc)');
  await game.press('Quit');
  await game.gone();
  console.log('✓ a journey sets out, and the window closes');

  game = await open();
  await game.press(`Continue with ${BEAST}`);
  await game.sees(`Look at ${BEAST}`);
  console.log('✓ the journey goes on where it was left');

  await game.look();
  await game.send('Browser.crashGpuProcess');
  await wait(3_000);
  await game.look();
  console.log('✓ the picture comes back when the graphics card has started anew');

  await game.run(`window.before = true; setTimeout(() => location.reload())`);
  await until('new page', async () => (await game!.run('window.before')) !== true);
  await game.press(`Continue with ${BEAST}`);
  await game.sees(`Look at ${BEAST}`);
  console.log('✓ it can be loaded anew');
  // This time like the cross in the corner of the window.
  void game.send('Page.close').catch(() => {});
  await game.gone();
  const complaints = errors.filter((words) => !GONE.test(words));
  if (complaints.length > 0) throw new Error(`The game complained:\n${complaints.join('\n')}`);
} catch (error) {
  const words = said.split('\n').filter((line) => /gpu/i.test(line));
  console.error(['Of the graphics card the program said:', ...words.slice(-20)].join('\n'));
  throw error;
} finally {
  game?.kill();
  rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
}
