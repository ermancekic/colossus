/**
 * Makes the recordings of order.ts ready for the game: cuts takes apart, trims
 * them, brings all of them to the same loudness, closes what goes round, and
 * writes web/public/sound/<name>.mp3 and web/src/sound/cuts.ts.
 *
 *   node scripts/sound/cut.ts [names that begin like this]
 *
 * Needs ffmpeg. How loud something is in the game decides web/src/sound/sounds.ts.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { RAW } from './order.ts';
import { ORDERS, type Order, type Tone } from './orders.ts';

const ROOT = join(import.meta.dirname, '../..');
const OUT = join(ROOT, 'web/public/sound');
const LIST = join(ROOT, 'web/src/sound/cuts.ts');

/** Both sides, or only one. */
type Sound = readonly Float32Array[];
/** Seconds: where it begins, and how long it is. */
type Cut = readonly [start: number, length: number];

const RATE = 48_000;
/** Loudness everything is brought to, LUFS, and the highest peak it may have for that. */
const LOUD = { takes: -18, one: -18, air: -23, music: -20, round: -20 } as const;
const PEAK = 0.89;
/** Kilobits a second. Air is mostly wind and may be a little rougher. */
const BITS = { takes: 64, one: 64, air: 80, music: 96, round: 96 } as const;
/** Seconds of silence before, between and after takes: not every browser cuts off what the format puts in front. */
const LEAD = 0.06;
const GAP = 0.12;
/** What goes round has a bit of its end before it and of its beginning behind it, for the same reason. */
const ROLL = 0.1;

const seconds = (samples: number) => Math.round((samples / RATE) * 10_000) / 10_000;
const samples = (time: number) => Math.round(time * RATE);
const decibels = (level: number) => 20 * Math.log10(level + 1e-12);
const factor = (difference: number) => 10 ** (difference / 20);

// --------------------------------------------------------------- reading

function read(file: string): Sound {
  const bytes = readFileSync(file);
  let at = 12;
  let channels = 2;
  while (at < bytes.length) {
    const name = bytes.toString('latin1', at, at + 4);
    const length = bytes.readUInt32LE(at + 4);
    if (name === 'fmt ') {
      channels = bytes.readUInt16LE(at + 10);
      if (bytes.readUInt32LE(at + 12) !== RATE || bytes.readUInt16LE(at + 22) !== 16)
        throw new Error(`${file}: only 48 kHz with 16 bits is known here`);
    }
    if (name === 'data') {
      const count = Math.floor(length / 2 / channels);
      return Array.from({ length: channels }, (_, channel) =>
        Float32Array.from(
          { length: count },
          (_, i) => bytes.readInt16LE(at + 8 + 2 * (i * channels + channel)) / 32_768,
        ),
      );
    }
    at += 8 + length + (length & 1);
  }
  throw new Error(`${file} holds no sound`);
}

// ------------------------------------------------------------- measuring

/** One filter of second order over the whole sound. */
function filter(input: Float32Array, [b0, b1, b2, a1, a2]: readonly number[]): Float32Array {
  const output = new Float32Array(input.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x = input[i]!;
    const y = b0! * x + b1! * x1 + b2! * x2 - a1! * y1 - a2! * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    output[i] = y;
  }
  return output;
}

/** What the ear makes of it: low tones count less, high ones a little more. After ITU-R BS.1770, for 48 kHz. */
const HEARD = [
  [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585],
  [1, -2, 1, -1.99004745483398, 0.99007225036621],
] as const;

/** Loudness of every window of this many seconds, LUFS. */
function loudness(sound: Sound, window: number, step: number): number[] {
  const heard = sound.map((channel) => HEARD.reduce<Float32Array>((x, stage) => filter(x, stage), channel));
  const [width, hop] = [Math.min(samples(window), sound[0]!.length), samples(step)];
  const result: number[] = [];
  for (let from = 0; from + width <= sound[0]!.length; from += hop) {
    let power = 0;
    for (const channel of heard) for (let i = from; i < from + width; i++) power += channel[i]! ** 2;
    // One side alone is as loud as the same on both.
    result.push(10 * Math.log10(((power / width) * 2) / sound.length + 1e-12) - 0.691);
  }
  return result;
}

