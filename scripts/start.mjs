#!/usr/bin/env node
/**
 * `npm start`: the one command that gets the game running.
 *
 *   --no-open   do not open the browser
 *   --no-serve  only build what has changed
 *   --rebuild   build again even if nothing changed
 *
 * PORT=5401 npm start: next to the game of another working copy.
 */
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { age, fail, prepare, root, run } from './setup.mjs';

const flags = new Set(process.argv.slice(2));
const port = Number(process.env.PORT ?? 5198);
const url = `http://127.0.0.1:${port}`;

/** Newest modification time below the given files and folders. */
function newest(...paths) {
  let time = 0;
  for (const path of paths.map((p) => join(root, p))) {
    if (!existsSync(path)) continue;
    const stat = statSync(path);
    time = Math.max(time, stat.mtimeMs);
    if (!stat.isDirectory()) continue;
    for (const entry of readdirSync(path, { recursive: true, withFileTypes: true })) {
      if (entry.parentPath.includes('generated')) continue;
      time = Math.max(time, statSync(join(entry.parentPath, entry.name)).mtimeMs);
    }
  }
  return time;
}

prepare();
const rebuild = flags.has('--rebuild');
if (rebuild || age('web/src/generated/colossus_bg.wasm') < newest('crates', 'Cargo.toml', 'Cargo.lock'))
  run('Building the simulation', 'cargo', ['xtask', 'wasm']);
if (
  rebuild ||
  age('dist/index.html') <
    Math.max(newest('web', 'vite.config.ts', 'package-lock.json'), age('web/src/generated/colossus_bg.wasm'))
)
  run('Building the game', 'npx', ['vite', 'build', '--logLevel', 'warn']);

if (flags.has('--no-serve')) process.exit();

// Only now, because it may have been installed a moment ago.
const { preview } = await import('vite');
try {
  await preview({
    root: join(root, 'web'),
    configFile: join(root, 'vite.config.ts'),
    logLevel: 'warn',
    preview: { port },
  });
  console.log(`\nColossus: ${url}   (Ctrl+C ends it)`);
} catch (error) {
  const running = await fetch(url).then(
    (response) => response.ok,
    () => false,
  );
  if (!running) fail(`Serving the game at ${url}: ${error.message}`);
  console.log(`\nColossus is already running: ${url}`);
  console.log('Is that the game of another working copy? Then choose a port: PORT=5401 npm start');
}
if (!flags.has('--no-open')) {
  const opener = { darwin: 'open', win32: 'explorer' }[process.platform] ?? 'xdg-open';
  spawn(opener, [url], { stdio: 'ignore', detached: true })
    .on('error', () => {})
    .unref();
}
