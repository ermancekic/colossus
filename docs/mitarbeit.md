# Contributing

Rules for everybody who builds on this. The plan is in [etappen.md](etappen.md). What the owner says in a new request comes first.

## What the owner wants

- A building game on the back of a giant walking beast that is fun and feels alive.
- These wishes came after the first request and take precedence:
  - The game is **entirely in English**, every name too.
  - The world feels **big and epic**: a wide view, many layers with parallax.
  - It may get **dark and bloody**. People can die, attackers are brutal.
  - **A great deal of content**, with pictures of its own.
  - Along the way they want to **see pictures** of what is being made.
- Together this means: a lot of content, but nothing lifeless and no feature just for the count.
- Address them in German and informally, with “du”. Ask only when a decision is really theirs and is hard to change later. Otherwise decide and carry on.
- Note decisions briefly in [spielkonzept.md](spielkonzept.md).

**Showing pictures:** On their laptop there is the page `/home/erman/repositories/colossus/progress/index.html` for this, not in the repo. On the PC, `node progress/werkzeug/seite.mjs` shows the state, the pictures and a playable interim version at <http://127.0.0.1:5460/>; what you see there comes from `progress/seite/stand.json`. `python3 /home/erman/repositories/colossus/progress/add.py --now "<status>" --title "<title>" --text "<text>" "<picture>:<scale>:<caption>"` adds an entry. If they are following from another device, also send the most important pictures directly.

## Agents and models

- Agents exclusively with **Opus 5.6 (`claude-opus-5-6`) and effort `xhigh`**. State both explicitly for every agent, in workflows as well as for single ones, also for built-in types and for agents that an agent starts. If both cannot be set, do not use that type.
- If the model is not available or a limit is reached: do not switch to another one, say so. After the limit resets, carry on by yourself.
- Several agents in parallel through workflows. **Before that** one of them settles what everybody needs: commands and state in `crates/sim/src/api.rs`, names and sizes of the pictures in the manifest, a short paragraph in the game concept. That goes onto a shared branch, for example `ruinen`, from which everybody branches off, and reaches `main` only together with pictures and code: `npm run check` fails on every name without a picture. Then everybody gets their own area, so that nobody changes the same files.
- Every agent is told that this file is mandatory reading, except the newcomer among the testers. What they need to start and operate the game is in their task.
- **If you are a subagent:** Stay in your area, start no further agents unless your task says so, and send questions and pictures to whoever leads. Only they talk to the owner, fill the picture page, merge and push.
- **If you lead:** Keep `progress/leitung.md` in the project folder (not in the repo) with the plan, the state and for every workflow `scriptPath` and `runId`. After a limit or a summary of the conversation, read there first. So that work carries on by itself after a limit, set up a check with `CronCreate` at the start, every 20 to 30 minutes, that resumes aborted workflows, and delete it at the end. It only runs as long as the session is open.
- After a break, resume the same agents, do not start new ones: `Workflow({scriptPath, resumeFromRunId})`. Finished ones come from the cache, interrupted ones carry on. Some start over from the beginning all the same. Then a log from their saved conversation helps, it is under `~/.claude/projects/-home-erman-repositories-colossus/<session>/subagents/workflows/<runId>/`.

## Pictures

- All sprites, tiles, animations and icons **only through the Pixelator MCP**. No image generators, no scripts that produce pixels. Before drawing, call `get_workflow` and follow the Artist Guide, then read [grafikstil.md](grafikstil.md).
- If the Pixelator tools are missing in your session, tell the owner right at the start and until then work on the code with placeholders.
- Until a picture is finished, single-color placeholders are fine: `fill` in the manifest. `npm test` only reports missing pictures, `npm run check` fails on missing and on unused ones. That is why picture and code land on `main` **together**, there are no placeholders there.
- Light, weather, particles and swaying are made in the code.
- `export_asset` with `outputDir` straight to `web/public/assets`, size 1×, animations as `sheet`. Enter name, size, anchor point and phases in `web/src/assets/manifest.ts` first.
- The game needs Pixelator neither to build nor to play. In `/home/erman/repositories/Pixelator` only read.
- An independent agent looks at new pictures side by side and in the running game and has weak ones reworked.

## Sound

Sounds and music **only through the Codex CLI**: `codex exec -m gpt-6.2-sol -c model_reasoning_effort=xhigh`. That is the only exception to the model rule above and applies only to sound. Since December 2026 Codex has had the plugin “Sound” (`audiogen`) for this, with a sound model of its own. Orders are placed with `scripts/sound/order.ts`, which calls this command. How a sound is made and gets into the game: [ton.md](ton.md).

## Interface

For everything in the front end, that is menus, displays, dialogs and the start screen, load the skill `design-taste-frontend`, before the design and once more for the review at the end. Every agent that works on the interface loads it themselves. It does not apply to the game world.

The interface follows the art style and must visibly fit it, icons and ornaments come from Pixelator. It covers as little of the colossus as possible, balance, mood and stores can be read at a glance. How it is laid out: [oberflaeche.md](oberflaeche.md).

## Code

