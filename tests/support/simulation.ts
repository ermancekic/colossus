import { readFileSync } from 'node:fs';
import { initSimulation } from '../../web/src/game/session';

/** Loads the wasm package in Node, where nothing serves it by URL. */
export const loadSimulation = () =>
  initSimulation(readFileSync(new URL('../../web/src/generated/colossus_bg.wasm', import.meta.url)));
