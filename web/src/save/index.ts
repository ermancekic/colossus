import { createSaves } from './store';

export type { Result, SaveEntry, SaveError, Saves } from './types';
export { keepSaved } from './autosave';

export const saves = createSaves();
