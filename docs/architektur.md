# Architecture

```
crates/sim     all game rules, no browser, files, graphics or floating point
crates/wasm    thin wrapper for the browser (wasm-bindgen)
crates/cli     bots, logs, reports and saves for tests, without graphics
crates/xtask   builds the wasm package and the TypeScript types
web/src/sim    what world and interface may expect of the running game
web/src/game   loads wasm, ticks, events; selection, building, zoom, camera
web/src/world  game world with PixiJS 8
web/src/sound  sound engine with Web Audio, see ton.md
web/src/ui     menus and displays with React 19
web/src/save   saves in IndexedDB, export and import
web/src/i18n   all texts of the game
web/src/assets list of all pictures with size, anchor point and animations
web/public/assets  pictures exported from Pixelator
web/public/sound   sounds and music
```

There are no game rules in the front end. What is allowed, what it costs and what it does, it asks the simulation.

## API

All types are in `crates/sim/src/api.rs`, the frame format in `crates/sim/src/frame.rs`. `cargo xtask wasm` generates `web/src/generated/` from them: the wasm package, `types.ts` and `layout.ts`. Which types those are is written in `crates/xtask/src/main.rs`: each one in `declare!`, enums from the frame buffer also in `orders!`. The folder is a build result and not in the repo.

| Direction | Call | Form | When |
| --- | --- | --- | --- |
| in | `command(json)` → `Answer` | JSON | with every action |
| in | `step(ticks)` | number | per time step |
| out | `frame_ptr()`, `frame_len()` | `i32` buffer in wasm memory | after every tick |
| out | `take_events()` | JSON list, empty = `""` | after every tick |
| out | `hud()` | JSON | five times per second and after commands |
| out | `building(id)`, `resident(id)`, `site(id)`, `placement(kind, moving)`, `improvement(id)` | JSON | only when needed |
| out | `book()` | JSON, the Book of Names | only when needed |
| out | `catalog()` | JSON: what never changes, also for the field guide (`guide.rs`) | once |
| both | `save()`, `Game.load(json)` | JSON text | when saving and loading |
| out | `hash()` | text | in tests |

Commands take effect at once, between two ticks. The seed plus a list of (tick, command) determines a game completely.

## Time

The simulation runs at a fixed 100 ms per tick. The frame loop collects real time × speed (0, 1, 2, 3) and runs the ticks that are due, at most eight per frame. The graphics keep the previous and the current buffer and interpolate positions of the same IDs. Pure ornament of movement (gait, breathing, fur, particles) the graphics work out themselves, from real time and distance walked.

## Native and wasm are equal

- Only integers in the state, `clippy::float_arithmetic` is an error in the crate.
- No hash maps (`clippy.toml`), no `usize` in saved or hashed data.
- The state hash is FNV-1a over the saved JSON text. So it also reveals when something is missing from the save.
- Test: `colossus trace` plays eight games natively, five aimless ones with all commands, one on the red way, one sensible one past the goal, one through as many lands as possible, and writes down commands and hashes. Vitest and Playwright replay them with the wasm package, once in Node, once in Chrome, save and load halfway through and compare every 100 ticks. The test only passes if every command was accepted and every land and every system occurred: attacks, Wyrm, fire, wounds, burial, hounds, encounters, red way, shake, ending.

## Graphics

- World pixels are enlarged by whole factors, without smoothing, so that 430 to 600 of them fit into the height (2× at 1080p, so 960×540 visible). Below 800 screen pixels of height 1× applies, because belt and bars would otherwise cover the town there. The mouse wheel switches between the levels. The far level only exists where it shows more than empty sky, so only from about 1440p, the near one only where 340 world pixels still fit into the height: `view.zooms` tells the interface which levels there are at the moment.
- **From one level to the next the camera glides** (`glide.ts`), 0.4 seconds with the wheel and a good second to the face of a beast that freezes to death. On the way the zoom takes every value in between, for all planes at once (`spread` in `world/index.ts`), and it always comes to rest on a whole number. It keeps its speed when it is sent elsewhere halfway. In a window that changes its size, and for whoever wants less motion, it is there at once.
- Background layers, ground and everything on the ground the graphics draw directly, rounded to screen pixels, so that the slow walk looks smooth.
- The colossus with its town is first drawn into a small texture at 1× and then enlarged. That way rotated parts stay in the same pixel grid.
- The body consists of vertical strips that a wave of gait, tilt and breath shifts. Buildings and people follow the same curve and stay upright and sharp.
- Legs: two-bone IK with foot points that stick to the ground. Neck, head and tail: sprung chains.
- **An error does not stop the picture** (`mishaps.ts`): every part of the picture runs through `attempt`. If it fails, only that part is missing in this frame, the rest goes on, and the next frame tries again. The console hears of every error once. If the same part fails for sixty frames, the world sets `view.broken`: the interface pauses the game, saves and asks to reload the page. If the journey cannot be saved, it says that instead.
- **The graphics card can start anew** at any time, after an update of its driver for example, and has forgotten everything then. A canvas is empty afterwards, too, so every picture that is put together while the game runs is kept as plain numbers (`bitmap.ts`). As long as the card is gone nothing is painted, because PixiJS never gets rid of a shader it has made for a card that is not there. When it is back, everything is painted, also what has not changed. After five seconds without it `view.broken` is set. `graphics.spec.ts` takes the card away in all of these ways.
- **A picture that does not come** because the line or the server has stumbled is asked for once more after a second. One that is not there at all gets a stand-in at once.
- **What disappears:** `town.update` takes lost buildings out of the picture first. Whoever holds on to a building has to expect `root.destroyed` afterwards or ask the town again (`town.get`, `town.all`).
- **Improvements:** a building keeps its object and only swaps the picture (`Building.become`), because flames, arrows, stains and garlands hang on it. `artOf(kind, grade)` in the manifest says which one. The better picture (`improvedArt`) has the same canvas, the same anchor, the same marks and the same points for smoke, hooks, lantern and birds, `assets.test.ts` checks that. While the work goes on (`BuildingSlot::Flags`, bit 4), the old picture stays, and of the scaffold only the parts without walls of their own go in front of it (`POLES` in `life/building-points.ts`). When it is done, `life/signs.ts` nails a board with the name below it, which disappears again after five seconds of real time, however fast the game runs.

