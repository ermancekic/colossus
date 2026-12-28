import { persistent } from '../game/persistent';
import type { Encounter } from '../generated/types';
import type { ViewState, ZoomStep } from '../game/view-state';

export type Motion = 'system' | 'full' | 'calm';
export type HintId =
  | 'site'
  | 'fork'
  | 'look'
  | 'row'
  | 'improve'
  | 'hands'
  | 'tilt'
  | 'lookout'
  | 'weak'
  | 'hunger'
  | 'herbs'
  | 'wish'
  | 'behind'
  | 'burn'
  | 'night'
  | 'storm'
  | 'ear'
  | 'hush'
  | 'walker'
  | 'fever'
  | 'caps'
  | 'bloom'
  | 'deep'
  | 'heron'
  | 'heat'
  | 'shade'
  | 'mirage'
  | 'dunes';

export const motion = persistent<Motion>('colossus-motion', 'system');
/** Slow down to normal speed when danger comes. */
export const caution = persistent('colossus-caution', true);
const zoom = persistent<ZoomStep>('colossus-zoom', 0);
/** Hints that have been read. */
export const seenHints = persistent<readonly HintId[]>('colossus-hints', []);

/** Encounters this player has met, on whatever journey. A new one begins with others. */
export const knownTales = persistent<readonly Encounter[]>('colossus-tales', []);

/** Last looks that have been told, on whatever journey. None comes twice before all have come once. */
export const toldLooks = persistent<readonly number[]>('colossus-last-looks', []);

export const learn = (id: HintId): void => seenHints.update((seen) => (seen.includes(id) ? seen : [...seen, id]));

/** Hands the remembered choices to the world and keeps both in step. */
export function applySettings(view: ViewState): void {
  const system = matchMedia('(prefers-reduced-motion: reduce)');
  const applyMotion = () => {
    const calm = motion.get() === 'system' ? system.matches : motion.get() === 'calm';
    view.calm.set(calm);
    document.documentElement.classList.toggle('calm', calm);
  };
  applyMotion();
  motion.subscribe(applyMotion);
  system.addEventListener('change', applyMotion);

  view.zoom.set(zoom.get());
  view.zoom.subscribe(() => zoom.set(view.zoom.get()));
}
