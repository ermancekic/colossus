import { Observable } from '../game/observable';

/** Smallest space the full layout needs, in art pixels. */
const WIDTH = 850;
const HEIGHT = 430;
/** Height of the lower bar with its distance to the edge, in art pixels. The road in the picture stands above it. */
const BAR = 54;
/** Smallest space the compact layout needs. */
const LEAST_WIDTH = 600;
const LEAST_HEIGHT = 320;

export interface Layout {
  /** CSS pixels per art pixel. Always a whole number of device pixels. */
  readonly scale: number;
  /** Size of the window in art pixels. */
  readonly width: number;
  readonly height: number;
  /** Little room: shorter belt, fewer messages. */
  readonly compact: boolean;
  /** An encounter would cover the corners, so it lies above the lower bar, like the fork. */
  readonly low: boolean;
  /** CSS pixels at the lower edge that the lower bar hides. */
  readonly bar: number;
  /** Not even that fits. */
  readonly cramped: boolean;
}

/** The width an encounter needs below the belt, and what the cards in the upper corners take of the window. */
const TALE = 564;
const CORNERS = 386;

/**
 * Whole device pixels per art pixel for a window of this size in device
 * pixels. Two as long as the compact layout fits, because one is hard to read.
 */
export function fitScale(width: number, height: number): number {
  const full = Math.min(Math.floor(width / WIDTH), Math.floor(height / HEIGHT));
  const compact = Math.min(Math.floor(width / LEAST_WIDTH), Math.floor(height / LEAST_HEIGHT));
  return Math.max(full, Math.min(2, compact), 1);
}

function measure(): Layout {
  const ratio = devicePixelRatio;
  const scale = fitScale(innerWidth * ratio, innerHeight * ratio) / ratio;
  const width = Math.floor(innerWidth / scale);
  const height = Math.floor(innerHeight / scale);
  const compact = width < WIDTH - 50 || height < HEIGHT;
  return {
    scale,
    width,
    height,
    compact,
    low: compact || width - CORNERS < TALE,
    cramped: width < LEAST_WIDTH || height < LEAST_HEIGHT,
    bar: BAR * scale,
  };
}

export const layout = new Observable(measure());
addEventListener('resize', () => layout.set(measure()));