### Camera and depth

- `camera.ts` has a position in both directions, measured from the resting position at the beast. Every layer follows it with two shares of its own: one for sideways (the same as when walking) and one for height. Far layers sink less, but never so little that a gap opens.
- The position is the sum of `look.ts` (mouse at the edge, A and D, dragging), `watch.ts` (danger and whatever else needs attention) and `shots.ts` (title, opening, arrival, controlled through `view.shot`). After the opening ride the world sets `play` itself. The camera never looks down. How much of the earth below the road is in the picture `Camera.fit` decides (`EARTH`): the further away you look from, the more, but only what the roofs and the belt leave over. On small screens the beast stands further to the right, so that the corner of the interface does not cover the town.
- **The road stays clear:** the interface says through `view.bar` how much the bottom bar covers (`BAR` in `ui/scale.ts`, a browser test checks it). The walking line is twelve units above that, so that the front lane, where hounds and robbers run, can be seen too. If a wide card lies on the road, `view.road` says how much it covers, and `Camera.over` raises the picture far enough for the beast's face to look out above it, without the roofs bumping against the top. `view.sunk` lowers it at the sea, when a card beside the town would otherwise lie on its head.
- **The picture speaks for itself:** when the beast takes a life, the world stops the game and reports it through `view.hushed`. The interface takes cards and chips away and only says a word two seconds later.
- **Looking toward danger** (`watch.ts`): the camera leans toward whoever is furthest out, at most so far that the town stays in the picture, and comes back with them. Whoever gives up, runs away or feeds no longer counts (`FoeSlot::Hostile`): when it says “They are gone”, the camera goes home at once, even if the cart is still rolling away or the troll stays standing there. The Wyrm comes first, otherwise the nearer side. While the player is looking around themselves it does nothing, while a building is being placed it stands still, with reduced motion it jumps in a few steps. `scene.attend(x)` brings something by the wayside closer to the middle, the wall of the Frost comes into the picture by itself. When the road burns behind us, the fire comes before everything for four and a half seconds and is still shown after that as long as there is no danger: it stands still in the picture, and the beast walks away.
- Whoever is outside anyway gets a board at the edge (`edge-marks.ts`): the worst one and how many. A click on it looks there for three seconds.
- `fit` rearranges everything at once after every change of size, without any time passing. Otherwise the layers would still stand in the old place for one frame.
- Converting the mouse position uses the same rounded values as drawing does. That is why a click hits even in the middle of a camera move. In the game the camera follows the mouse only by a few units, and not at all while something is selected, something is being built, the game is paused or the mouse is over the interface.
- A jolt runs from front to back through the layers: near ones strongly and at once, far ones weakly and later.

### Layers of the land

From back to front: sky, moon, towering clouds, peaks, haze, mountains, wonders and distant colossi, hills, thin haze, cloud bank at the border, clumps of trees, rays of light, pasture, ground, beast, two rows of grass, the earth and what lies hidden in it, dark blades close to the eye. Speed and height are written as tables in `land/backdrop.ts` and `land/land.ts`.