/** Small things have nothing below 140 Hz but the rumble of the recording. */
const LOW_CUT = ['ui/', 'town/lamp', 'town/pluck', 'town/herbs', 'town/cloth', 'town/shout', 'town/rope', 'war/arrow'];
function cutLow(channel: Float32Array): Float32Array {
  const w = (2 * Math.PI * 140) / RATE;
  const [cos, alpha] = [Math.cos(w), Math.sin(w) / Math.SQRT2];
  const stage = [(1 + cos) / 2, -1 - cos, (1 + cos) / 2, -2 * cos, 1 - alpha].map((x) => x / (1 + alpha));
  return filter(filter(channel, stage), stage);
}

/** Louder or quieter below, above or around a pitch. After the Audio EQ Cookbook by R. Bristow-Johnson. */
function colored(sound: Sound, tones: readonly Tone[]): Sound {
  return tones.reduce<Sound>((all, [range, hertz, decibels]) => {
    const w = (2 * Math.PI * hertz) / RATE;
    const [cos, a] = [Math.cos(w), 10 ** (decibels / 40)];
    // A shelf is as steep as it can be without a bump, a hill is an octave and a half wide.
    const alpha = Math.sin(w) / (range === 'around' ? 1.9 : Math.SQRT2);
    const root = 2 * Math.sqrt(a) * alpha;
    const side = range === 'low' ? 1 : -1;
    const [b0, b1, b2, a0, a1, a2] =
      range === 'around'
        ? [1 + alpha * a, -2 * cos, 1 - alpha * a, 1 + alpha / a, -2 * cos, 1 - alpha / a]
        : [
            a * (a + 1 - side * (a - 1) * cos + root),
            2 * side * a * (a - 1 - side * (a + 1) * cos),
            a * (a + 1 - side * (a - 1) * cos - root),
            a + 1 + side * (a - 1) * cos + root,
            -2 * side * (a - 1 + side * (a + 1) * cos),
            a + 1 + side * (a - 1) * cos - root,
          ];
    return all.map((channel) => filter(channel, [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0]));
  }, sound);
}

/** Holds back the loudest strokes of a piece by half, so that none of them jumps out of a quiet hour. */
function evened(sound: Sound): Sound {
  const loud = factor(average(sound) + 5);
  const [quick, slow] = [Math.exp(-1 / samples(0.004)), Math.exp(-1 / samples(0.25))];
  const gain = new Float32Array(sound[0]!.length);
  let level = 0;
  for (let i = 0; i < gain.length; i++) {
    const now = sound.reduce((most, channel) => Math.max(most, Math.abs(channel[i]!)), 0);
    level = now + (level - now) * (now > level ? quick : slow);
    gain[i] = level > loud ? Math.sqrt(loud / level) : 1;
  }
  return sound.map((channel) => channel.map((x, i) => x * gain[i]!));
}

const loudest = (sound: Sound) => Math.max(...loudness(sound, 0.1, 0.02));

/** Of a whole piece. Pauses do not count. */
function average(sound: Sound): number {
  const mean = (list: readonly number[]) =>
    10 * Math.log10(list.reduce((sum, x) => sum + 10 ** (x / 10), 0) / list.length);
  const blocks = loudness(sound, 0.4, 0.1).filter((x) => x > -70);
  const limit = mean(blocks) - 10;
  return mean(blocks.filter((x) => x > limit));
}

const peakOf = (sound: Sound) =>
  sound.reduce((most, channel) => channel.reduce((m, x) => Math.max(m, Math.abs(x)), most), 0);

function louder(sound: Sound, by: number): Sound {
  const gain = Math.min(factor(by), PEAK / (peakOf(sound) + 1e-9));
  return sound.map((channel) => channel.map((x) => x * gain));
}

// --------------------------------------------------------------- cutting

const slice = (sound: Sound, from: number, to: number): Sound =>
  sound.map((channel) => channel.slice(Math.max(0, from), Math.min(channel.length, to)));

const oneSide = (sound: Sound): Sound =>
  sound.length === 1 ? sound : [sound[0]!.map((x, i) => (x + sound[1]![i]!) / 2)];

const join_ = (parts: readonly Sound[]): Sound =>
  parts[0]!.map((_, channel) => {
    const whole = new Float32Array(parts.reduce((sum, part) => sum + part[0]!.length, 0));
    let at = 0;
    for (const part of parts) {
      whole.set(part[channel]!, at);
      at += part[channel]!.length;
    }
    return whole;
  });

const silence = (time: number, like: Sound): Sound => like.map(() => new Float32Array(samples(time)));