- All game rules are in `crates/sim`, none of them in the front end. What the interface needs to know, the simulation tells it.
- Only integers and fixed orderings in the state, so that native and browser come out the same ([architektur.md](architektur.md)).
- **A new field in the save needs a new `SAVE_VERSION`**, a step in `save::upgrade` and a real save of the **new** version in `tests/fixtures/old`, for example `cargo run --release -p colossus-cli -- fixture full-town > tests/fixtures/old/version-11.colossus.json`. Never rewrite old saves there. If several work on the state, whoever merges hands out the number.
- A new command also has to go into `tests/support/trace.ts` and into the bots, otherwise the type check or the tests complain.
- Enter new types for the front end in `crates/xtask/src/main.rs`: in `declare!`, and enums that stand as a number in the frame buffer also in `orders!`.
- Whoever changes a rule or a number in `tuning.rs` plays the thousand games again.
- Code, comments, documents, the README and the texts of the game are in English.
- For PixiJS 8 and wasm-bindgen, look into the current documentation, do not rely on memory.

## Git

- Small, sensible steps. **On `main` the project always builds, and the tests pass**: run `npm run check` first.
- If several work at the same time, everybody gets their own worktree **outside** the project folder, next to it under `colossus-wt`: `git worktree add ../colossus-wt/<name> -b <name> <base branch>`. It needs a good 2 GB and builds everything anew the first time. Before merging, fetch `main` and check, and only one ever merges at a time. Remove finished worktrees again.
- The project folder itself stays clean on `main` and port 5198 stays free, so that the owner can play with `npm start` at any time.
- Push to `ermancekic/colossus` after every finished step.
- The repo has been **public** since 25 December 2026, set that way by the owner. Nothing private in files, pictures or commit messages. Commits end only with the line `Co-Authored-By`, **never with a link to the session**.
- **Every state on `main` goes online by itself:** <https://ermancekic.github.io/colossus/>. Before that GitHub checks everything except the browser tests (`.github/workflows/pages.yml`). If something fails, the old state stays online. So only what can be played belongs on `main`.
- **Downloads** for Windows and Linux are packed by a workflow and end up in a draft. Only the owner publishes them ([architektur.md](architektur.md#the-download)).
- Exported pictures belong in the repo. Build results, dependencies and credentials do not.

## The computers

| | Project folder | |
| --- | --- | --- |
| Laptop, Linux | `/home/erman/repositories/colossus` | 8 threads, 13 GB RAM, integrated Radeon 610M. The goal of 60 frames per second applies to it |
| PC, Windows 11 | `C:\Repositories\colossus` | 12 threads, 15 GB RAM, often only 5 of them free, GeForce RTX 5070. Frame rates from here say nothing about the laptop |

- Only ever one `cargo` build at a time, across all worktrees, and one browser per agent. Nothing enforces this by itself, so put it in front: `node scripts/alone.mjs npm run check`, likewise before `cargo …`, `npm run wasm` and the bot games. It waits until nobody else is building. Never before `npm start`, or everybody waits as long as the game is running.
- If the shell does not find `cargo`: `. ~/.cargo/env`. The `npm` commands find it by themselves.
- Headless Chrome uses the real graphics card only with the switches from `tests/support/chrome.ts`.
- Measure frame rates only when nothing else is running. The script warns.
- Shut down your own servers and browsers at the end.
- **On the PC only:** The Visual Studio linker is missing there, so Rust builds with the GNU toolchain. It is set per folder, also for every new worktree: `rustup override set 1.101-x86_64-pc-windows-gnu`. The `npm` commands set the matching linker themselves, for `cargo` by hand it is in `colossus-wt/.cargo/config.toml`, not in the repo.
- The Pixelator projects of the first stage are only on the laptop, those of the second only on the PC. The earth under the road was drawn in the cloud. What is missing, `import_png` fetches from `web/public/assets`.

## Testing

Passing tests do not show whether it looks good and is fun. So **play** regularly, with real input, and look at the pictures:

```sh
PORT=5401 npm start -- --no-open &      # runs until you stop it
export PORT=5401
npm run play -- anna start
npm run play -- anna 'click 640 267' 'run 2' look
npm run play -- anna stop
```

- `npm run play -- help` lists all the steps. Between two calls time stands still in the game. The pictures are in `tmp/play/<name>/`.
- **Every worktree needs ports of its own.** Without `PORT` all games use 5198, and whoever starts second plays the state of the first. The browser tests start a server of their own: `PORT=5402 npm run check`, so not the port on which the game is running right now.
- Every session starts with an empty browser, saves do not survive `stop`. Before every click, see with `look` where the button is: as soon as there is a save, “Continue” comes before it.
- To jump to a particular spot: create a save with `colossus stop` ([simulation.md](simulation.md), Balancing), then `'file <absolute path>'`, in the game “Saved journeys”, “Open a file”, “Load”.

What has helped the most are **rounds of testing with independent agents** who may not change anything, play whole journeys and report findings by severity, with seed, time and picture:

| Role | finds |
| --- | --- |
| Newcomer, reads neither documents nor code | what the game does not explain |
| Strategist, reads everything | empty decisions, one best way, useless buildings |
| Fighter on the red way | whether fighting and drama hold up |
| Destroyer | bugs with sizes, saves, keys, two things at once |
| Reviewer of the interface, with the skill | readability, overlap, breaks in style |

After that one agent each fixes one area, and a reviewer reproduces every serious finding. A finding counts as fixed only once somebody no longer sees it in the running game.

Every round finds something new, so there is an end to it: a small round after every big piece, a big one at the close of the stage. Fix serious findings and have only those checked again. Smaller ones may go into the final report as open.