- A layer is a single rectangle. Its shader (`land/layer.ts`) repeats the picture and puts haze, cloud shadows, frost and the trembling underfoot on top. Only what a layer needs gets compiled.
- **What stands out, you soon know by heart.** Single things in the layer close to the eye therefore only appear in every third repetition, at most three per land (`near.rare` in `land/lands.ts`: columns in the picture, to their left and right it has to be empty, a test checks that). `near.lower` lowers the layer on low windows and while the beast is lying down, so that it covers nobody on the road and not its face.
- **Nothing at the lower edge is stretched.** Below the grass before the road comes the earth, cut open (`BANDS.earth`): its last 64 rows are repeated without end (feature `DEEP`), and of no other layer do you see where its last row goes on. It moves with the grass above it. When a wide card raises the picture, everything before the road rises with it, and when the camera flies up into the clouds, grass and earth hurry ahead by a few units at most (`HURRIES`), or a gap would open. The dark blades stay at the lower edge of the window (`clings`) and sink out of the way where there is earth to be seen.
- **What lies hidden under the road** (`land/finds.ts`): every 168 units there is room for one thing, and the same spot always holds the same one. Which ones a land has is said by the tags of its `finds` in the manifest. Around the border between two lands there are none. `glows` in `land/lands.ts` gives some of them a light for the night.
- What fills the whole picture is expensive and hardly changes: sky, red sky, rays of light, the light over everything and the darkness of the red way. It is painted at 1×, only when something changes, and then enlarged (`painting.ts`). What nearer layers are sure to cover is not drawn at all, for example the day sky under the red one.
- **Border between two lands:** on the ground the border is at a fixed spot (`land/border.ts`). The far layers move too slowly for that, so there a cloud bank drifts across the picture (`land/passage.ts`), with the old land ahead of it and the new one behind it. The valley at the end opens up the same way.
- **Wonders** depend only on position: one for every 2100 units of road, which surfaces from the haze and disappears into it again. Distant colossi and flocks of birds follow the clock.
- **The breath of the Frost** (`light/chill.ts`): the lead the simulation reports is turned into a value from 0 (a good minute) to 1 (a quarter of a minute). Darkness and cold, snow and gusts, hoarfrost in patches in front of the wall, ice at the left edge (`light/ice.ts`) and the breath of beast and people all hang on it. It follows sluggishly, the weather does not jump.
- **The last stretch** has a sky of its own: behind us it darkens, ahead the light of the valley grows, and on the horizon the Frost stands as a wave as high as the mountains (`land/wake.ts`).
- **The gate to the Sunvale** (`life/gate.ts`) stands 590 units before the goal, and where the journey ends it lies just behind the tail. It is built like every arch over the road (`life/arch.ts`): the near stone in front of the beast, the far one behind it, the lintel high above. Beast and town walk through. The near stone turns transparent as soon as it covers something you have to see: the beast's face always, the town when something is being built or the beast is standing still, and everything as long as somebody is there who means us harm. Once we have arrived, the gate stands whole again. Whoever walks on the road passes in front of it.
- **Behind the gate the valley begins** (`land/valley.ts`): the grass of the meadow grows there, whatever land the road has led through, and no houses of the Fallen City stand there. `moment.goal` is the end of the last stretch and stays known when you move on after the arrival. Otherwise the ground would change under the beast's feet.
- **What makes up a land** is written in a table (`land/lands.ts`): pictures, air, light on the clouds, frozen ground, small animals, falling leaves, how dark the clutter by the road is (`litter`) and how much of it still glows under the red moon (`shine`). Everybody reads from there, its order is that of `Biome`. The valley at the end is not a land and comes after them in the list of backdrops.
- **If a picture is still missing**, the game runs anyway: a layer borrows the one of the meadow (`planeOf`), a wonder stays away, and for everything else there is a single-color box. That way rules, code and pictures can be made separately.
- **Sites** (`pictureOf` in `life/sites.ts`) first take their own picture in this land, `<kind>-<land>-<0|1>`, otherwise `<kind>-<0|1>` for all. Which ones exist is said by the manifest alone.
- When a journey is over and the game is paused, the clock of the graphics keeps running, so that the beast lies down and leaves or snow can fall on it.

### When the Frost takes the beast

- `beast/freezing.ts` holds nothing but times and poses: how far the ice has come (`front`, in units from the centre), as rime while it lives and as a story of eleven seconds when it dies of the cold. Curves for neck, head and rearing, a list of faces, a list of cues. Whoever wants to change the scene changes numbers there. `taken(x)` says how much of what stands at a place the ice has: lamps, fires, smoke, foes and people ask it.
- `beast/ice.ts` draws it. `IceCoat` lies over the beast's own picture, reads its colors and turns them into planes of ice, with needles at the front, rime on every edge that looks up and icicles below every one that looks down. The legs are pictures of their own and use the same few lines of shader (`ICE`), from the hoof up. `IceFloor` grows crystals out of the road.
- **What is ice does not bend.** `Trunk` leaves the strips behind the front as they are, and whatever is still alive bends around the last of them. That is why it rears up lower each time and why a beast that lay there worn out freezes half risen. Neck, head and ear get stiff by losing time.
- `life/throes.ts` plays the sounds to the cues, lets splinters and breath fly and lights the ice at night. The survivors are the usual people: once `trek` counts, `life/people.ts` puts them on the road, at sea in their boats.
- For the face the camera glides until it is twice as close (`closing` in `world/index.ts`, `Camera.fit` with `near`). Whoever wants less motion sees all of it from where they are.

### The Red Way

Everything about it is in `web/src/world/red`. The rules and levels come from the simulation, the graphics only show what it reports.

- `tide.ts` turns the three levels into three values from 0 to 1, which rise over 9 to 30 seconds of game time and fall just as slowly. Every change hangs on them, so nothing flips over at once. New pictures spread in blotches (`BLOTCHES` in `pixels.ts`).
- `blood.ts` is the blood of the whole game, for fights too: `splash`, `spurt`, `drip`, `pool`, `smear`, `stain`. Drops fall in arcs and leave stains on road, fur and roofs, which dry; behind the Frost they stay bright. All of them are reused particles (`specks.ts`), as long as none is to be seen it costs nothing. On the beast the blend mode `on-top.ts` only colors pixels that are already there, so no stain ever hangs in the air.
- `deeds.ts` tells the deeds as short scenes on a timeline (`timeline.ts`). `omens.ts` is sky, moon, embers and the light over the picture, `land/dusk.ts` the darkness that all layers of the land share. The colors with which simple pictures are tinted in it are there too (`tints`: clouds, wayside, dust, smoke). `setDusk` sets everything once per frame, before anybody draws anything. Mountains may turn into shadows in it, built things may not: with `shine` in `land/lands.ts` the bright sides of a distance keep a red light, otherwise dome, tower and mountains would melt into one blot.
- `beast.perform(…)` has the head play a short scene (`beast/acts.ts`): flinch, roar, toss with the horns, take somebody, drink. When it tosses, it throws its whole body forward, the town with it, and the hit comes on the upswing. The red beast has pictures of its own for this, with the same marks. Neck and ear change together with the head.

