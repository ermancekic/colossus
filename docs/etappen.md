# Stages

What is built, what is still to come and where it plugs into the code. How work is done here is in [mitarbeit.md](mitarbeit.md). Whoever builds on this reads both first.

| Stage | Content, as set by the owner | State |
| --- | --- | --- |
| 1 Playable core | one colossus, two lands, about ten buildings, four resources, weight and balance, needs of the beast, residents with jobs, a first goal, defeat, saving and loading | **done** since 25 December 2026 |
| 2 Full world | desert, mushroom wood, ruins and shallow sea, plus weather, day and night, illnesses, events and improvements | **done** since 28 December 2026 |
| 3 Other colossi | colossi with AI towns: trade, boarding, fighting | **only an idea**, not being built for now |
| 4 Polish | introduction to the game, sound, balancing through bot games | **done** since 28 December 2026 |

**Only the content in this table and the rules in [mitarbeit.md](mitarbeit.md) are fixed.** Everything else on this page is observations and suggestions of the agents so far and may be solved differently.

**May I start?** After every stage work stops, so that the owner can play and give feedback. That is how they set it for stage 1 and for stage 2. The stop holds until they say to carry on. Whoever gets the request for a stage from them has this go-ahead and starts. On 28 December 2026 they decided: stage 3 stays as an idea, stage 4 gets built. It is done, and since then the stop holds again. Their feedback goes into the next section and is dealt with before everything else.

## Feedback from the owner

**30 December 2026**, after playing. All of it is done:

| What they said | What came of it |
| --- | --- |
| The interface is a “text information overload”, you do not know where to look | one thing speaks at a time, always in the same place below the belt, and everything else is a sign ([oberflaeche.md](oberflaeche.md), “One voice”) |
| Why should I build a Storehouse? Does every building have the same worth, are some always skipped? | they were: the bots’ best town was three Tents, a garden and a Guardhouse. Now none is ballast, and where a building stands matters ([simulation.md](simulation.md), “What is a building worth?” and “Good neighbors”) |
| Use the [catalogue of game mechanics](https://github.com/luisMDev/game-mechanics-skill) where it makes sense, but do not force any of it | three of its twenty: Synergy (good neighbors), Hard Counters (the cards say what is made for whom), So Close (the end of a lost journey shows how little was missing). Risk and reward, a closing space, telegraphed danger, instant retry, tension and release were there already |

**30 December 2026**, in the evening:

| What they said | What came of it |
| --- | --- |
| When the Frost catches up, the beast should slowly freeze from behind, scream, and you should see its pain | rime creeps over the living beast, and its death by the cold is a scene of its own ([gefahren.md](gefahren.md#when-the-frost-has-the-beast)) |
| The info on the title screen should be a real lexicon: every object, every kind of building, where to get what, with pictures, but short and to the point | the field guide with 84 pages in eight chapters, all of them linked to each other ([oberflaeche.md](oberflaeche.md#screens)) |
| A release that people can download and play at once on Windows and Linux, and the number of downloads in the README | the game in a window of its own, packed by a workflow and published by the owner ([architektur.md](architektur.md#the-download)) |
| Let a subagent audit everything the [Ponytail](https://github.com/DietrichGebert/ponytail) way, then fix what it finds | all 13 findings are fixed. Trying the download on GitHub’s machines showed a worse one: once the graphics card had started anew, land and beast were gone for good ([architektur.md](architektur.md#graphics)) |

**31 December 2026**, after playing again:

| What they said | What came of it |
| --- | --- |
| Zooming in and out should flow, not jump | the camera glides from one level to the next, also to the face of a beast that freezes to death ([architektur.md](architektur.md#graphics)) |
| Zoomed out, the pixel art at the lower edge is stretched and looks ugly. Do not stretch it, draw more | the land is cut open below the road: six lands, each with an earth of its own and seven or eight things hidden in it, 43 in all ([grafikstil.md](grafikstil.md#under-the-road)) |

## What is there already

**From stage 1**, more than the original core, because wishes were added along the way: the red way with the Blood Altar and three levels, eight kinds of attackers including the Wyrm, four blows of the beast, defense, fire, wounds, burials, the Book of Names, 16 encounters, “Burn the road”, moving on after the arrival.

**From stage 2:**

- four lands, each with a rule of its own, foes of its own and encounters of its own: ruins, desert, mushroom wood, shallow sea. A fork offers two of six and works out what each one demands of our town.
- day and night, four kinds of weather and the evening circle by the fire.
- the Gray Fever, four ways to help, and each costs something different.
- seven improvements. Every improved house is named after one of the dead.
- 18 new encounters (now 34) and six new foes (now 14).

**From stage 4:**

- a guided first journey: eight first steps with a golden arrow, plus hints at the right moment. Whoever places a guard sees hooks where attackers like to climb up.
- sound and music: 202 recordings, 23 of them music, three sliders and the N key for silence.
- balancing: a thousand games with eleven styles of play and two test players, a newcomer and an experienced strategist. What they found and what changed is below at [Stage 4](#stage-4-polish).

Details: [spielkonzept.md](spielkonzept.md), [gefahren.md](gefahren.md), [simulation.md](simulation.md), [oberflaeche.md](oberflaeche.md), [ton.md](ton.md).

Left open:

- No human has played a whole journey yet, only test agents and bots. For the test agents time stood still while they were thinking, so in reality fights are more hectic.
- No human has listened yet. A model that can hear judged the sound and the mix (“ready to play”), that does not replace taste.
- The frame rate on the owner's laptop has not been measured. On their PC (RTX 5070, without a visible window) all 16 scenes ran at 178 frames per second and more on 28 December 2026, although other programs kept two thirds of the processors busy. The tool gives no verdict of its own then. On the laptop: close other programs, `npm run measure -- --headed`, the screen has to be on.
- Played and checked in Chrome. In Firefox the title, all six lands, a battle and the Wyrm ran with sound and without errors, 15 seconds each. Nobody has played a whole journey there. Safari has never been checked.
- The keeper has no cloth over the mouth yet while the fever goes around. That would be six new sheets, one costume with three faces.
- From afar the deep in the sea still looks like a hill of water.

## Extending the world

This is the fastest way if another land, weather, illness, encounter or improvement is to be added. A rule of thumb so that it does not get out of hand: per land three to four encounters of its own and one to two foes of its own. A journey stays at eight stretches and just under half an hour. Rather less that holds up than more that feels the same.

### Lands

Each one should **play** differently, not only look different. What has proven itself: it turns a system you already know on its head, has exactly one number of its own, and its advice is always in the same place.

- Water as a fifth resource is expensive: `Goods` is an array of four numbers, a fifth one runs through rules, save, bots and interface. Thirst and depth work without it, too.
- Careful: on the first two stretches `route.rs` forces wood (`WOOD_AT_FIRST`, `WOOD_WITHIN`). A land without wood must not come up there, it gets `early: false`. But two besides the Meadowlands have to be `early`, otherwise a test complains.

Where a new one plugs in:

| Area | Places |
| --- | --- |
| Rules | `Biome` in `crates/sim/src/api.rs`, append at the end · a line in `LANDS` in `tuning/lands.rs`: length, climb, richness and the site per good, spacing, camps, grass, `early`, attackers. Forks, rest, calf and attacks read only that, the compiler demands every field · `OMENS` in `tuning/tales.rs`: existing encounters that fit there too, and its own. `ANYWHERE` applies to the new one by itself, so change it for a land without dry ground |
| Its own rule | `Gauge` in `api.rs` and `gauge` in the line of `LANDS` · a file in `lands/` and one in `tuning/`, its memory in `Lands` (`lands/mod.rs`) · what it shows is filled into `LandHud`, what it demands at the fork into `Catch` · a new field in the save needs a new version |
| Foes and sites | steps in [simulation.md](simulation.md) (Attacks, Sites) |
| Bots | `choose_route` in `crates/cli/src/player/beast.rs` and in `crates/sim/tests/pilot/mod.rs` know no names, they weigh time, climb, grass, yield and `Catch` · how they deal with the rule: a file next to `hush.rs`, `shade.rs`, `bloom.rs` and `tide.rs` · the name in `land_name` (`player/habits.rs`) · `LANDS` in `tests/support/trace.ts` |
| World picture | an entry in `LANDS` in `web/src/world/land/lands.ts` |
| Pictures | `land('<name>', …)` in `web/src/assets/manifest.ts`: eleven pictures and three wonders on the horizon · two groves · an icon. Step by step in [architektur.md](architektur.md), “Adding something” |
| Texts | `lands` and `gauges` in `web/src/i18n/lands.ts`, the compiler demands every sentence |
| Pixelator | a project of its own with 32 colors, layout in [grafikstil.md](grafikstil.md) |

`colossus visit` delivers a save in the middle of a land, `colossus worth lands` says whether it pays off and plays differently, see [simulation.md](simulation.md) (Balancing).

### Weather

Rules and frequency are in `tuning/sky.rs`, the look is made in code (`web/src/world/light`), not as a picture. A new weather gets a line in `Weather` (`api.rs`) and in every table there, its texts in `web/src/i18n/sky.ts`. It should demand a decision and announce itself beforehand in the sky and on the belt. Night, frost and blood moon have to stay distinguishable at a glance.

### Illnesses

Another one gets a line in `Ailment` (`api.rs`) and in `AILMENTS` (`tuning/illness.rs`). Contagion, care and the card at the door exist already.

### Encounters

Tone: a storyteller by the fire, grim, warm, terse. A new one needs:

- `Encounter` and per outcome an `Ending` in `api.rs`
- in `tuning/tales.rs` a line in `OMENS` with its lands, a table of its answers and a branch in `choices()`; whatever is not a number, in `tales/mod.rs` or `tales/legacy.rs`
- texts in `web/src/i18n/tales.ts`
- the name in `ENCOUNTERS` in the manifest and the painted scene `tales/<name>` (192×108)
- something by the road under `wayside/`, and in `web/src/world/war/tales.ts` an entry in `SCENERY` and one per outcome in `REMAINS`
- a line in [gefahren.md](gefahren.md)

### Improvements

They solve a known problem: from about minute 10 the back is full, and wood becomes ballast. Another one needs a line in `IMPROVED` (`tuning/upgrades.rs`), its effect where that of the base building is, an entry in `improved` (`web/src/i18n/en.ts`) and a picture on the same canvas with the same marks (`improvedArt` in the manifest).

### Wishes of the testers that are still open

- new kinds of wishes of the beast, such as stopping at a pond or looking at another colossus
- when moving on, a choice of three gifts of the valley and a more unfamiliar road

## Stage 3: Other colossi (only an idea)

**Do not build as long as the owner does not say so.** They want to keep the idea, but for now no second town in the game.

Colossi with AI towns that you trade with, board or fight.

There already: giants that pass by on the horizon now and then (`Giants` in `web/src/world/land/wonders.ts`, pure ornament). Separate from that, the answer to the great horn (`giants_answer` in `web/src/world/war/index.ts`): the ground shakes, our beast roars, the giants themselves do nothing. On top of that a dead colossus with an empty town as an encounter, and on our own side climbers, hooks, chains, ballistas and fire.

Suggested structure:

- The other town uses the same rules as our own, so that lean and anger are just as dangerous there. Today `Sim` holds exactly one beast and one town. Separating that is the biggest rebuild of this stage and comes first.
- A meeting takes two to four minutes: the other one comes out of the haze, you walk side by side, then the ways part again.
- Three kinds: **trade** over ropes and baskets, **boarding** with your own people over hooks, **fighting** with missiles and horns. Every town has a character, and it remembers.
- Other kinds of beasts: on the stones of the gate to the Sunvale a procession of colossi is painted, among them a long-neck and a mammoth. That can be the model.
- Keep an eye on performance: a second full back doubles the people and buildings in the picture.

## Stage 4: Polish

### Introduction to the game

Done. Eight first steps (`web/src/ui/play/steps.ts`) accompany the first journey, only ever one at a time and with an arrow on what is to be pressed: gather, rest, walk on, a tent, scratch the beast, take travelers aboard, a guard. Whoever does something by themselves has learned it, and whoever knows the way sends them off with one click. Added to that are hints when the time has come (`Hints.tsx`), the field guide (`Guide.tsx`) and reasons on every display. The rules for this are in [oberflaeche.md](oberflaeche.md).

From the tests: newcomers learn best from the preview while building and from the numbers on the blows, and they miss what is only in the guide. Two tests play pupils who do only what the cards say, one at once and one taking plenty of time.

### Sound and music

Done: 202 recordings from Codex, 23 of them music. What sounds when, how loud it is and how to change something is in [ton.md](ton.md). Separate sliders for music, world and interface, the N key makes everything silent, and whoever wants no sound does not load any.

### Balancing

Done, and it is part of every further change: eleven styles of play, a thousand games, targets in [simulation.md](simulation.md) (Balancing), result in [bot-bericht.md](bot-bericht.md).

What has changed because of it:

- **The finale takes place.** The last attack and the Wyrm were sometimes announced, and we were in the valley before they came. Now they start early enough.
- **No more one best way with fire.** Every road fire of a journey costs more wood than the one before, and a house burns only as far and as long as its wood lasts.
- **Stone weighs less,** and nine empty answers in five encounters are real decisions now.
- **Storms** bring fewer gusts, which count for more in return.
- **The advice is right:** a damaged house says why nobody repairs it, the card at the fork also names what speaks for the sea, and arrows no longer count as kicks of a hoof.

Small observations of the two that stayed open: at some borders up to eight messages stand on the left at once. “The Frost is close” often stays up for minutes in the last third. Two Moons and The Water Seller are easy to decide as long as the Frost is far. The strategist rarely needed stone.

## When a stage is done

For stage 1 the owner laid down:

- A single command starts the game and is in the README.
- A game carries at least 20 minutes, and good and bad decisions alike have noticeable consequences.
- An automatic test shows that the simulation runs the same natively and in WebAssembly.
- Bots have played 1,000 games without a crash, and a short report shows how and when they end.
- A fully built town runs on their laptop at 1920×1080 at 60 frames per second, measured.
- All visible graphics come from Pixelator, no placeholders are left.
- Everything is pushed.
- At the end they learn how to start the game, what to watch for while playing and what is unfinished or untested.

For stage 2 they asked for the same list, and it presumably applies to every further one, together with its content from the table at the very top. Since stage 2 these belong to it, too:

- Saves of earlier versions load.
- `npm run measure` has scenes for what is new.
- Independent testers have played whole journeys, and their serious findings are fixed.

This is where the game stood at the end of stage 4, on 28 December 2026:

| Item | Result |
| --- | --- |
| One command | `npm start` in a fresh clone: one to three minutes to the title screen, after that seconds |
| Length | journeys that arrive take the bots 25 minutes on average, the testers 27 to 33 |
| native equals WebAssembly | `trace.test.ts` and `trace.spec.ts`, both in `npm run check` |
| 1,000 games | without a crash, [bot-bericht.md](bot-bericht.md) |
| Frame rate | on their PC all 16 scenes at 178 and more, **still open on the laptop**: only they can measure that |
| Graphics | nothing missing, no placeholder (`assets.test.ts`, strict in `npm run check`) |
| Old saves | every version since the first one loads (`saves.test.ts`) |
| Sound | every sound the game asks for is there (`sound.test.ts`), and a model that can hear judged the mix. **Still open:** no human has listened |
| Testers | stage 2: three independent test agents have played whole journeys into the valley, a fourth watched only picture and interface. Marks 7.5 to 8 out of 10. Stage 4: somebody who did not know the game (6, then 9 out of 10) and a strategist (8 and 9) played two journeys each. No serious finding open |
| Code | two independent reviews in stage 4, all 26 findings fixed |
