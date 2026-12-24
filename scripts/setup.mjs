/**
 * What every script needs before it can start. Uses only Node's own modules,
 * because it also has to work before anything is installed.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('..', import.meta.url));

export function fail(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

export function run(what, command, args) {
  console.log(`· ${what}`);
  const { status } = spawnSync(command, args, { cwd: root, stdio: 'inherit' });
  if (status !== 0) fail(`${what}: failed.`);
}

/** Modification time of a file below the root, 0 if it does not exist. */
export const age = (path) => (existsSync(join(root, path)) ? statSync(join(root, path)).mtimeMs : 0);

/** Checks the tools and installs missing packages. */
export function prepare() {
  // rustup adds this to the shell profile, which an already open terminal has not read yet.
  process.env.PATH += delimiter + join(homedir(), '.cargo', 'bin');
  if (Number(process.versions.node.split('.')[0]) < 24) fail('Node.js 24 or newer is required.');
  if (spawnSync('cargo', ['--version'], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] }).status !== 0)
    fail('Rust is missing. Install it from https://rustup.rs and try again.');
  if (age('node_modules/.package-lock.json') < age('package-lock.json')) run('Installing packages', 'npm', ['ci']);
}
