import { Observable } from '../game/observable';

/** Smallest space the full layout needs, in art pixels. */
const WIDTH = 850;
const HEIGHT = 430;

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
}

/** The width an encounter needs below the belt, and what the cards in the upper corners take of the window. */
const TALE = 564;
const CORNERS = 386;

/** Whole device pixels per art pixel for a window of this size in device pixels. */
export function fitScale(width: number, height: number): number {
  return Math.max(2, Math.min(Math.floor(width / WIDTH), Math.floor(height / HEIGHT)));
}

function measure(): Layout {
  const ratio = devicePixelRatio;
  const scale = fitScale(innerWidth * ratio, innerHeight * ratio) / ratio;
  const width = Math.floor(innerWidth / scale);
  const height = Math.floor(innerHeight / scale);
  const compact = width < WIDTH - 50 || height < HEIGHT;
  return { scale, width, height, compact, low: compact || width - CORNERS < TALE };
}

export const layout = new Observable(measure());
addEventListener('resize', () => layout.set(measure()));
