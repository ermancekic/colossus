#!/usr/bin/env node
/**
 * `npm run desktop`: packs the finished game for Windows and Linux into `desktop/out`,
 * each into a folder that runs as it is and into the archive people download.
 * Works on Linux for both, on Windows only for Windows.
 */
import { spawn } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { age, fail, prepare, root, run } from '../scripts/setup.mjs';

const HERE = join(root, 'desktop');
const OUT = join(HERE, 'out');
const TARGETS = [
  { name: 'windows-x64', platform: 'win32', program: 'Colossus', archive: 'zip' },
  { name: 'linux-x64', platform: 'linux', program: 'colossus-window', archive: 'tar.xz' },
].filter(({ platform }) => process.platform !== 'win32' || platform === 'win32');

const read = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'));
const { version } = read('package.json');

prepare();
run('Looking whether the game is up to date', 'node', ['scripts/start.mjs', '--no-serve']);
if (age('desktop/node_modules/.package-lock.json') < age('desktop/package-lock.json'))
  run('Installing the packer', 'npm', ['ci', '--prefix', 'desktop', '--no-audit', '--no-fund']);
const { packager } = await import('@electron/packager');

rmSync(OUT, { recursive: true, force: true });
const app = join(OUT, 'app');
mkdirSync(app, { recursive: true });
cpSync(join(root, 'dist'), join(app, 'game'), { recursive: true });
for (const file of ['main.mjs', 'icon.png']) cpSync(join(HERE, file), join(app, file));
// The name of the folder with the saves comes from here, so it never changes.
writeFileSync(
  join(app, 'package.json'),
  JSON.stringify({ name: 'colossus', productName: 'Colossus', version, type: 'module', main: 'main.mjs' }),
);

function archive({ name, archive: kind }) {
  const folder = `colossus-${name}`;
  const [command, ...args] =
    kind !== 'zip'
      ? ['tar', '--create', '--use-compress-program', 'xz -T0', '--file', `${folder}.${kind}`, folder]
      : process.platform === 'win32'
        ? ['tar', '-a', '-c', '-f', `${folder}.${kind}`, folder]
        : ['zip', '-q', '-r', '-9', `${folder}.${kind}`, folder];
  return new Promise((resolve) =>
    spawn(command, args, { cwd: OUT, stdio: 'inherit' })
      .on('error', ({ message }) => fail(`${command}: ${message}`))
      .on('exit', (code) => (code === 0 ? resolve(`${folder}.${kind}`) : fail(`${command} failed.`))),
  );
}

async function pack(target) {
  const [made] = await packager({
    dir: app,
    out: join(OUT, 'raw'),
    name: 'Colossus',
    executableName: target.program,
    platform: target.platform,
    arch: 'x64',
    electronVersion: read('desktop/package.json').config.electron,
    asar: true,
    prune: false,
    quiet: true,
    icon: join(HERE, 'icon.ico'),
    appVersion: version,
    appCopyright: readFileSync(join(root, 'LICENSE'), 'utf8').match(/^Copyright .*$/m)?.[0],
    win32metadata: { CompanyName: 'Colossus', FileDescription: 'Colossus', OriginalFilename: 'Colossus.exe' },
  });
  const folder = join(OUT, `colossus-${target.name}`);
  renameSync(made, folder);
  chmodSync(folder, 0o755);
  // The license of the browser stays beside our own.
  renameSync(join(folder, 'LICENSE'), join(folder, 'LICENSE.electron.txt'));
  cpSync(join(root, 'LICENSE'), join(folder, 'LICENSE.txt'));
  cpSync(join(HERE, 'README.txt'), join(folder, 'README.txt'));
  // The menus of the browser in fifty languages. Nobody ever sees one.
  for (const file of readdirSync(join(folder, 'locales')))
    if (file !== 'en-US.pak') rmSync(join(folder, 'locales', file));
  if (target.platform === 'linux') {
    cpSync(join(HERE, 'colossus.sh'), join(folder, 'colossus'));
    chmodSync(join(folder, 'colossus'), 0o755);
  }
  const file = await archive(target);
  console.log(`· ${file}: ${Math.round(statSync(join(OUT, file)).size / 1e6)} MB`);
}

console.log(`· Packing version ${version}`);
await Promise.all(TARGETS.map(pack));
rmSync(join(OUT, 'raw'), { recursive: true, force: true });
rmSync(app, { recursive: true, force: true });