- **When it takes a life**, it turns its head over the town (`Part.face` turns the picture around its vertical axis). `scene.hush` pauses the game for as long as that takes, while the graphics keep running: everybody stands where they are, and it grows dark.
- Which face it makes is decided by `beast/temper.ts`. There is a smile in its everyday face and in its sleep, so it never shows either of them while it is goaded, wounded, attacked, chained or beside itself, while somebody on its back is walking to the altar or has just died there, or while the town is burning. Then it lies there with its eye half open.

### Day, night and weather

- `light/hours.ts` reads the time of day and says how dark it is: `night` without the red moon, `dark` for everything that glows in any darkness, `red` for the sun at the horizon. The order of rank is here: first the valley, then the Red Colossus, then the night. What the night leaves of frost, dream, breath and smoke is written in `AT_NIGHT` in `red/gloom.ts`, together they never take more than a good half of the light. Between morning and evening all values are 0, and the day looks as if there were no night. The time of day is never blended between two ticks, otherwise the sun would run backward at the end of the night.
- **The night is a light map** (`light/lamps.ts`): a picture in art pixels, filled with the light of the night (`light/moonlight.ts`), with the lamps painted brightly into it, anew every frame. A blend mode of its own lays it over everything: medium brightness changes nothing, darker takes light away, brighter makes things glow. That way wood and fur keep their colors in the glow. Whatever shines at night reports in every frame with `scene.lamps.shine`; `war/glow.ts` does that for all who use it. It paints no more than forty lights, the weakest drop out.
- **The night sky** (`land/sky.ts`) lies under this map and divides its colors by its light, otherwise moon and stars would be as dull as the land. The shader scatters the stars, they twinkle four times per second. The glow of dawn and dusk colors only the sun's side.
- **Every land has its own night** (`night` in `land/lands.ts`): what remains of the light, the color of the sky, the glow at the horizon.
- **The lamps count us** (`life/lanterns.ts`): for everybody who is alive (`Head.Lamps`) exactly one burns, lit one after the other starting from the fire. Whoever climbs down carries theirs, and for that time the hook stays dark. When somebody dies, it flickers, goes out and hangs there cold until morning. Where they can hang is said by `LANTERNS` and `LAMP_HOOKS` in `life/building-points.ts`, plus the garlands and, if need be, the back itself. Windows and fires are listed there under `LIGHTS` and do not count.
- **A lone light by the road** (`life/lone-light.ts`) always looks the same from afar. Only close up does it become a camp or a tree full of fireflies, or it goes out.
- **Cost:** sunbeams and warm air (`light/glow.ts`, `light/light.ts`) are really invisible at night. That saves more than the light map costs: a night is cheaper than a day.
- **A weather front** has edges, in the picture too: at one end it is raining already, at the other the sun is still shining. `light/weather.ts` holds its state and the table `LOOKS` of what every weather looks like. `at(x)` says how strong it is at a spot, `blows(x)` how hard the wind blows there: the wind belongs to the front and ends at its edges. The rules forget a front as soon as its end is at the beast. The picture lets it move on until it has disappeared behind us.
- **Who draws it:** `land/bank.ts` stacks a bank out of the two towering clouds, which appears on the horizon, moves over us and frees the sky behind it again, plus distant lightning and the rainbow. When it is closed, the sky behind it is not drawn. `land/veil.ts` holds the values that all layers share: air, wind, wetness. By these the layers fade, trees and grass bend, rain falls in the distance and water stands in the puddles (feature `WET` in `land/layer.ts`). `light/downfall.ts` is drops and sand, `light/mist.ts` the banks on the ground, and `light/light.ts` lays on the shadow of the front along the way, so that no further full-screen pass is needed.
- **A gust** comes down the road as a wave and reaches the beast at the moment the rules name. `weather.taut` is tense already three seconds before: the ribbons on the High Decks hang on it (`life/streamers.ts`). The wind carries off whatever flies if its kind says `light` (`life/particles.ts`). Whoever wants less motion gets a steady wind without lightning.
- **A roar** tears the fog open: `weather.torn` is the hole that all layers and banks leave out.
- **What you have to read** is in the layer `signs` above every darkness: thoughts, wishes, signs, numbers and loot.

### Fights, death and the wayside

Everything about it is in `web/src/world/war`. `index.ts` holds the parts together and translates events, the parts themselves only read tables of the frame.

