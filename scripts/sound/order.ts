/**
 * Has the sounds of orders.ts made: Codex calls the tool of its Sound plugin,
 * and every finished recording is saved here as soon as it is there.
 *
 *   node scripts/sound/order.ts beast town/horn   only names that begin like this
 *   node scripts/sound/order.ts --at-once 4 music
 *
 * What lies in the folder already is not made again: delete it, or give it
 * another `again` in orders.ts. SOUND_RAW names the folder, otherwise it is
 * tmp/sound/raw. Needs Codex with a paid plan, Python and nothing else.
 */
import { spawn, spawnSync } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { ORDERS, type Order } from './orders.ts';

export const RAW = resolve(process.env.SOUND_RAW ?? join(import.meta.dirname, '../../tmp/sound/raw'));
const PYTHON = process.platform === 'win32' ? 'python' : 'python3';
const PLUGIN = join(homedir(), '.codex/plugins/cache/openai-curated-remote/audiogen');

/** What the tool gives back for a file. */
interface Link {
  readonly type: string;
  readonly mimeType: string;
  readonly size: number;
}
interface ToolCall {
  readonly type: string;
  readonly tool?: string;
  readonly arguments?: { readonly seed?: number; readonly task_id?: string };
  readonly result?: { readonly content?: readonly Link[] } | null;
  readonly error?: unknown;
}

const prompt = (
  atOnce: number,
) => `You make the sounds for a video game. The orders are written down already in orders.json in this folder: a list of { name, args }.

Read the skill generate-audio of the Sound plugin once. Then call the Sound tool generate_audio exactly once for every entry, in the order of the list, with exactly the arguments in args: do not change, shorten or add anything, the seed included. In code mode read orders.json with a command and loop over it, so that you need not write the arguments out again. Keep at most ${atOnce} calls running at the same time.

Rules:
- Do not save, download, listen to, convert or check anything: a program beside you picks every finished clip up from your tool results.
- If a call comes back as pending or unknown, look it up with get_audio_result as the skill says until it is finished. If it is unconfirmed, follow the skill once.
- If a clip is blocked or fails, go on with the next one and never reword it.
- If Sound says that a usage limit is reached, stop at once.
- Never print signed links.

At the end answer only with one JSON object: { "done": number, "failed": { name: "what Sound said" }, "limit": null or "the exact message about a usage limit" }.
`;

/** The plugin brings its own program for this. Signed links go nowhere but into it. */
function save(order: Order, links: readonly Link[], task: string | undefined): boolean {
  const newest = readdirSync(PLUGIN)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .at(-1)!;
  const helper = join(PLUGIN, newest, 'skills/generate-audio/scripts/save_track.py');
  const base = join(RAW, order.name);
  mkdirSync(dirname(base), { recursive: true });
  for (const link of links) {
    const file = base + (link.mimeType === 'audio/wav' ? '.wav' : '.dat');
    if (existsSync(file) && statSync(file).size === link.size) continue;
    const { status, stdout, stderr } = spawnSync(PYTHON, ['-I', helper], {
      cwd: dirname(base),
      input: `${JSON.stringify(link)}\n`,
      encoding: 'utf8',
    });
    if (status !== 0) {
      console.log(`✗ ${order.name}: ${stderr.trim().slice(0, 200)}`);
      return false;
    }
    renameSync(stdout.trim(), file);
  }
  writeFileSync(`${base}.json`, JSON.stringify({ ...order, task }, null, 2));
  return existsSync(`${base}.wav`);
}

function wanted(names: readonly string[]): readonly Order[] {
  const asked = ORDERS.filter(({ name }) => !names.length || names.some((start) => name.startsWith(start)));
  return asked.filter(({ name }) => !existsSync(join(RAW, `${name}.wav`)));
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const at = args.indexOf('--at-once');
  const atOnce = at < 0 ? 3 : Number(args.splice(at, 2)[1]);
  const orders = wanted(args);
  console.log(`${orders.length} to be made`);
  if (!orders.length) return;

  // A folder of its own: Codex may write nowhere else, and it needs no network.
  const work = mkdtempSync(join(process.env.SOUND_WORK ?? tmpdir(), 'sound-'));
  writeFileSync(join(work, 'orders.json'), JSON.stringify(orders.map(({ name, args }) => ({ name, args }))));
  const command = `codex exec -m gpt-6.2-sol -c model_reasoning_effort=xhigh -s workspace-write --skip-git-repo-check --json -o report.md -`;
  const codex = spawn(command, { cwd: work, shell: true, stdio: ['pipe', 'pipe', 'pipe'] });
  codex.stdin.end(prompt(atOnce));
  codex.stderr.on('data', (chunk) => appendFileSync(join(work, 'errors.txt'), chunk));

  const bySeed = new Map(orders.map((order) => [order.args.seed, order]));
  const byTask = new Map<string, Order>();
  const saved = new Set<string>();
  const started = Date.now();
  createInterface({ input: codex.stdout }).on('line', (line) => {
    appendFileSync(join(work, 'events.jsonl'), `${line}\n`);
    const { type, item } = JSON.parse(line) as { type: string; item?: ToolCall };
    if (type === 'error' || type === 'turn.failed') console.log(line.slice(0, 500));
    if (type !== 'item.completed' || item?.type !== 'mcp_tool_call' || !item.tool?.startsWith('sound.')) return;
    const text = JSON.stringify(item.result ?? item.error ?? '');
    const task = /audiogen_[0-9a-f]{32}/.exec(text)?.[0] ?? item.arguments?.task_id;
    const order = bySeed.get(item.arguments?.seed ?? -1) ?? byTask.get(item.arguments?.task_id ?? '');
    if (!order) return;
    if (task) byTask.set(task, order);
    const links = (item.result?.content ?? []).filter((block) => block.type === 'resource_link');
    if (!links.length) return console.log(`… ${order.name}: ${text.replace(/https:[^"\\ ]+/g, '').slice(0, 300)}`);
    if (!save(order, links, task) || saved.has(order.name)) return;
    saved.add(order.name);
    console.log(`✓ ${order.name} (${Math.round((Date.now() - started) / 1000)} s)`);
  });
  const code = await new Promise((done) => codex.on('close', done));
  const report = join(work, 'report.md');
  console.log(`Codex ended with ${code}: ${saved.size} of ${orders.length} are here.`);
  if (existsSync(report)) console.log(readFileSync(report, 'utf8').slice(0, 4000));
}

if (import.meta.main) await main();