function fade(sound: Sound, into: number, out: number): Sound {
  const [first, last] = [samples(into), samples(out)];
  return sound.map((channel) =>
    channel.map((x, i) => {
      const end = channel.length - 1 - i;
      const comes = i < first ? 0.5 - 0.5 * Math.cos((Math.PI * i) / first) : 1;
      const goes = end < last ? 0.5 - 0.5 * Math.cos((Math.PI * end) / last) : 1;
      return x * comes * goes;
    }),
  );
}

const STEP = samples(0.005);
/** Level of every five milliseconds, decibels. */
function levels(sound: Sound): number[] {
  const result: number[] = [];
  for (let from = 0; from < sound[0]!.length; from += STEP) {
    let most = 0;
    for (const channel of sound) {
      let power = 0;
      const to = Math.min(channel.length, from + STEP);
      for (let i = from; i < to; i++) power += channel[i]! ** 2;
      most = Math.max(most, power / (to - from));
    }
    result.push(10 * Math.log10(most + 1e-12));
  }
  return result;
}

/** Decibels below the loudest moment at which something begins and ends, and above the noise of the recording at least. */
const BEGINS = 34;
const ENDS = 48;
const ABOVE_NOISE = 9;
/** What is so much quieter than the others has not become anything. */
const FAILED = 22;
/** Seconds of silence after which it is not the same take any more. A button has only one thing to say. */
const REST = { usual: 1.15, ui: 0.35 } as const;

/**
 * Cuts off what is not to be heard before and after it, and lets it end softly.
 * `noise`: decibels of the recording where nothing happens. `rest`: seconds of silence that may be in the middle of it.
 */
function trim(sound: Sound, noise: number, rest: number): Sound {
  const level = levels(sound);
  const top = Math.max(...level);
  const [begins, ends] = [BEGINS, ENDS].map((below) => Math.max(top - below, noise + ABOVE_NOISE)) as [number, number];
  const loudest = level.indexOf(top);
  let [first, last] = [loudest, loudest];
  for (let i = loudest, silent = 0; i >= 0 && silent * 0.005 < rest; i--)
    if (level[i]! > begins) [first, silent] = [i, 0];
    else silent++;
  for (let i = loudest, silent = 0; i < level.length && silent * 0.005 < rest; i++)
    if (level[i]! > ends) [last, silent] = [i, 0];
    else silent++;
  const from = first * STEP - samples(0.008);
  const to = (last + 1) * STEP + samples(0.03);
  const length = seconds(to - Math.max(0, from));
  return fade(slice(sound, from, to), 0.004, Math.min(0.3, 0.3 * length));
}

function takesOf(sound: Sound, { name, args }: Order): Sound[] {
  const every = args.sections ? args.seconds / args.sections.length : args.seconds;
  const count = Math.round(args.seconds / every);
  const places = Array.from({ length: count }, (_, i) =>
    slice(sound, samples(i * every - (i ? 0.12 : 0)), samples((i + 1) * every - 0.12)),
  );
  const tops = places.map((place) => Math.max(...levels(place)));
  const usual = [...tops].sort((a, b) => a - b)[Math.floor(count / 2)]!;
  const good = places.filter((_, i) => tops[i]! > usual - FAILED && tops[i]! > -72);
  const quiet = levels(sound).sort((a, b) => a - b);
  const noise = quiet[Math.floor(quiet.length * 0.03)]!;
  const rest = !args.sections ? Infinity : name.startsWith('ui/') ? REST.ui : REST.usual;
  return good.map((place) => trim(place, noise, rest));
}

// ----------------------------------------------------------- going round

/** Lets the last part of a round run into what came before its beginning. */
function close(sound: Sound, from: number, to: number, over: number, alike: number): Sound {
  const width = samples(over);
  return sound.map((channel) => {
    const round = channel.slice(from, to);
    for (let i = 0; i < width; i++) {
      const part = (Math.PI / 2) * ((i + 0.5) / width);
      const [goes, comes] = [Math.cos(part), Math.sin(part)];
      // The more alike both are, the more they add up.
      const same = Math.sqrt(goes ** 2 + comes ** 2 + 2 * alike * goes * comes);
      round[round.length - width + i] = (goes * channel[to - width + i]! + comes * channel[from - width + i]!) / same;
    }
    return round;
  });
}

