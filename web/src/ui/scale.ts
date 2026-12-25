import { Observable } from '../game/observable';

/** Smallest space the full layout needs, in art pixels. */
const WIDTH = 850;
const HEIGHT = 430;
/** Height of the lower bar with its distance to the edge, in art pixels. The road in the picture stands above it. */
const BAR = 54;

export interface Layout {
  /** CSS pixels per art pixel. Always a whole number of device pixels. */
  readonly scale: number;
  /** Size of the window in art pixels. */
  readonly width: number;
  readonly height: number;
  /** Little room: shorter belt, fewer messages. */
  readonly compact: boolean;
  /** CSS pixels at the lower edge that the lower bar hides. */
  readonly bar: number;
}

/** Whole device pixels per art pixel for a window of this size in device pixels. */
export function fitScale(width: number, height: number): number {
  return Math.max(2, Math.min(Math.floor(width / WIDTH), Math.floor(height / HEIGHT)));
}

function measure(): Layout {
  const ratio = devicePixelRatio;
  const scale = fitScale(innerWidth * ratio, innerHeight * ratio) / ratio;
  const width = Math.floor(innerWidth / scale);
  const height = Math.floor(innerHeight / scale);
  return { scale, width, height, compact: width < WIDTH - 50 || height < HEIGHT, bar: BAR * scale };
}

export const layout = new Observable(measure());
addEventListener('resize', () => layout.set(measure()));
