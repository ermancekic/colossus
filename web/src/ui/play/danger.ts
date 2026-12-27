import type { Hud } from '../../generated/types';

/** Foes, hounds, or a beast that shakes or wants a life: announced or here. */
export const inDanger = ({ beast, hounds, war }: Hud): boolean =>
  war.coming !== null ||
  war.here.length > 0 ||
  war.wyrm !== null ||
  hounds.count > 0 ||
  beast.demand !== null ||
  beast.motion === 'bristling' ||
  beast.motion === 'shaking';

/** The beast stands, or is about to. */
export const isStill = ({ pace, motion }: Hud['beast']): boolean => pace === 'rest' || motion !== 'walking';

/** An encounter that waits for an answer, or for what comes of it. */
export const isTelling = ({ encounter }: Hud): boolean => encounter?.state === 'open' || encounter?.state === 'busy';