/** Strength of eight ranges of pitch, a hundred times a second: enough to find the same bar again. */
function outline(sound: Sound): Float32Array[] {
  const [mono] = oneSide(sound);
  const hop = RATE / 100;
  return [60, 120, 240, 480, 960, 1900, 3800, 7600].map((middle) => {
    const w = (2 * Math.PI * middle) / RATE;
    const alpha = Math.sin(w) / (2 * 1.2);
    const band = filter(
      mono!,
      [alpha, 0, -alpha, -2 * Math.cos(w), 1 - alpha].map((x) => x / (1 + alpha)),
    );
    const result = new Float32Array(Math.floor(band.length / hop));
    for (let n = 0; n < result.length; n++) {
      let power = 0;
      for (let i = n * hop; i < (n + 1) * hop; i++) power += band[i]! ** 2;
      result[n] = Math.log(power + 1e-7);
    }
    return result;
  });
}

function likeness(a: Float32Array, b: Float32Array): number {
  const mean = (x: Float32Array) => x.reduce((sum, value) => sum + value, 0) / x.length;
  const [ma, mb] = [mean(a), mean(b)];
  let [ab, aa, bb] = [0, 1e-9, 1e-9];
  for (let i = 0; i < a.length; i++) {
    ab += (a[i]! - ma) * (b[i]! - mb);
    aa += (a[i]! - ma) ** 2;
    bb += (b[i]! - mb) ** 2;
  }
  return ab / Math.sqrt(aa * bb);
}

/** Where a piece of music sounds the same twice, as far apart as possible: there it can jump back. */
function seam(sound: Sound, tempo: number): { from: number; to: number; alike: number } {
  const bands = outline(sound);
  const length = bands[0]!.length;
  const WINDOW = 300;
  const bar = (4 * 60 * 100) / tempo;
  let best = { from: 0, to: 0, alike: -1, score: -Infinity };
  for (let from = WINDOW; from < length * 0.3; from += 10) {
    for (let bars = Math.floor((length - from - 150) / bar); bars * bar > length * 0.5; bars--) {
      // It need not have kept the tempo to the hundredth.
      for (let drift = -30; drift <= 30; drift += 3) {
        const to = Math.round(from + bars * bar + drift);
        if (to + 150 > length) continue;
        let alike = 0;
        for (const band of bands)
          alike += likeness(band.subarray(from - 150, from + 150), band.subarray(to - 150, to + 150)) / bands.length;
        const score = alike + (0.15 * (to - from)) / length;
        if (score > best.score) best = { from, to, alike, score };
      }
    }
  }
  // Now to the sample, by the waves themselves.
  const [mono] = oneSide(sound);
  const at = (best.from * RATE) / 100;
  const [width, search] = [samples(0.4), samples(0.03)];
  const here = mono!.subarray(at - width / 2, at + width / 2);
  let [to, alike] = [(best.to * RATE) / 100, -1];
  const about = to;
  for (let shift = -search; shift <= search; shift += 4) {
    const from = about + shift - width / 2;
    if (from + width > mono!.length) break;
    const same = likeness(here, mono!.subarray(from, from + width));
    if (same > alike) [to, alike] = [about + shift, same];
  }
  console.log(
    `    jumps from ${seconds(to)} s back to ${seconds(at)} s, outline ${best.alike.toFixed(2)}, waves ${alike.toFixed(2)}`,
  );
  return { from: at, to, alike: Math.max(0, alike) };
}

/** The whole round, with a bit of itself on both sides. */
function rolled(round: Sound): { sound: Sound; cuts: Cut[] } {
  const length = round[0]!.length;
  const roll = samples(ROLL);
  return {
    sound: join_([slice(round, length - roll, length), round, slice(round, 0, roll)]),
    cuts: [[ROLL, seconds(length)]],
  };
}

// --------------------------------------------------------------- one by one

