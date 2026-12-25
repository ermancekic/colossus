#!/usr/bin/env node
/**
 * `npm run check`: everything that must be green on main. Independent steps
 * run side by side, output is shown per step once it is done.
 *
 *   --quick   leave out the browser tests
 */
import { spawn } from 'node:child_process';
import { prepare, root } from './setup.mjs';

const quick = process.argv.includes('--quick');

function step(name, command, variables = {}) {
  const started = performance.now();
  return new Promise((resolve) => {
    const child = spawn(command, { cwd: root, shell: true, env: { ...process.env, ...variables } });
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

prepare();
const results = [
  step('format', 'npx prettier --check . --log-level warn'),
  step('rust format', 'cargo fmt --all --check'),
  step('rust lints', 'cargo clippy --workspace --all-targets -- -D warnings'),
];
// One cargo at a time: they share a lock on the target folder anyway.
await results.at(-1);
results.push(step('wasm package', 'cargo xtask wasm'));
await results.at(-1);
results.push(
  step('rust tests', 'cargo test --workspace --exclude colossus-wasm'),
  step('types', 'npx tsc --noEmit'),
  // Every picture has to be there, and to be used.
  step('frontend tests', 'npx vitest run', { STRICT_ASSETS: '1' }),
);
if (!quick) {
  results.push(step('build', 'npx vite build --logLevel warn'));
  // Alone, because games run slowly in a browser that has to share the machine.
  await Promise.all(results);
  results.push(step('browser tests', 'npx playwright test'));
}
process.exit((await Promise.all(results)).every(Boolean) ? 0 : 1);
