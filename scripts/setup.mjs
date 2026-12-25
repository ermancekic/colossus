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
  // Through a shell, because on Windows npm and npx are scripts and no programs.
  const { status } = spawnSync([command, ...args].join(' '), { cwd: root, stdio: 'inherit', shell: true });
  if (status !== 0) fail(`${what}: failed.`);
}

/** Modification time of a file below the root, 0 if it does not exist. */
export const age = (path) => (existsSync(join(root, path)) ? statSync(join(root, path)).mtimeMs : 0);

/**
 * Windows with the GNU toolchain: Rust brings a linker that fits, but prefers
 * any other MinGW it finds in the PATH, and what that one links may crash.
 */
function useOwnLinker() {
  const { stdout } = spawnSync('rustc', ['--print', 'sysroot'], { cwd: root, encoding: 'utf8' });
  const tools = join(stdout?.trim() ?? '', 'lib/rustlib/x86_64-pc-windows-gnu/bin/self-contained');
  const linker = join(tools, 'x86_64-w64-mingw32-gcc.exe');
  if (existsSync(linker)) process.env.CARGO_TARGET_X86_64_PC_WINDOWS_GNU_LINKER ??= linker;
}

/** Checks the tools and installs missing packages. */
export function prepare() {
  // rustup adds this to the shell profile, which an already open terminal has not read yet.
  process.env.PATH += delimiter + join(homedir(), '.cargo', 'bin');
  if (Number(process.versions.node.split('.')[0]) < 24) fail('Node.js 24 or newer is required.');
  if (spawnSync('cargo', ['--version'], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] }).status !== 0)
    fail('Rust is missing. Install it from https://rustup.rs and try again.');
  if (process.platform === 'win32') useOwnLinker();
  if (age('node_modules/.package-lock.json') < age('package-lock.json')) run('Installing packages', 'npm', ['ci']);
}