function prepare(order: Order, recording: Sound): { sound: Sound; cuts: Cut[] } {
  const loud = LOUD[order.kind];
  const sound = order.tone ? colored(recording, order.tone) : recording;
  switch (order.kind) {
    case 'takes':
    case 'one': {
      const clean = LOW_CUT.some((start) => order.name.startsWith(start)) ? sound.map(cutLow) : sound;
      const sides = order.wide ? clean : oneSide(clean);
      const takes = takesOf(sides, order).map((take) => louder(take, loud - loudest(take)));
      const cuts: Cut[] = [];
      const parts: Sound[] = [silence(LEAD, sides)];
      let at = LEAD;
      for (const take of takes) {
        cuts.push([Math.round(at * 10_000) / 10_000, seconds(take[0]!.length)]);
        parts.push(take, silence(GAP, sides));
        at += seconds(take[0]!.length) + GAP;
      }
      return { sound: join_(parts), cuts };
    }
    case 'air': {
      const OVER = 4;
      const from = samples(OVER + 0.3);
      const round = close(sound, from, sound[0]!.length - samples(0.3), OVER, 0);
      return rolled(louder(round, loud - average(round)));
    }
    case 'round': {
      const { from, to, alike } = seam(sound, order.tempo!);
      const round = evened(close(sound, from, to, 0.2, alike));
      return rolled(louder(round, loud - average(round)));
    }
    case 'music': {
      const level = levels(sound);
      const begins = Math.floor((order.from ?? 0) / 0.005);
      const first = begins + level.slice(begins).findIndex((x) => x > -56);
      const last = level.findLastIndex((x) => x > -60);
      const piece = evened(slice(sound, first * STEP - samples(0.05), (last + 1) * STEP));
      // Some end by themselves, others are led away.
      const tail = Math.max(...levels(slice(piece, piece[0]!.length - samples(0.6), piece[0]!.length)));
      const whole = fade(piece, 0.02, tail > -46 ? 5 : 1.5);
      return { sound: louder(whole, loud - average(whole)), cuts: [[0, seconds(whole[0]!.length)]] };
    }
  }
}

function encode(sound: Sound, file: string, bits: number): void {
  const count = sound[0]!.length;
  const pcm = Buffer.alloc(count * sound.length * 4);
  for (let i = 0; i < count; i++)
    for (const [channel, side] of sound.entries()) pcm.writeFloatLE(side[i]!, 4 * (i * sound.length + channel));
  mkdirSync(dirname(file), { recursive: true });
  const { status, stderr } = spawnSync(
    'ffmpeg',
    `-y -v error -f f32le -ar ${RATE} -ac ${sound.length} -i - -map_metadata -1 -id3v2_version 0 -ar 44100 -c:a libmp3lame -abr 1 -b:a ${sound.length === 1 ? Math.round(bits * 0.75) : bits + 16}k`
      .split(' ')
      .concat(file),
    { input: pcm, maxBuffer: 1 << 30 },
  );
  if (status !== 0) throw new Error(`${file}: ${stderr}`);
}

/** What has been cut before, so that only some of them can be done again. */
async function known(): Promise<Record<string, readonly Cut[]>> {
  if (!existsSync(LIST)) return {};
  const { CUTS } = (await import(pathToFileURL(LIST).href)) as { CUTS: Record<string, readonly Cut[]> };
  return { ...CUTS };
}

async function main(): Promise<void> {
  const names = process.argv.slice(2);
  const cuts = await known();
  for (const order of ORDERS) {
    const { name, kind, args } = order;
    if (names.length && !names.some((start) => name.startsWith(start))) continue;
    const file = join(RAW, `${name}.wav`);
    if (!existsSync(file)) {
      if (names.length) console.log(`✗ ${name} has not been recorded`);
      continue;
    }
    const done = prepare(order, read(file));
    encode(done.sound, join(OUT, `${name}.mp3`), BITS[kind]);
    cuts[name] = done.cuts;
    const asked = kind === 'takes' ? args.sections!.length : 1;
    console.log(
      `${done.cuts.length < asked ? '!' : '✓'} ${name}: ${done.cuts.length} of ${asked}, ${done.cuts.map(([, length]) => length.toFixed(2)).join(' ')} s, peak ${decibels(peakOf(done.sound)).toFixed(1)}`,
    );
  }
  const list = Object.keys(cuts)
    .filter((name) => ORDERS.some((order) => order.name === name))
    .sort()
    .map((name) => `  '${name}': ${JSON.stringify(cuts[name]).replaceAll(',', ', ')},`);
  mkdirSync(dirname(LIST), { recursive: true });
  writeFileSync(
    LIST,
    `/**
 * Written by scripts/sound/cut.ts, never by hand: where in its file every take of
 * a sound begins and how long it is, in seconds. For what goes round it is the round.
 */
export const CUTS = {
${list.join('\n')}
} as const satisfies Record<string, readonly (readonly [start: number, length: number])[]>;

export type SoundName = keyof typeof CUTS;
`,
  );
  spawnSync('npx', ['prettier', '--write', LIST], { cwd: ROOT, shell: true });
}

await main();
