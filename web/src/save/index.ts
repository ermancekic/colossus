import { createSaves } from './store';

export type { Result, SaveEntry, SaveError, Saves } from './types';
export { keepSaved } from './autosave';
export { JOURNEYS_KEPT } from './store';

export const saves = createSaves();
