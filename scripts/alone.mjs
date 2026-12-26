#!/usr/bin/env node
/**
 * `node scripts/alone.mjs <command>`: waits until no other working copy builds
 * or tests, then runs the command. For everything that needs the whole machine:
 * cargo, `npm run wasm`, `npm run check`, games of the bots. Never for
 * `npm start`, which goes on until somebody ends it.
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';

/** Only one program can listen here, and the system takes it back when that one ends, however it ends. */
const GATE = 47_411;

const take = () =>
  new Promise((resolve) => {
    const gate = createServer();
    gate.once('error', () => resolve(false));
    gate.listen(GATE, '127.0.0.1', () => resolve(true));
  });

const command = process.argv.slice(2).join(' ');
if (!command) {
  console.error('usage: node scripts/alone.mjs <command>');
  process.exit(2);
}
// Whoever is called from inside is alone already.
if (!process.env.COLOSSUS_ALONE) {
  const started = performance.now();
  while (!(await take())) await sleep(500);
  const waited = Math.round((performance.now() - started) / 1000);
  // Not among the output of the command, which may go into a file.
  if (waited > 0) console.error(`· waited ${waited} s for the others`);
}
spawn(command, { shell: true, stdio: 'inherit', env: { ...process.env, COLOSSUS_ALONE: '1' } }).on('exit', (code) =>
  process.exit(code ?? 1),
);
