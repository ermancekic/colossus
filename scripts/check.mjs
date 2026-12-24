#!/usr/bin/env node
/**
 * `npm run check`: everything that must be green on main. Independent steps
 * run side by side, output is shown per step once it is done.
 *
 *   --quick   leave out the browser tests
 */
import { spawn } from 'node:child_process';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
process.env.PATH += delimiter + join(homedir(), '.cargo', 'bin');
const quick = process.argv.includes('--quick');

function step(name, command) {
  const started = performance.now();
  return new Promise((resolve) => {
    const child = spawn(command, { cwd: root, shell: true });
    let output = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => (output += chunk));
    child.on('exit', (code) => {
      const seconds = ((performance.now() - started) / 1000).toFixed(1);
      console.log(`${code === 0 ? '✓' : '✗'} ${name} (${seconds} s)`);
      if (code !== 0) console.log(output);
      resolve(code === 0);
    });
  });
}

const results = await Promise.all([
  step('rust format', 'cargo fmt --all --check'),
  step('format', 'npx prettier --check . --log-level warn'),
]);
// One cargo at a time: they share a lock on the target folder anyway.
results.push(await step('rust lints', 'cargo clippy --workspace --all-targets -- -D warnings'));
results.push(await step('wasm package', 'cargo xtask wasm'));
results.push(
  ...(await Promise.all([
    step('rust tests', 'cargo test --workspace --exclude colossus-wasm'),
    step('types', 'npx tsc --noEmit'),
    step('frontend tests', 'npx vitest run'),
  ])),
);
if (!quick) {
  results.push(await step('build', 'npx vite build --logLevel warn'));
  results.push(await step('browser tests', 'npx playwright test'));
}
process.exit(results.every(Boolean) ? 0 : 1);
