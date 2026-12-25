/** Which drawn animation shows what a foe does, and how it runs. */
import { foes, type SpriteSpec } from '../../assets/manifest';
import type { FoeAct, FoeKind } from '../../generated/types';

/**
 * `step`: frames follow the way covered, so that feet do not slide. `loop`:
 * runs on with time. `once`: from the beginning of the act, then the last
 * frame stays. `still`: only the first frame.
 */
export type Play = 'step' | 'loop' | 'once' | 'still';

const PLAYS: Partial<Record<FoeAct, Play>> = {
  walk: 'step',
  run: 'step',
  roll: 'step',
  climb: 'step',
  flee: 'step',
  throw: 'once',
  lift: 'once',
  shoot: 'once',
  torch: 'once',
  hew: 'once',
  hurt: 'once',
  frozen: 'still',
};

type Standing = Exclude<FoeKind, 'hound' | 'wyrm'>;

/** Tags for acts that have no picture of the same name. */
const STAND_INS: Record<Standing, Partial<Record<FoeAct, string>>> = {
  reaver: { idle: 'run', walk: 'run', flee: 'run', rob: 'fight', hurt: 'fall', frozen: 'run' },
  archer: { idle: 'run', walk: 'run', flee: 'run', fight: 'run', cheer: 'run', hurt: 'fall', frozen: 'run' },
  butcher: { idle: 'walk', run: 'walk', flee: 'walk', fight: 'hew', cheer: 'walk', fall: 'hurt', frozen: 'walk' },
  cart: { idle: 'roll', run: 'roll', flee: 'roll', hurt: 'roll', frozen: 'roll' },
  crow: { idle: 'fly', flee: 'fly', eat: 'peck', frozen: 'fly' },
  troll: { walk: 'idle', flee: 'idle', frozen: 'idle' },
};

/**
 * First frame after the decisive moment of an act: the string is let go, the
 * axe lands. The frames before it are held until the simulation says so.
 */
export const RELEASES: Partial<Record<Standing, Partial<Record<FoeAct, number>>>> = {
  reaver: { throw: 2, torch: 1 },
  archer: { shoot: 2 },
  butcher: { hew: 2 },
  cart: { shoot: 2 },
  troll: { throw: 1 },
};

/** Units covered while one frame of its walk is shown. */
export const STRIDES: Record<Standing, number> = { reaver: 4.6, archer: 4.6, butcher: 7, cart: 5, crow: 8, troll: 12 };

export const specOf = (kind: FoeKind, look: number): SpriteSpec =>
  kind === 'reaver' ? foes[look % 2 ? 'reaver-1' : 'reaver-0'] : foes[kind as Exclude<FoeKind, 'hound' | 'reaver'>];

export function tagOf(kind: Standing, act: FoeAct): { tag: string; play: Play } {
  const tag = STAND_INS[kind][act] ?? act;
  const idle = act === 'idle' && kind !== 'troll' && kind !== 'crow';
  return { tag, play: idle ? 'still' : (PLAYS[act] ?? 'loop') };
}
