import { persistent } from '../game/persistent';
import type { Encounter } from '../generated/types';
import type { ViewState, ZoomStep } from '../game/view-state';
import { sounds, type Volumes } from '../sound';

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
  | 'worn'
  | 'close'
  | 'laden'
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

/** The first steps, in the order in which somebody usually comes to them. */
export const STEPS = ['gather', 'rest', 'on', 'tent', 'beast', 'people', 'watch', 'end'] as const;
export type StepId = (typeof STEPS)[number];

export const motion = persistent<Motion>('colossus-motion', 'system');
/** Slow down to normal speed when danger comes. */
export const caution = persistent('colossus-caution', true);
const zoom = persistent<ZoomStep>('colossus-zoom', 0);
/** How loud music, world and interface are, 0..10 each, and whether anything is to be heard at all. */
export const volumes = persistent<Volumes>('colossus-sound', { music: 6, world: 8, ui: 6, on: true });
/** Hints that have been read. */
export const seenHints = persistent<readonly HintId[]>('colossus-hints', []);

/** So many hints somebody has read who does not have to be shown the first steps any more. */
const NO_BEGINNER = 3;
/** What of the first steps this player has done, on whatever journey. */
export const learnedSteps = persistent<readonly StepId[]>(
  'colossus-steps',
  seenHints.get().length >= NO_BEGINNER ? STEPS : [],
);

/** How far the best of all journeys has come, permille of the way to the valley. */
export const farthest = persistent('colossus-farthest', 0);

/** Encounters this player has met, on whatever journey. A new one begins with others. */
export const knownTales = persistent<readonly Encounter[]>('colossus-tales', []);

/** Last looks that have been told, on whatever journey. None comes twice before all have come once. */
export const toldLooks = persistent<readonly number[]>('colossus-last-looks', []);

export const learn = (id: HintId): void => seenHints.update((seen) => (seen.includes(id) ? seen : [...seen, id]));

/** One key for silence, wherever it is needed. */
export const toggleSound = (): void => volumes.update((now) => ({ ...now, on: !now.on }));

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

  const mix = () => (sounds.volumes = volumes.get());
  mix();
  volumes.subscribe(mix);

  view.zoom.set(zoom.get());
  view.zoom.subscribe(() => zoom.set(view.zoom.get()));
}