- **What a foe looks like and how it shows itself** is written in a table per kind (`foe-looks.ts`): pictures, stand-ins for missing actions, stride, outline, staggering, dust, torch, blood, place in the picture and how bad it is. The board at the edge and the card of the attack go by it, too. Hounds (`red/hounds.ts`) and the Wyrm (`wyrm.ts`) have code of their own and only fill in the common part.
- `views.ts` keeps a view for every row of a table, by ID. `place.ts` says where something is: on the ground, on a rope, on the back, in the air.
- Pictures that rotate in flight are ready made in 32 angles (`turned.ts`), so that no pixel sits crooked in the grid.
- The decisive moment of an action (string released, axe in the leg) comes from the simulation: until then the animation holds just before it (`releases` in `foe-looks.ts`). Shots are drawn ahead of the last tick, so that they are there exactly when they hit.
- **Impact** consists of four parts: `scene.freeze` holds the picture for two to five frames, `scene.quake` shakes camera and land, `shock.ts` makes everything on the ground hop one after the other, `bursts.ts` throws earth, dust and splinters.
- **Friend and foe:** whoever can do harm right now gets a red outline one pixel wide (`edges.ts`): Reavers on the rope and between the houses, Butchers at the legs, crows in a dive, the Hushed already from their door. The dead, the fleeing and those asleep on the ground have none.
- **Attackers at night and under the red moon:** head and shoulders get a rim of moonlight from above (`moonlit` in `edges.ts`), some Reavers, every Butcher and the cart carry torches (`torches.ts`). Torches and their glow are in the layer `shine` above the darkness, so the lights come out of the dark before you see who carries them. The strip around the road stays brighter than the land (`uRoad` in `gloom.ts`).
- **Open buildings:** `life/silhouette.ts` knows where a building really has wood. Flames and arrows that stick go by that. Soot, like blood, uses the blend mode `on-top.ts`.
- **Fire:** a burned-out house slumps in on itself, what stood on top of it falls down, and black moss stays on the back for a good three minutes (`ashes.ts`).
- **The burning road** (`road-fire.ts`) is a scene on the clock of the simulation (`Head.RoadFire`): torches fly, the wood catches, the flames leap up, and with them a wave of warmth runs through the picture. If you load in the middle of it, it goes on from the middle. A shader paints the black smoke and the white steam of the Frost out of round puffs (`light/pall.ts`), only ten times per second and in art pixels. `light/firelight.ts` is the light of the fire, once on the land and once only on the fur (blend mode `on-top.ts`). `gloom.heat` keeps darkness and cold away from the fire, `gloom.blaze` lays the smoke over the rest. Hounds jump back from it once before they turn around.
- **The Wyrm:** in the duel only the body moves, drawn in `foes/wyrm-duel`. The crater is a picture of its own in two halves and stays in the land where it was torn open. For bursting out, diving and dying the pictures bring their own earth along. Between the drawn frames `bent.ts` bends it: every row moves sideways by whole pixels, the higher, the further. That way it breathes, sways and snaps while it waits.
- **Hits:** troll, Butcher and cart stagger back under heavy blows and show for a few seconds how much life they have left. The Ringer shows it as long as he rings, and with every blow more of him crumbles off. A blow into thin air says so at that spot (`verdicts.ts`).
- **The fever** (`life/sickness.ts`): the frame buffer carries it on the person (`ResidentSlot.Ill`, `Severity`), until the first cough there is nothing there. The gray face (`body.tint`, which nobody else uses), the clouds before the mouth and the bubble, also above the roof, go by this. The yellow rag is bit 5 in `BuildingSlot.Flags` and hangs on the house itself (`RAGS` in `building-points.ts`), at night a candle burns below it. After the goods, `Carry` also knows the folded blanket, and after the three cairns `CairnSlot.Look` also knows the one with the blanket.
- `glow.ts` gathers anew in every frame whatever glows: fires, pitch, torches, grave lights, the maw of the Wyrm. At night it brightens the light map with them, too.
- What stands by the road for an encounter is a table in `tales.ts`: picture, crows, flies, lights, smoke, figures and whether it stands on this side of the road. A second one says for every outcome what of it stays standing (`REMAINS`). What is low stands in front of the beast, otherwise its body lying there would cover it. `wayside.ts` plays it and shows how it turned out.

### The sleeping city

In The Fallen City the picture says without a number how much the sleepers have heard and from whom.

- **The street** (`life/street.ts`): where houses and arches stand is said by the simulation (`lands/street.rs`, table `Fronts` in the frame buffer). It fills the gaps between sites, the Ringer and encounters, and the Hushed come out of the same doors. None of it is saved, it follows from what else stands by the road. A new house needs its picture and a line in `HOUSES`, and in the simulation the offset of the door in `HOUSE_DOORS`. Three pictures become nine houses (`life/coats.ts`): shutters, doors, awnings and domes come in three faded colors of the same palette, and two alike never stand in the same picture. The same place puts everybody who sits at the windows one tone deeper into the shadow, so that you do not confuse them with those on the street.
- **What you read off** when `Head.Stir` rises: the lamp behind the shutter goes out, pigeons take off, one after the other (`life/pigeons.ts`), from 400 the shutters open a crack, from 700 all the way, and dust trickles from the ledges. Every house is a little differently sensitive. When it grows quiet, everything goes back the same way. `Stir` is −1 where nobody is listening. In an empty city the shutters stand open, and the pigeons come back.
- **You can see noise** (`life/noises.ts`): rings spread from everything loud, the louder, the further, but only where somebody is listening. A new noise is a line in `LOOKS` and a call of `noises.make` at the place where it arises. They are in the layer `shine`, so that you see them under the red moon too. A bell (`noises.toll`) sends rings through the whole picture. Of these only the narrow band at the edge of the disc is drawn.
- **The held breath** (`light/breath.ts`): as long as everybody stands still and holds on (`Head.Breath`), the world stands still. `scene.breath.slows(ms)` says how much time still passes for wind, smoke, dust, clouds and lanterns; which parts of life belong to it is written in `HOLD_STILL` in `life/index.ts`. The edges grow dark (`BREATH` in `gloom.ts`). Only the Hushed walk on.
- **The Hushed** come out of the dark of a doorway and disappear into it again (`indoors` in `foe-looks.ts`). When one of them goes home, their house opens once more for them. Where there is no door, they get up from the street. What the Ringer carries is written there under `bell`: his lamp, the moments at which the bell strikes or touches down, and how long each frame of his waking up lasts. He sleeps on the far side of the road. Once woken, he steps in front of the beast's legs (`far: 'asleep'`) and is never covered again.
- **The sleepwalkers** (`war/candles.ts`) carry a burning candle, and above them hangs the same bubble as above our tents at night. Both together mean: he does nothing. If he wakes up, the candle goes out, he screams, and the red outline appears. The candlestick is cut out of the picture of the second Hushed, the code makes the light.
- **At the gate** the city ends (`war/threshold.ts`): if somebody is still looking for us when we walk through, seven of them come as far as the threshold, light candles and watch us go. Like the procession this is only a picture, the simulation knows nothing of it.
- **After the decision:** `FALLS` in `tales.ts` names pieces of a picture that come down, for example the bell. If you ring it, the whole city files past us two by two, to the north (`procession.ts`).

