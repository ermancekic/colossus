#!/usr/bin/env node
/**
 * `npm start`: the one command that gets the game running. Uses only Node's
 * own modules, because it also has to work before anything is installed.
 *
 *   --no-open   do not open the browser
 *   --rebuild   build again even if nothing changed
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const flags = new Set(process.argv.slice(2));
const url = 'http://127.0.0.1:5198';
// rustup adds this to the shell profile, which an already open terminal has not read yet.
process.env.PATH += delimiter + join(homedir(), '.cargo', 'bin');

function fail(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

function run(what, command, args) {
  console.log(`· ${what}`);
  const { status } = spawnSync(command, args, { cwd: root, stdio: 'inherit' });
  if (status !== 0) fail(`${what}: failed.`);
}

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

const age = (path) => (existsSync(join(root, path)) ? statSync(join(root, path)).mtimeMs : 0);

if (Number(process.versions.node.split('.')[0]) < 24) fail('Node.js 24 or newer is required.');
if (spawnSync('cargo', ['--version'], { stdio: 'ignore' }).status !== 0)
  fail('Rust is missing. Install it from https://rustup.rs and run npm start again.');

if (age('node_modules/.package-lock.json') < age('package-lock.json')) run('Installing packages', 'npm', ['ci']);
const rebuild = flags.has('--rebuild');
if (rebuild || age('web/src/generated/colossus_bg.wasm') < newest('crates', 'Cargo.toml', 'Cargo.lock'))
  run('Building the simulation', 'cargo', ['xtask', 'wasm']);
if (
  rebuild ||
  age('dist/index.html') <
    Math.max(newest('web', 'vite.config.ts', 'package-lock.json'), age('web/src/generated/colossus_bg.wasm'))
)
  run('Building the game', 'npx', ['vite', 'build', '--logLevel', 'warn']);

const server = spawn('npx', ['vite', 'preview', '--logLevel', 'warn'], { cwd: root, stdio: 'inherit' });
server.on('exit', (code) => process.exit(code ?? 0));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal));

for (let tries = 0; ; tries++) {
  if (
    await fetch(url).then(
      (r) => r.ok,
      () => false,
    )
  )
    break;
  if (tries > 100) fail(`The server at ${url} did not answer.`);
  await new Promise((resolve) => setTimeout(resolve, 100));
}
console.log(`\nColossus: ${url}   (Ctrl+C ends it)`);
if (!flags.has('--no-open')) {
  const opener = { darwin: 'open', win32: 'explorer' }[process.platform] ?? 'xdg-open';
  spawn(opener, [url], { stdio: 'ignore', detached: true })
    .on('error', () => {})
    .unref();
}
