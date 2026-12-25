#!/usr/bin/env node
/** `npm run wasm`: builds the simulation for the browser, with the types and tables made from it. */
import { prepare, run } from './setup.mjs';

prepare();
run('Building the simulation', 'cargo', ['xtask', 'wasm']);