### The Dune Sea

Here the picture says without a number where there is shade, how hot it is and what lies in the sand.

- **The shade** (`light/shade.ts`) is a single shader in three places: on the road, in the air under the ribs and over the picture of the beast. There it uses the blend mode `on-top.ts` to color only what is already painted, that is fur, houses and people. Stripes of sun fall through between the ribs, they move with the road and with the time of day. Where it stands, it reads from the marks of the frame buffer. `at(x, h)` says how deep in the shade something is, `covers` the same without the stripes, and `tint` is the color for everybody who is a picture of their own (legs, people on the road). Whatever else casts shade reports in `other`: the ship, while we wait beside it. Only what is in the picture is drawn, never a full screen.
- **The vault** (`life/ribs.ts`) consists of four arches of the same class that also draws the arches of the ruins (`life/arch.ts`). Ribs and vertebrae come in two versions that alternate, and the next vault starts with the other one.
- **The edge of light:** on the right the shade ends in a white line that leans upward. When the beast walks out, it runs from the head to the tail. `life/daybreak.ts` shakes sand off the planks as it does and afterwards lets the world stand still for a moment (`breath.lull`) if it has caught The Dry.
- **Morning** (`light/first-light.ts`) does not come bit by bit in the desert. It stays dark to the very last, then the same edge runs over dunes and town at once, exactly where the simulation reports it (`Head.Dawn`). It is in `light/moonlight.ts`, that is in the light map, and costs no further pass.
- **Heat** (`Head.Heat`, in the picture `shade.heat` and `shade.swelter`): the far layers shimmer in rows (`swims` in `land/veil.ts`), more air lies in front of them, the beast pants and lets its head hang (`#pant` in `beast/temper.ts`). The people tie cloths around themselves one after the other: `life/scarves.ts` turns the hair in their pictures into linen, no new pictures are needed. Whoever has nothing to do stands in the shade of the nearest house (`life/nooks.ts`).
- **Whoever collapses** is carried by two (`Act::Carry` in `wounds.rs`). The picture puts them on a pole as soon as somebody who is lying moves.
- **The Dry** have an entry `sand` in `FOE_LOOKS`: the picture of their mound, where their eyes sit and how fast they crumble. Mounds stir now and then, and all the time while the beast stands beside them. At night, far away, you only see the eyes (`war/eyes.ts`). Of whoever the sun catches, a little heap with a cloth on it remains (`war/heaps.ts`).
- **Mirages** (`life/mirage.ts`) are the picture of the site, trembling, standing on water and hanging above itself once more, upside down. When the site disappears from the frame buffer, it dissolves. The counterpart is the wreck that a sandstorm lays bare: it is real and comes up out of the sand (`bare` in `life/sites.ts`).
- **The road board** at the entrance is `board` in `land/lands.ts`. Another land only needs its picture for this.
- **What becomes of the places** is written, as always, in `tales.ts`: for this `REMAINS` also knows “goes on”, “along” and “sand”, a figure can be added with `joins` and do something else with `then`. Sails that fill are pieces of the picture that bend (`war/sails.ts`), the beast tows the overturned sled on a rope (`war/tow.ts`).

### The Sporewood

The dangerous thing grows on our own town and looks nice.

- **Caps** (`life/grove.ts`) sit at a fixed point per roof and improvement, `CAPS` in `life/building-points.ts`. The simulation reports level and age (`BuildingSlot.Cap`), the picture keeps growing in between. When red, a cap trembles, then it bursts as a cloud. At night caps and all who are in bloom glow a little by themselves.
- **Whoever is in bloom** wears little blossoms in their hair (`#crown` in `life/people.ts`) and now and then stands still and listens.
- **At the edge** lamps come on between the stalks as long as the wood calls (`Head.EdgeCalls`). Whoever stays waves, and their own lamp comes on behind them.
- **The Hosts** have only their pictures and actions in `FOE_LOOKS` (`hum`, `embrace`). What they do is said by the simulation.

### The Shallow Sea

The water lies in front of the beast's legs, and how high it stands is all the information there is.

