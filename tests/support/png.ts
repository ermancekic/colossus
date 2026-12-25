import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

export interface Pixels {
  readonly width: number;
  readonly height: number;
  /** One number per pixel, row by row: 0xaabbggrr. */
  readonly data: Uint32Array;
}

/** Color type 6 with 8 bits per channel: the only kind that Pixelator writes. */
const RGBA8 = 0x0806;
const CHANNELS = 4;

/** Every single pixel of a PNG, without a browser. */
export function readPng(path: string): Pixels {
  const file = readFileSync(path);
  const [width, height] = [file.readUInt32BE(16), file.readUInt32BE(20)];
  if (file.readUInt16BE(24) !== RGBA8) throw new Error(`${path} is not an RGBA picture with 8 bits per channel`);
  const packed: Buffer[] = [];
  for (let at = 8; at < file.length;) {
    const length = file.readUInt32BE(at);
    if (file.toString('latin1', at + 4, at + 8) === 'IDAT') packed.push(file.subarray(at + 8, at + 8 + length));
    // Length, name and checksum stand around the data.
    at += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(packed));
  const stride = CHANNELS * width;
  const bytes = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) unfilter(raw, y * (stride + 1), bytes, y * stride, stride);
  return { width, height, data: new Uint32Array(bytes.buffer) };
}

/** A row holds only what is different from its neighbors: to the left, above, or a guess from both. */
function unfilter(raw: Uint8Array, from: number, out: Uint8Array, to: number, stride: number): void {
  const filter = raw[from]!;
  for (let i = 0; i < stride; i++) {
    const left = i < CHANNELS ? 0 : out[to + i - CHANNELS]!;
    const up = to === 0 ? 0 : out[to + i - stride]!;
    let guess = 0;
    if (filter === 1) guess = left;
    else if (filter === 2) guess = up;
    else if (filter === 3) guess = (left + up) >> 1;
    else if (filter === 4) guess = paeth(left, up, i < CHANNELS || to === 0 ? 0 : out[to + i - stride - CHANNELS]!);
    out[to + i] = raw[from + 1 + i]! + guess;
  }
}

function paeth(left: number, up: number, corner: number): number {
  const [byLeft, byUp, byCorner] = [Math.abs(up - corner), Math.abs(left - corner), Math.abs(left + up - 2 * corner)];
  return byLeft <= byUp && byLeft <= byCorner ? left : byUp <= byCorner ? up : corner;
}
