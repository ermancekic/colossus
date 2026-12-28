/**
 * Records what the built game really sounds like, for whoever cannot be there
 * to hear it, and says how loud it is.
 *
 *   npx vite build && node scripts/sound/listen.ts tmp/title.wav --seconds 30
 *   node scripts/sound/listen.ts tmp/fight.wav --file tests/fixtures/battle.colossus.json --seconds 40
 *   node scripts/sound/listen.ts tmp/start.wav --new Bramble --seconds 90 --keys '5:w 20:e 30:c'
 *
 * `--keys`: seconds after the beginning of the recording and the key that is
 * pressed then. `--picture` keeps a picture of the last moment next to it.
 * `--speed 2` plays faster. Needs Chrome and ffmpeg.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { preview } from 'vite';
import { openPage } from '../../tests/support/chrome.ts';
import { playFile } from '../../tests/support/game.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    seconds: { type: 'string', default: '30' },
    file: { type: 'string' },
    new: { type: 'string' },
    keys: { type: 'string', default: '' },
    speed: { type: 'string' },
    size: { type: 'string', default: '1600x900' },
    picture: { type: 'boolean', default: false },
    port: { type: 'string', default: process.env.PORT ?? '5479' },
  },
});
const out = resolve(positionals[0] ?? 'tmp/heard.wav');
const seconds = Number(values.seconds);
const root = join(import.meta.dirname, '../..');

/** Runs in the page before the game does: whatever goes to the loudspeakers is written down as well. */
function tap(): void {
  const connect = AudioNode.prototype.connect as (this: AudioNode, ...to: unknown[]) => AudioNode;
  AudioNode.prototype.connect = function (this: AudioNode, ...to: unknown[]) {
    if (to[0] instanceof AudioDestinationNode && !('heard' in window)) {
      const tape = new MediaStreamAudioDestinationNode(this.context as AudioContext);
      connect.call(this, tape);
      Object.assign(window, { heard: tape.stream });
    }
    return connect.apply(this, to);
  } as typeof AudioNode.prototype.connect;
}

const record = (ms: number) =>
  new Promise<string>((done) => {
    const { heard } = window as unknown as { heard: MediaStream };
    const recorder = new MediaRecorder(heard, { mimeType: 'audio/webm;codecs=pcm' });
    const parts: Blob[] = [];
    recorder.ondataavailable = ({ data }) => parts.push(data);
    recorder.onstop = () => {
      const reader = new FileReader();
      reader.onload = () => done((reader.result as string).split(',')[1]!);
      reader.readAsDataURL(new Blob(parts));
    };
    recorder.start(1_000);
    setTimeout(() => recorder.stop(), ms);
  });

const server = await preview({
  root: join(root, 'web'),
  configFile: join(root, 'vite.config.ts'),
  logLevel: 'warn',
  preview: { port: Number(values.port) },
});
const [width, height] = values.size.split('x').map(Number);
const { browser, page, errors } = await openPage('about:blank', { width, height });
try {
  await page.addInitScript(tap);
  await page.goto(`http://127.0.0.1:${values.port}`);
  await page.getByRole('button', { name: 'New journey' }).waitFor();
  if (values.file) await playFile(page, resolve(values.file));
  else if (values.new) {
    await page.getByRole('button', { name: 'New journey' }).click();
    await page.getByRole('textbox', { name: 'What is your beast called?' }).fill(values.new);
    await page.getByRole('textbox', { name: 'Seed' }).fill('listen');
    await page.getByRole('button', { name: 'Set out' }).click();
  } else await page.mouse.click(4, 4);
  await page.waitForFunction(() => 'heard' in window);
  if (values.speed) await page.keyboard.press(values.speed);
  for (const [, at, key] of values.keys.matchAll(/([\d.]+):(\S+)/g))
    setTimeout(() => void page.keyboard.press(key!).catch(() => {}), Number(at) * 1000);
  const tape = await page.evaluate(record, seconds * 1000);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(`${out}.webm`, Buffer.from(tape, 'base64'));
  spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', `${out}.webm`, '-ar', '48000', out]);
  rmSync(`${out}.webm`);
  if (values.picture) await page.screenshot({ path: out.replace(/\.wav$/, '.png') });
  const { stderr } = spawnSync('ffmpeg', ['-nostats', '-i', out, '-af', 'ebur128=peak=true', '-f', 'null', '-'], {
    encoding: 'utf8',
  });
  const said = stderr.slice(stderr.lastIndexOf('Summary:'));
  const read = (name: string) => /-?[\d.]+|-inf/.exec(said.slice(said.indexOf(name) + name.length))?.[0];
  console.log(`${out}: ${read('I:')} LUFS, range ${read('LRA:')}, peak ${read('Peak:')} dBFS`);
  if (errors.length) console.log(errors.join('\n'));
} finally {
  await browser.close();
  await server.close();
}