- **The water** (`light/water.ts`) is a single shader between the beast and everything that stands in the water. It reads the rows from a picture (`tide.wave`), mirrors in it the picture of the beast with its town that is painted anyway for shade and light, and puts foam on fur, legs and wave crests. `level` is its height above the road: 5 rows at the shore, 26 on the way, in a deep 126 and more if we are too heavy. It works it out from the marks of the frame buffer. At the borders it runs out as a swell, and before the last gate the border is the gate (`landEnds` in `land/border.ts`).
- **Whoever draws something there** asks `water.wet(x)` whether there is water, and `water.surface(x)` how high it stands there right now, waves included (`still`: without rocking, for everything that stands on the bottom). `water.wading` is the layer for everybody who stands behind the surface: swimmers and stilts.
- **Red sea:** together with the beast the water turns red too (`uRed`), under the red moon entirely.
- **Lamps out:** when something very large swims through beneath us and we put out the light, the lamps go out from the outside in and come on again afterwards (`#hushed` in `life/lanterns.ts`). Bubbles rise from the diver in the sunken city (`#dive` in `war/wayside.ts`).
- **Waves:** the big one comes ahead of the tick that `Head.Wave` names, and is there exactly then. A stomp sends off two rings (`water.stomp`). At most two crests at once.
- **The beast** raises its head in a deep (`AFLOAT` in `beast/beast.ts`), its hooves tread more slowly.
- **What the sea takes and gives** (`life/tides.ts`): the post before every deep, whose red ring hangs as high as the water would come up on us (`MarkSlot.Over`), stores and pennants that drift away after a wave, and the good chair by the fire (`Head.Chair`).
- **Boats and swimmers** are not figures of their own: `#float` in `life/people.ts` puts the same people into a boat or up to their shoulders into the water. Sites and flotsam rise and fall with the surface.
- **There is no dust there:** `Particles.spray` throws up water instead, debris and feathers float (`floats`), everything else sinks. Blood spreads as a cloud and fades (`#cloud` in `red/blood.ts`), arrows go under, and the road fire burns on drifting wood.
- **The Herons** have `stilts` in `FOE_LOOKS`: they stand in `water.wading`, their pictures are taller than the town, and falling over (`topple`) is a picture of its own with water of its own. At night a lantern glows under every cloak (`lantern`).

### Adding something

The type check or a test tells you what is missing, the page in the field guide included ([oberflaeche.md](oberflaeche.md#screens)). It goes fastest in this order:

- **Land:** `Biome` in the simulation and `npm run wasm` · `land('<name>', …)` in the manifest and in `ALL_SPRITES` · an entry in `LANDS`, its night too · groves `grove-<name>-0` and `-1` under `sites`, or the name in `WITHOUT_WOOD` in `tests/unit/assets.test.ts` · an icon with the name of the land · a name in `i18n/en.ts` · its colors as a list `<name>` in `tests/fixtures/palettes.json`.
- **Foe:** `FoeKind` · pictures under `foes` in the manifest · an entry in `FOE_LOOKS` · an icon with its name · texts in `i18n/en.ts`. A new action needs a mark in the picture or a stand-in in `acts`, otherwise it shows how it moves along (`usual`).
- **Site in a land:** `<kind>-<land>-0` and `-1` under `sites` in the manifest, nothing more. A new kind (`SiteKind`) needs `<kind>-0` and `-1` for all.
- **Icon:** onto a new sheet, the old ones stay as they are: `ui/icons-lands` for lands, weather, time of day and illnesses, `ui/icons-foes` for foes. A sheet is an entry in `iconSheets` in the manifest. Interface and world find an icon by its name (`sheetOf`), and no name may be on two sheets.
- **Event, encounter:** texts, `LOOKS` in `ui/play/messages.ts` (`null` if it can be seen elsewhere), `SCENERY` and `REMAINS` in `world/war/tales.ts`. These stay without a reminder, because they list exceptions: where a click on a message leads (`subjectOf`), what slows time down (`BEGINS` in `caution.ts`) and what is told once more on the closing page (`GREAT` in `en.ts`).

## Interface

- React reads a store that is updated five times per second. Nothing in React runs per frame.
- Selection, build mode and zoom are in `web/src/game/view-state.ts`, so that world and interface share them.
- Pictures that every game needs are published to CSS at the start (`loadInterfaceArt` in `ui/art.ts`), those of the field guide only when it opens, chapter by chapter and only the animations it shows (`loadArt`).

## Saves

The simulation writes and reads the text `{ format, version, beastName, tick, hash, state }`. Loading checks `format` and `version` and lifts older versions up step by step (`crates/sim/src/save.rs`). If the shape of the state changes, `SAVE_VERSION` goes up, `upgrade` gets a step and `tests/fixtures/old` a real save of the new version. A test demands that. `cargo run -p colossus-cli -- renew <file>` writes an old save the way the game writes it today.

`web/src/save` puts the text into IndexedDB. What the list shows (name, time, beast, stretch, people) is kept next to it, apart from the text, so that the list has nothing to load. Errors come back as short codes (`unreadable`, `too_new`, `missing`, `storage_full`, `storage_blocked`, `apart`), the interface has a sentence for each.

- **It asks the browser to keep the saves for good** at the start of a journey (`navigator.storage.persist`). Otherwise a browser that runs out of room may throw them away. Chrome decides that by itself, Firefox asks the player.
- **It saves by itself** every minute in which something happens, also when the page is hidden or closed and before another game takes over. Every journey has a slot of its own for this, the last five stay, lost ones go first, only not the one that ended most recently. Added to that is the start of the last two stretches, which goes when its journey is deleted. A start alone stays for two minutes: its journey may have just begun in another tab. If it goes wrong, that is listed among the worries until it works again, and after leaving the journey on the start screen.
- **Nothing that is further along gets overwritten.** If you load an older save, the journey gets a slot of its own, and what had been reached already stays in the list. What gets loaded is always exactly what the row says: `load` reads it first and only then secures the running journey, and if that would be the same row, into a new one. What you went back to stays as long as one of the journeys stays that went on from there, and does not count toward the five. If two tabs play the same journey, a `BroadcastChannel` says who has saved. From then on the other tab saves separately and says so once (`apart`).
- **Named saves** stay until you delete them. Export and import as `<Name>.colossus.json`; on import the file name becomes the name.

## The download

`npm run desktop` packs the finished game for Windows and Linux into `desktop/out`. It is the same build as the page, in a window of its own. Electron brings a browser along, so that it looks and runs alike everywhere. Which one stands in `desktop/package.json` (`config.electron`), the version of the game in `package.json`.

- `desktop/main.mjs` is the whole program: one window, an address of its own (`colossus://game/`), F11 or Alt and Enter for full screen. It has no menu, because Ctrl+R would throw the journey back to the title, and it lets no request into the internet. A browser gives a page no picture any more once the graphics card has started anew twice in two minutes. That is switched off here.
- **Closing saves.** The window is hidden first, the page hears that and saves, and then it goes. That is why “Quit” (`ui/desktop.ts`) does not use `window.close()` but asks the program: a page that closes itself stands still at once and saves nothing any more.
- **Linux** starts through `desktop/colossus.sh`. Some systems, Ubuntu since 24.04 among them, do not let a program from a folder set up the sandbox of the browser, and then it would not start at all. There it runs without one, which is fine for a page that only shows its own files.
- `node scripts/desktop.ts <folder>` plays a packed game for half a minute: it has to open, stay offline, set out, show the land, save when it is closed, go on from there, get over a graphics card that starts anew, and load itself anew.
- **A release:** raise the version in `package.json`, wait until `main` is green, then start `.github/workflows/release.yml` (on GitHub: Actions, Release, Run workflow). It packs both, plays them on a Windows and on a Linux machine, and only if both hold up it publishes them, and GitHub sets the tag. With `draft` the owner has a look before that. Whether something is released is up to the owner alone: an agent only starts it with `try`, to test the packages. The files keep their names, so the links in the README always lead to the newest ones.

## Tests

- `tests/unit`: Vitest in Node, with the real wasm package. Checks saves of all versions, ticks, texts, the equality with the native simulation and the pictures.
- `tests/unit/assets.test.ts` reads every picture pixel by pixel: does it match the list, does it have only colors of its palette (`tests/fixtures/palettes.json`) and nothing half transparent, does no layer have a hole you could see through, and does whatever repeats horizontally fit together? Whether one is missing and whether each one is used is an error only in `npm run check` (`STRICT_ASSETS=1`), otherwise a notice, so that code and pictures can be made separately.
- `tests/unit/picture.test.ts` runs the whole world without a browser (`tests/support/screen.ts`): everything is computed as in the game, only nothing is painted. Every kind of building is torn down, burned and shaken off with people in it, and no part of the picture may fail while doing so. Likewise `foes.test.ts` draws every foe in every action, by day and under the red moon, `encounters.test.ts` every encounter, `street.test.ts` the sleeping city from quiet to empty, and `stand-ins.test.ts` plays while pictures are missing. `stage` (`tests/support/stage.ts`) puts into the picture exactly the foes and houses it is about, and `screen.find` says which of them can be seen in which layer.
- `tests/e2e`: Playwright in the installed Chrome on the real graphics card, three tests side by side. Operates the game like a human, by roles and visible texts. Every error message in the console makes the test fail.
- **Scenes** (`tests/support/scenes.ts`): a test that needs an attack or an arrival looks for the moment in the games from `colossus trace`, goes back a few seconds, saves there and checks that it also happens without a player. That way the scenes always fit the current rules, and nobody has to maintain files.
- `tests/fixtures`: full towns from real games, for measuring: traveling at leisure, shortly before the shake, in a fight, before the Wyrm, on the red way. To create them anew: `cargo run --release -p colossus-cli -- fixture full-town > tests/fixtures/full-town.colossus.json`, likewise `shaking`, `battle`, `wyrm`, `red`.

## Measuring

`npm run measure` loads these saves, plus a near Frost, a burning road, an attack on the red colossus and the waking Fallen City, which it finds by itself, through the interface into the finished build and measures frame intervals and computing time for 20 seconds each at 1920×1080, `-- --headed` on the real screen. A frame counts as late when the one before stood for longer than 25 ms. Before and after, the script measures how busy processor and graphics card are without the game, and gives no verdict above 15%. The graphics card counts for more: a few other browser windows keep it fully busy without this showing in the processor load, and then the game also loads very slowly. Only AMD cards under Linux reveal how busy they are.

## Commands

| | |
| --- | --- |
| `npm start` | installs what is missing, builds, starts and opens the game |
| `npm run dev` | development server |
| `npm run wasm` | rebuild only the simulation |
| `npm run check` | formatting, lints, all tests (`-- --quick` without browser) |
| `npm run measure` | frame rate in 16 scenes |
| `npm run desktop` | packs the game for Windows and Linux (`desktop/out`) |
| `npm run play -- help` | control the running game with a real mouse and keyboard (`scripts/play.ts`) |
| `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md` | a thousand bot games and a report (more commands in `simulation.md`, Balancing) |

Whatever lands on `main`, GitHub checks and publishes by itself (`.github/workflows/pages.yml`). The page lives under a sub-path, so all addresses in the build are relative (`base: './'`).
