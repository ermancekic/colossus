# Rules of the simulation

The rules live only in the crate `colossus-sim`. This page explains how they work together. All numbers are in `crates/sim/src/tuning.rs` and next to it under `tuning/`: `lands.rs` (per land), `ruins.rs`, `desert.rs`, `fungal.rs` and `sea.rs` (what belongs to only one), `illness.rs` (the fever), `sky.rs` (day, night and weather), `foes.rs` (per enemy), `tales.rs` (encounters), `upgrades.rs` (improvements). They are balanced with bot games, the ones named here are rounded.

## Basics

- **Time:** 10 ticks per second. All values in the state are whole numbers, floating point is forbidden in the crate.
- **Lengths:** 1 unit = 1 pixel at 1×. Positions are in thousandths of that. `x` grows in the walking direction, 0 is the middle of the beast.
- **Values of the beast and the people:** 0 to 1,000,000 internally, permille to the outside. Full is good.
- **Randomness:** our own generator inside the state, one stream for the world and one for what happens. It calculates with 32-bit numbers because saves pass through JavaScript. Stretches, sites and forks follow from seed and route alone. The weather has its own stream: the world is the same with and without it.
- **Order within a tick** (`Sim::step`): sky → beast → road and Frost → the land's own rule → encounters → planning attacks → assigning beds, jobs, alarm, building sites and errands → buildings → people → Red Way → hounds → blows of the beast → attackers → projectiles → fire on board and on the road → dead → losses → guests → check for the end → write the picture.
- **Back:** 20 columns of 16 units each, column 0 at the tail, so `x` from −160 to 160. Tip of the tail at −200, mouth at +275. Two levels: the back (0) and the High Deck (1).

## Beast

| | rest | slow | steady | hurry |
| --- | --- | --- | --- | --- |
| Speed (units/s) | 0 | 12 | 20 | 32 |
| Satiety, from full to empty | 16 min | 10 min | 8 min | 3.9 min |
| Strength, from full to empty | refills in 90 s | 12 min | 5.4 min | 1 min |

- **Hurrying is a tool, not a gait:** if you count the rests that follow, it gets you forward no faster than a steady pace. It saves you from the Frost and costs food, mood and every harvest.
- Load raises hunger and the use of strength, lean and slope only the use of strength. Up to 80% of the comfortable load this hardly matters, above that it does, and steeply: at 90% every step costs half as much strength again as at 80%, at full load a good twice as much. So a town up to 80% is as good as free, and only a hoard makes the beast rest more often. `LoadHud::tires` says how much it is right now.
- Speed drops with lean (up to −35%), overload (up to −40%), little strength (−25%), great hunger (−20%) and slope (−12%). The beast is heavy: getting going and coming to a halt take a good three seconds, and the rest only begins once it stands.
- **Feeding:** up to 12 food at once, 0.8% satiety for each, then a pause of 8 seconds. A scratch the beast is longing for keeps working for two and a half minutes without wearing off. The keepers take care of the daily scratching: your own hand counts every 40 seconds, and every 10 when the beast is longing for it, is turning angry, is in a bad mood or is worn out. While it rests it grazes on its own where there is grass: in the Meadowlands 0.5% per second (`LandSpec::grass`, for bots and interface `RouteHud::grass`).
- **Health** drops when satiety is below 15%, when strength is below 8% (ever faster toward total exhaustion), with overload above 120% and with cold. It heals slowly (full in 46 minutes) when none of that applies, one herb from the keepers gives 3%.
- **Mood** approaches a target value with a lag of about 25 seconds: 40% plus and minus the reasons from `MoodCause`. The strongest reasons are passed to the interface, so that you can follow what bothers the beast.
- **Anger** grows below 40% mood, at mood zero all the way to the top in about 45 seconds, and otherwise fades in a good three minutes. **Pain** makes the beast angry at once: every percent of health an enemy takes from it brings 11% anger, every hook in its flank 8%. So after a hard fight the beast needs some care before the next one comes. `BeastHud::offence` says where the anger comes from until it has faded: blows before hooks, and both before the worst reason for its mood. When the anger is full: 7 seconds of build-up (`Bristling`), then 3.5 seconds of shaking. A scratch lowers anger by 8%, a full portion of food by 13%. Below 80% the shake is averted and anger drops to at most 50%: so during the build-up it takes both, or one of them and keepers who burn herbs. From 25% anger on, the game warns.
- **Shaking:** every building loses 38% of its condition on average, on a High Deck 1.7 times that (1.2 once improved), toward the ends up to 1.5 times, unfinished ones 1.5 times. “Hold on!” brings all of it down to three tenths, but work rests as long as it lasts. At zero a building is flung off. If a High Deck falls, everything on it falls with it. People who are standing outside can fall off (12%, on a High Deck 28% if it has no rail, 1% when holding on) and have to run after the beast. Afterward the anger is gone and the mood a little better, but the raging has cost the beast 30% of its strength: whoever lets it come to that again and again loses the lead. The hearth is dug in: it takes damage but is never flung off. Nobody holds on for longer than 25 seconds, and without a reason everybody lets go after ten seconds. Reasons are a shake, an attack, a storm and somebody who is listening. In a storm people hold out until it is over, and where somebody is listening at more than 300, as long as the beast stands.
- **A will of its own:** satiety below 12% where grass grows: 20 seconds of grazing, then not again for 45 seconds. Never while attackers or hounds are around or the Frost is close: fear is stronger than hunger. Driving it on (Hurry) gets it off the grass. Strength at zero: it stays down until 45%, 25 to 40 seconds depending on the load. Whoever does something about it has it back on its feet after half that time: a full portion of food gives 5% strength, a scratch 3%, and the lighter the load, the faster strength returns (1.8 times as fast without load). `BeastHud::helps` says which of this is possible right now.
- **Wishes** are a gift: about one every two minutes, with 30 seconds of time. Granted, it gives +16% mood and 10% strength, ignored −5% mood, and the mood effect fades again. Never the same wish twice in a row, never something the beast has had in the last 40 seconds, never something that is not possible right now: food only with 20 food in the stores, a rest or some walking at the slow pace (12 seconds) only if the Frost is at least a minute and a half behind and stopping here is not a mistake (`must_go_on`: in and just before a deep, at the edge of the wood while it calls, in the sun and at night in the dunes), the horn only if nobody is down below and nobody would be woken by it. As long as an attack, hounds or a close Frost threaten, or an encounter is asking, no wish comes, and one that is already there ends without a grudge. A wish for rest counts as granted after 6 seconds of standing. If the beast collapses before that, the wish is over without a grudge: it is lying down already.

## Weight and balance

- Comfortable load 1000, so that 10 are one percent of it. It drops with health by at most a fifth. It is the same limit everywhere: from there on the mood suffers, and from there on the game warns. `LoadHud::weakness` says how much is missing right now. Building both levels full goes well beyond it. Wood weighs 2, stone 3, food 1, herbs 1, a person 3. Until 28 December 2026 stone weighed 5: back then every answer that brought stone was hollow, and whoever dragged it along did not know why their beast fell over.
- The stores are spread over the hearth and the storehouses according to their capacity and weigh there, in a Storehouse only half as much (`STOWED`). `StoresHud::presses` says how much of its weight a piece presses with on average.
- Lean = the sum of weight × distance from the middle, divided by (comfortable load × 80 units), capped at ±100%. Up to 12% the beast notices nothing. Where the people stand only counts as an average over the last half minute: their walking around does not bother it.
- Weight on the High Deck makes the sway stronger. When the beast shakes, all that counts is that something stands up there, in a storm also how much it sways.

## Buildings

| Kind | Columns | Wood | Stone | Herbs | Weight | Effect |
| --- | --- | --- | --- | --- | --- | --- |
| `hearth` | 3 | - | - | - | 60 | storage 140, meals, company, only one |
| `tent` | 2 | 10 | - | - | 20 | 2 beds |
| `house` | 3 | 18 | 14 | - | 60 | 5 beds, wounds heal half as fast again |
| `store` | 3 | 16 | 4 | - | 30 | storage +120, what lies there weighs half, and everything we build costs a quarter less (`THRIFT`) |
| `lift` | 2 | 18 | - | - | 30 | 3 gatherers, level 0 only |
| `garden` | 4 | 14 | - | 2 | 50 | 2 gardeners, about 12 food per minute |
| `kitchen` | 3 | 14 | 6 | - | 35 | 1 cook, a meal takes 2 food instead of 3, lifts the spirit and gives back 12% life, and what we feed the beast fills it a quarter more |
| `lodge` | 3 | 14 | 4 | 2 | 35 | 1 keeper (improved 2), who also dresses wounds without herbs, a third as well as with one, and the blows of the beast are ready a third sooner |
| `drum` | 2 | 12 | 2 | - | 25 | 1 drummer, −15% use of strength, hurrying annoys less, whoever is called to arms hits two and a half times as often, and from every camp that hears it one more comes along |
| `lookout` | 2 | 10 | - | - | 15 | 1 scout, sight 900 → 2200 units, shows yields at forks. Gatherers set out 110 units sooner and fill their hands a third faster, and in an attack nobody without a weapon stays outside |
| `deck` | 4 | 16 | - | - | 25 | carries level 1, level 0 only; there is still room for buildings below it |
| `altar` | 3 | 12 | 6 | - | 55 | allows the three deeds, only one, level 0 only |
| `guardhouse` | 3 | 16 | 4 | - | 50 | 3 guards |
| `nest` | 2 | 16 | - | - | 45 | 2 archers, range 330, 450 from the High Deck |
| `ballista` | 3 | 20 | 12 | - | 50 | 1 guard, one bolt every 7.5 seconds, range 640. The first one lies ready when it is finished |
| `kettle` | 2 | 8 | 8 | - | 45 | 1 guard, pitch every 20 seconds on climbers in the upper half of the flank, 96 units to both sides |

**Every building has to be worth it.** Until 30 December 2026 the best town of all was three tents, a garden and a guardhouse: weight cost more than nearly any building gave. `colossus evolve` finds that out, see [Balancing](#balancing).

### Good neighbors

Two buildings that stand side by side on the same boards, without a gap, may help each other. The table is in `tuning/bonds.rs`, who stands beside whom in `bonds.rs`. Nothing of it is saved, it follows from where the buildings stand.

| Bond | helps | beside | with |
| --- | --- | --- | --- |
| `Hoist` | Rope Lift | Storehouse | 2 pieces more in every load |
| `Bolts` | Ballista | Storehouse | wound up in five eighths of the time |
| `Fresh` | Moss Garden | Cookhouse | 15 food in a harvest instead of 10 |
| `Herbs` | Moss Garden | Keepers' Lodge | a herb in every second harvest |
| `Embers` | Pitch Kettle | Hearth, Cookhouse | pitch in half the time |
| `Warm` | Tent, House | Hearth, Cookhouse | whoever sleeps there is rested in two thirds of the time |
| `Drill` | Guardhouse | Drum Tower | guards strike half as often again |
| `Spotter` | Archers' Nest | Lookout | archers miss half as often |

- The helper has to be in good shape and, if it has a post, somebody has to be at it. Two that help in the same way help no more than one.
- `Spot::bonds` tells beforehand what a place would bring, `BuildingInfo::bonds` what is there, and `Bonded` when two have found each other. The interface shows such places in green.

- A High Deck takes up no building space on the back. It needs 4 free columns on level 1 and stands above whatever is there.
- Material is paid for when a building is placed. Free hands build and repair (1 wood per 15% of condition). More hands build faster, at most three at once. If there are no free hands, gatherers help as long as no marked site is closer than 480 units, and in times of peace the guards do.
- Demolishing gives back half. Moving costs nothing but takes a third of the building time, and for that long the building does not work.
- Jobs fill themselves as long as at least one free hand is left over, and while something is being built, three, the helpers included: building sites come first. First a lift gets its gatherers, then every weapon gets one person, even the last free one, then every other empty post gets one (so the Lookout gets its scout before the second crew on the rope), then the rest. If a building site has had nobody for ten seconds, the game says `NoBuilders` and takes you there. Whoever raises the number of workers by hand may give away the last free hand, too. Somebody the player takes off a job stays free until there is nothing left to build, and for half a minute after that. People can always be pulled off a building site, and whoever works in a building that is being moved is free for that time and helps build. If a post stays empty and nobody is left, the game warns (`Idle`).
- A building site that was never finished gives everything back when it is cancelled: what was paid for it (`Building::paid`), not what it would cost by now, with or without a Storehouse.
- If a building has fewer posts in a newer version, those too many are closed when an old save is loaded, and whoever came last is free (`close_posts`).
- A storehouse that is moved keeps its contents. If a storehouse is demolished, whatever no longer fits anywhere is lost. If the beast throws it off, its share of all stores is gone.
- Below 30% condition a building does not work until it is mended. Mending starts at 90% and below, new building sites come first.
- The hearth stays where it is. A High Deck has to be empty before you take it down or move it. The last Rope Lift cannot be taken down while somebody is down below, and no shake throws it off or makes it unusable. Attackers can smash it, but they cannot tear it down (`LIFT_STAYS`). It can burn. If no rope is hanging anymore, the game warns and names what is missing for a new one; for that long repairs leave 18 wood untouched, and a damaged lift is mended first, a broken one even without wood, until its rope holds again. Otherwise there would be no wood without a rope and no rope without wood. If no other rope is hanging, two people drop everything for it, even during an alarm, only the armed ones do not (`tie_rope`).
- What somebody does keeps working for a short while: the Cookhouse stays warm for a minute, the scout still has everything in view for a minute. The beat of the drum ends after three seconds. Whoever is on duty up on a Drum Tower or a Lookout stands behind boards: neither arrows nor crows get at them there.
- Every 8 seconds a keeper does whatever is most needed right now: calm the beast when its anger grows (twice as much with a herb), feed it below 75% satiety (never out of the reserve for the people), heal it, and otherwise brush it. In the Sporewood the beast gets no herbs that are needed for those in bloom whom nobody could hold at the edge (`herbs_for_bloom`), and whoever is in bloom does not become a keeper.

## Improvements

Seven buildings can be improved once (`Improve`). The rules are in `upgrades.rs`, the numbers in `tuning/upgrades.rs`. Width, job and place stay, `Building::spec()` gives the values of the grade. Wood, stone, herbs and weight are added to the old building.

| From | to | Wood | Stone | Herbs | Weight | Effect |
| --- | --- | --- | --- | --- | --- | --- |
| `tent` | Cabin | 14 | - | - | +10 | 3 instead of 2 beds |
| `house` | Longhouse | 16 | 8 | - | +22 | 8 instead of 5 beds |
| `lift` | Windlass | 18 | 4 | - | +14 | 4 instead of 3 gatherers, the way down the rope, the way up and the spacing on the rope each a third shorter |
| `garden` | Covered Garden | 16 | - | 2 | +10 | grows one and a half times as fast, and in the cold, too |
| `deck` | Braced Deck | 14 | - | - | +6 | What stands only on such decks takes 1.2 times the harm in a shake instead of 1.7 times, and 40% less from every other blow (`Sim::batter`) and every gust, and sways and creaks half as much. A rail: nobody falls from there more easily than from the back, and no gust blows anybody down |
| `lodge` | Infirmary | 18 | - | 4 | +12 | three beds for the sick and the wounded, see [The Gray Fever](#the-gray-fever). As long as somebody lies there, one keeper is missing from the beast |
| `store` | Tarred Store | 18 | 2 | - | +12 | In the [Shallow Sea](#the-shallow-sea) no wave takes anything out of it, even if it stands on the back. In return it burns twice as fast |

- **It works** like a move to the same place: pay, everybody out, the workers help build, 300 ticks of work for one pair of hands, a good ten seconds with three. For that long the building stands still, its beds, jobs and rope are missing. Only a High Deck goes on carrying what stands on it. The conversion can neither be cancelled nor moved.
- **The fourth post of the Windlass** only fills itself if three people are still free for building after that. Otherwise it stays open until somebody is sent there: small towns get more out of one builder than out of a fourth gatherer.
- **Requirement:** finished, at least 90% condition, no fire, no attack and no shake (`NotReady`). Not a Rope Lift while somebody is hanging on the rope or somebody is down below who has no other one (`RopeInUse`).
- **Weight:** material that has been built in weighs at least twice as much in the stores as in the house. So the beast gets lighter at once and only gets heavier when the stores are full again.
- **Preview:** `improvement(id)` improves the building on a copy of the game and reads off there what it promises: lean, load, tiring, the time it takes with the hands that are free now (`ticks`, otherwise `null`), what is missing, what speaks against it right now and how much wood is left beyond the next road fire (`spare_wood`, negative: that much is missing then). In quiet times, half of all cases take between 2% less and 14% more than said; whoever eats or sleeps in between gets there later.
- **On the road:** in a shake a conversion suffers like any building site, and if it burns, the fire is put out first. In the Fallen City it is as loud as any building site and rests as long as everybody holds on. A storehouse would keep its contents.
- **Demolishing** gives back half of both grades, also in the middle of a conversion. The road fire takes improved buildings only when nothing else is left.
- **The name:** once it is finished, it gets a sign: the name of the latest of the dead who does not have one yet (`Town::owed`, those who left of their own will do not count), otherwise the name of whoever built the most of it, otherwise of whoever has been on board the longest. Nobody gets a second one while somebody has none. All events that name a building carry it (`BuildingImproved`, `BuildingLost` …): “Lowell’s Longhouse”.

## Sites and harvest

- 220 to 380 units apart, the kind weighted by how rich the stretch is. The land decides which site yields a good and how far apart the sites are (`LandSpec::sites`, `gap`), the kind of site decides amount, carrying load and time per piece (`SITES` in `tuning.rs`). A grove gives 30 to 46 wood, berries 30 to 48 food, rock 12 to 24 stone, herbs 8 to 16. Three gatherers manage about half of that in passing, so a second lift and a rest in the right place pay off.
- **A new kind of site** needs: `SiteKind` in `api.rs`, at the very end, a row in `SITES` (good, amount, carrying load, time per piece) and a place in `sites` of the land where it yields this good. Without that place it is never put down. Stores, shortage and the wood at the start ask for the good, not for the kind. The compiler and the type check (bots, interface) report the rest, only not the picture in `web/src/world/life/sites.ts`.
- When the player marks a site, free gatherers set out as soon as it is within reach of their lift and they can make it back. While the beast rests, lies or grazes, it counts as standing, until six seconds before it walks on by itself. First they go where something lies that is short (less than 20 wood, food for less than 90 seconds), otherwise they split up. For what is short, people without a job help as well, as long as fewer than three are on the way to a site. From the first word of an attack or from the first howl on, nobody climbs down anymore, and whoever is down there comes home on their own. The same applies when the Frost needs less than six seconds to reach the tail (`FROST_KEEPS`). It only goes on once no hound is hunting anymore and nobody who attacks on foot is closer than 450 units from behind or still ahead of the beast. Attackers who are blind (`FoeSpec::blind`) only stop those who break wood or stone: berries and herbs are still picked. When the stores are 85% full, the last room is kept for whatever there is less than half of. `SiteInfo::hindrance` says why nobody goes, and if no gatherer is free, `SiteInfo::absent` names each of them with their reason.
- As a marked site comes closer, the gatherers already collect at the rope. They go down as soon as it lies at most 340 units ahead of the rope. If something is left and there is time, they go a second time: whoever slows down or rests harvests more.
- The round: down the rope (3 s), walk over, harvest until the hands are full (5 to 6 s), back to a lift that can be reached, up (4 s), carry it to the nearest store. Carrying load: wood 5, stone 3, food 6, herbs 4. At the rope somebody starts climbing every 0.9 seconds.
- Running down below is 46 units/s, 38 with a load, only 24 once out of breath after 25 seconds.
- They turn back when they can still catch up with the rope in 6.5 seconds at the current speed. Speeding up after that is the danger.
- More than 130 units behind the last lift and no catching up in sight: a warning. More than 420 behind the tail or in the Frost: lost.
- 380 units behind the middle of the beast, a site is gone for good. Until then it is worth stopping for it.
- The horn calls everybody back and takes the marks off all sites up to 620 units ahead, so that nobody climbs straight down again. The gatherers come on their own when the way gets tight and when hounds or attackers are reported. Afterward they go back to the marked sites, after the horn they do not.
- Travelers (1 to 3) camp by the road where you can see them, and wave. If they are marked, they walk to the rope and climb up, also to a beast that is resting, but only as many as there are free beds. Up there they belong. You can also call them while the tent for them is still being built: they wait for it, and `SiteInfo::bed` says how much longer. If no bed is free and none is being built, they stay behind, and the game says so, once per stretch. `PeopleHud::next_bed` names the next step: a Tent, improving a Tent or a House, a High Deck, a House in place of a Tent, or that something has to make way first.

## People

- **Fed:** a meal of 3 food every good two minutes at the hearth or the Cookhouse, one from the warm Cookhouse lasts three minutes. Below 25% eating comes before everything except fighting, also before sleep and the way to the rope. The last meals belong to those below 25% and to the wounded. Without food they starve, after about 100 seconds on an empty stomach somebody dies. With empty stores even the hungry still go gathering. The worries tell these apart: the food will not last another 90 seconds (`FoodLow`), the stores are empty (`NoFood`), somebody is hungry (`PeopleHungry`), somebody is starving (`Starving`).
- **Rested:** after about 5 minutes of work they sleep for 30 seconds, without a bed they sleep by the fire and less well. Whoever has nothing to do right now lies down earlier.
- **Spirit:** rises with warm food, a bed and good news, drops with hunger, tiredness, cold, having no roof, shaking and losses. Tired and disheartened people walk and work up to 40% slower. At zero somebody gives up, climbs down and walks away.
- **Losses come one at a time**, at least 20 seconds apart, so that rescue stays possible.
- **Nobody jumps:** every change of place is walked, climbed or fallen, a test checks that tick by tick. From one High Deck to another the way goes over the back if the boards are not connected. Tests in random towns and every bot game (`bots/sound.rs`) check that everybody arrives and nobody starves next to full stores.
- **Free time:** strolling (to wherever there is room), sitting by the fire, chatting in pairs, waving to travelers, cheering after a granted wish or an arrival. When the Wyrm is dead, the town runs to the neck, stares for a good six seconds and then cheers all at once, unless something is burning or one of ours has just died.

## The Red Way

The rules are in `red.rs`, the effects of the stages are wherever the rule concerned is (search for `stage()`).

| Deed | At once | Price | Red | Pause |
| --- | --- | --- | --- | --- |
| `bleed` | up to 24 food, as far as there is room | 8% health, a wound that bleeds for two minutes (another 1.2%) | +66 | 80 s |
| `goad` | 1.5 times the speed for 20 s, however tired; the beast gets up and does not graze. A rest ends it | 4% health, with no strength at all a good 24%: then it runs at the cost of its life | +35 | 70 s |
| `offer` | see below | one person | +120 | 100 s |

- No deed works without a finished altar. A deed can kill the beast.
- **Fresh wounds:** whoever lets blood while a wound is open gets only 65% of the food for each open wound and costs the beast 1.3 times as much (at most two count). `DeedsHud` names what it gives and takes right now. With an open wound the mood never rises above 56%: a scratch washes nothing off.
- **Offering a life:** the chosen one (otherwise the one with the lowest spirit) walks to the altar, kneels for three seconds, then it is done. `calm`: anger zero and no new anger for 90 seconds. `warmth`: the Frost falls back 700 units. `flesh`: +25% health and satiety. If the altar disappears or the chosen one falls off, it is broken off, and there is no pause. The last one is never given.
- **Cruelty** (`MoodCause::Cruelty`) pushes the mood down, as far as −34%, and fades over about four minutes. Whoever stabs often lives on the edge of the next shake.
- **Stages** begin at 195, 500 and 800 and end 60 below that. Per stretch the beast rises by at most one, and a stage it has reached lasts at least until the end of that stretch: the Red Way takes up the journey. Before the last one it walks crimson for at least one whole stretch. Whoever lets blood as often as possible is stained on stretch 2, crimson around the fifth and the Red Colossus around the seventh, one in four only at the gate or not at all.
- **Red** drops by 24 permille per minute, but only from two minutes after the last deed and only while the beast is fed (45%), rested (35%) and cared for (scratched or brushed within the last half minute).
- **Stage 1:** hounds follow the beast. People work 10% faster. A scratch helps half as much, and the beast heals by itself only half as fast.
- **Stage 2:** 3% faster. Plants fill it half as much, a trampled hound 6%. It no longer heals by itself, shaking does 40% more damage. Offerings sadden the others only half as much.
- **Stage 3:** 8% faster. Tiredness and cold only work at a quarter of their force. Keepers no longer dare to come near, travelers kneel by the road and do not come aboard. About every 95 seconds it wants a life and waits 25 seconds (`demand`). While somebody is fighting between the houses or the light is taking The Dry, and for three seconds after that, it asks for nothing new (`CRAVING_WAITS`). While it bristles or shakes itself, this deadline stands still. Every foe it tramples puts it off for 20 seconds longer: whoever drives foes under its hooves gives up fewer friends. If nobody gives it one, it takes somebody itself: first whoever is on the ground in front of its mouth, otherwise whoever is farthest forward out in the open. After that nothing makes it angry for six seconds, so that the name can be said. Somebody who is already on the way to the altar stops the deadline.
- **Attackers** fear it and therefore come in greater numbers: per stage the danger is 20, 40 and 65% greater, and even a small town draws them (at least 20, 50 and 90% of what a big one draws). From stage 2 on, the small ones stop and stare for up to two seconds when they first see it, and they lose heart a little earlier. If they run only for that reason, `FoesFlee::dread` says so: “They see what we have made of it, and run.”
- Whoever arrives at stage 3 reaches the other ending (`ArrivedRed`).

## Pale Hounds and stomping

- **When:** the time until the next pack (100 to 190 s) runs when the Frost is closer than 1400 units, there is a trail of blood or the beast is at stage 1 or higher. Otherwise, from the second stretch on, only every fourth tick counts, at night every second one. After two packs in a row somebody else attacks first. Like every danger they keep to the rhythm of the attacks (see there). They stay on grass and rock. Whoever walks briskly meets just under one pack per journey on average, on the Red Way two.
- **How it goes:** howling (`HoundsComing`), after 5 seconds 4 to 7 hounds are on the road 800 units behind the beast, at a steady pace they are there a good 30 seconds later, with the beast standing after 20. `HoundsHud::coming` counts from the first sound to the first bite. Once they are gone and no attack threatens, everybody puts their weapons away. They flee when half of them are dead, 40 seconds after arriving, if they do not catch up with the beast within 90 seconds, or from a fire on the road. Closer than 500 units to the gate (`GATE_LAST_HOWL`) no pack howls anymore: it needs some 770 to be at our legs, and the journey ends 590 behind the gate.
- **Legs:** the pack attacks in waves. All of them run in at once, leap, bite (0.9% health each) and gather again under the belly, out of reach of a stomp. None of them gets under the hooves by itself: without an answer this goes on until the end.
- **People on the ground** come first, and with them no hound waits for the others. Whoever is bitten drops the load and runs. The second bite kills. Whoever has less than 60% health does not go down again. From the first howl on nobody climbs down anymore, and whoever is down runs to the rope on their own. Hounds do not climb ropes.
- **Travelers by the road** are prey, too, if their camp is closer than 330 units to the beast. The first bite throws them down, three seconds later the second one kills: time for a stomp or the rope. If nobody comes to help, `TravellersTorn` says who had been waiting there, and the town mourns.
- **The calf** is easier to bite than the colossus: if one walks along, every second hound goes for it.
- **Stomping** (`stomp`): the beast stops, 0.5 seconds later the front hooves come down and crush everything between 50 and 190 units ahead of the middle. It costs 2.5% strength, with 8 seconds pause. Our own people there are only knocked over. Two at once make the town cheer. `HoundsHud::in_reach` counts whom a blow would hit now.

## Attacks

The rules are in `raids.rs` (who comes when), `foes.rs` and `wyrm.rs` (what they do), `defense.rs` (what the people do), `blows.rs` (what the beast does), `battle.rs` (projectiles, hits, loot). What sets the kinds apart is in one row of `tuning/foes.rs` per kind, who attacks a land is in `LandSpec::raiders`.

- **When:** stretch 1 of the first journey is peaceful, on the second there is always an attack. After that about every eighth stretch stays quiet, from the fifth to the seventh there are sometimes two. Something is always waiting before the gate: on the last stretch a big one leads the attack. It is planned so early that there are still 1500 units left to the gate (`GATE_IN_TIME`). From there on it no longer waits until we have caught our breath, only for another fight to end, and closer than 850 (`GATE_LAST_CALL`) nobody is announced anymore. In the Sporewood these are 1900 and 1500, for the Wyrm 1250, because the wood calls before the gate and the Hosts want some time with us before that (`gate_for_fights`). Before this rule it sometimes happened that the earth shook or a cart rolled up, and we were already in the valley. Where the Wyrm waits, nobody else comes. There are lands the clan does not go into (`Raiders::roams`): whoever is chasing us turns back at their border (`ClanStaysBehind`), even an announced attack is called off, and the danger of the stretch belongs to those who live there.
- **Rhythm:** after every danger, hounds included, there are 60 seconds of calm, on the last two stretches 35. Nothing new begins while an encounter is near, nor for 15 to 45 seconds after it. While the beast lies exhausted or stands in the Frost, nothing is announced either, and afterward it has the same calm as after a fight.
- **Announcement:** 20 to 25 seconds before the first of them reach the beast (`RaidComing`). You see them on the road before that. From then on `RaidHud::ticks` measures their distance in time, calculated at a steady pace: whoever hurries sees the clock stand still, whoever rests sees it run twice as fast, but it never jumps. Only a fire on the road sets it back, because they all have to wait in front of it.
- **Scouts:** in three out of four journeys the first attack is only a scout of the clan (`RaidHud::scout`). He is nimble, steals and runs. If he gets away, the next attack is a quarter stronger.
- **How hard:** every stretch has a budget of danger (13, 30, 62, 112, 172, 246, 284), every kind a price (Reaver 4, archer 3, crow 1, Butcher 9, troll 10, war cart 12). A town of 8 people draws only 45% of it, one of 16 all of it: where there is little to take, few come. First a leader is bought, never the same kind twice in a row, and with the rest its escort. There are never fewer than three, from the sixth stretch on four. More than twelve on foot get in each other’s way: what is left over buys a cart and more Butchers. Leader, band, this extra purchase and the chance of coming from the front (35%) are listed per land in `tuning/lands.rs`.
- **Groups:** Reavers and archers come in up to three groups, from behind 4.5 to 7.5 seconds apart, from the front 7.5 to 11. No blow hits all of them, you have to pick the moment.
- **Two waves:** on the last two stretches an attack of at least seven comes in two waves, first the leader with half the band, after 28 to 38 seconds the rest (`MoreComing`). If the first wave is beaten sooner, the others are there after four seconds. They bring fresh courage with them: the count starts over.
- **Order:** the same one never leads an attack twice in a row. If no band has come by the fourth stretch (a scout does not count, archers on their own do not either), somebody is sure to attack there.
- **End:** when only two fifths of them are left, they lose heart, if their leader has fallen, already at two thirds. Crows do not count here: their flying off takes nobody’s courage away. And nobody runs before they have all seen the beast and the leader has struck, shot or thrown twice. After 70 seconds they have had enough, with a leader who has not fought yet after 140. In a town without a single post for guards or archers there is little to fear: from the fourth stretch on they hold out there until only one in eight is left. If nobody was lost, the town is proud and celebrates.
- **Stragglers:** whoever stands in front of a fire on the road for ten seconds, or lies more than 385 units behind without getting closer, gives up. Whoever has lost us once has to be back within that time. Only behind a leader who has not fought yet do they all hold out. A scout who turns back like this has seen nothing and has nothing to tell.
- **Counting:** `WarHud` tells apart who is between the houses, who is hanging on a rope, who is down at the beast and who is still too far away to be seen or hit.
- **Loot:** the slain often have something on them (Reavers 5 pieces in 28% of cases, big ones always 8 to 12), food first as long as the town has too little. Stolen goods come back if the thief can still be caught.

| Kind | Health | Behavior |
| --- | --- | --- |
| Reaver | 3 | runs 39 units/s, throws his hook near a storehouse or a weakly guarded spot, climbs up in 5.5 seconds. Up there he goes for people (45%), steals 14 pieces (25%) or lays up to three fires (30%). If everybody hides, he sets fire to whatever is there. One who has struck somebody dead leaves again in two out of five cases, on the first three stretches almost always: the first attacks are a warning |
| Archer | 2 | stays 265 to 320 units behind or 345 to 400 ahead of the beast, eight arrows in the quiver. When the beast hurries he can barely keep up and hits nothing |
| Butcher | 14 | walks beside the front legs and hacks 2.4% health off with every blow. Hitting him with the horns throws him back and takes 6 health from him, the fall included: he gets up again, and it still takes two stomps then |
| War cart | 16 | up to two harpoons. Each chain slows the beast by 22% until two free hands knock it off in 4.5 seconds or hurrying tears it apart in 15. `CartHud` says which of that is happening right now and how much hurrying is still missing (`tears_in`), and `BeastHud::haste` how long the strength lasts for it |
| Crow | 1 | pecks at people or stores four times, then flies away |
| Troll | 12 | stands by the road in the High Fells, never anywhere else, and throws a boulder every five seconds, preferably at whatever is high and wide. 20 food overboard at once, and it sits down and eats. It lives there and never runs away |
| Hushed | 2 | only in the Fallen City, see there. Blind, climbs up in four seconds without a hook, goes to whoever makes noise, otherwise to whoever is nearest, one blow takes 40% health |
| Ringer | 12 | stands by the road in the Fallen City and sleeps. Awake, he rings, but he never strikes |

**Those who live by the road** (`FoeSpec::dwells`, troll and Ringer) do not come to the beast, they are already there: the troll 1120 units ahead of the place where it is announced (`DWELLS_AHEAD`), the Ringer at a fixed place on the stretch. The troll only leads an attack if this spot lies in its land, even while the beast is still in the land before. Nobody stands beyond a fork that has not been decided yet. Whoever hurries reaches them sooner, and the clock of the attack takes that into account.

**A new enemy** needs:

1. `FoeKind` in `api.rs`, at the very end, and a row in `FOES` (`tuning/foes.rs`). It does not compile without an answer for every field: whether it leads, comes in the band, in a swarm or alone, what horns, roar, bow and ballista do to it, how fast it is, where it fights from and whether it is blind.
2. Its behavior in `foes.rs` (a branch in `phase_foes`) and its place at the beast in `send_in` (`raids.rs`). The compiler demands both.
3. A place in `leaders`, `band` or `reserve` of its land (`tuning/lands.rs`), otherwise it never comes. An encounter calls it with `Threat::Band(Art, Anteil)`.
4. By hand: `View::hunted` and `strike` of the bots (`crates/cli/src/player`), `tests/pilot/war.rs`, plus picture and texts ([etappen.md](etappen.md)).

Scouts, the one who comes back and the defectors are always Reavers: they belong to the clan, not to the land.

`Placement::weak_spots` says where they like to come up (near the hearth and the storehouses, less near guardhouses). While you place a post, hooks on ropes hang in the fur there (`reach.ts`).

**Carrion Wyrm** (60 health), once per journey on stretch 5, 6 or 7. If something gets in the way, it waits on the next one. While it is there, the beast cannot get past, but it catches its breath. How it goes: quaking, breaking out, swaying (2.5 to 4.5 s), rearing back (3 s), strike. After two strikes it digs under the feet and rams the belly, then it all starts over. It strikes at the neck (5% health) or at the foremost person and building.

- A Horn Toss while it rears back takes 18 from it and makes it stagger, at any other time only 3. `WyrmHud::toss_now` says how much longer a command still hits.
- A Stomp while it is under the hooves takes 14 from it, a kick from lying down 7. `stomp_now` holds exactly as long as a command hits it, `stomp_soon` says beforehand when the time comes. Bolts take 5, arrows 1.
- As long as it blocks the way, the Frost creeps at only a third of its speed: the Wyrm is meant to win, not the ice. The Frost shies back from its hot blood by 20 seconds (`FrostShies::blood`).
- Once defeated, it leaves the beast fed and strong (35% each). Whoever does nothing is rid of it after six strikes, but without a reward (`WyrmLeaves`).

## Blows of the beast

| Command | Effect | Price | Pause |
| --- | --- | --- | --- |
| `Stomp` | 7 damage to everybody around the front hooves (50 to 190) | 2.5% strength | 8 s |
| `Toss` | 8 damage to the four foremost in front of the head (225 to 430), those of human size go flying. A Butcher is too heavy for that: 4 | 2% strength | 20 s |
| `Roar` | Crows flee, attackers and hounds within 620 stand frozen for 4 seconds. It only ends what is already wavering: when at most 15 more points are left than would make them run by themselves | 2.5% mood | 40 s |
| `Stomp`, exhausted | a kick from where it lies: 4 damage, only to those right at the front legs (66 to 150) | 1.5% health | 12 s |
| `Roar`, exhausted | hoarse: the same within 310 | 1.5% health | 60 s |
| `ShakeOff` | throws off 40% of the climbers and 20% of the foes between the houses. It harms the town like 80% of a shake in anger, three tenths of that when everybody holds on | 5% strength, 7% mood | 60 s |

**A blow keeps its promise:** `BlowsHud` counts whom a command would hit now, and exactly those are hit, even if they move on while it winds up. Every blow takes the edge off an attack, none ends it on its own. An exhausted beast has no strength left, but it is not defenseless: it kicks and roars from where it lies, at the cost of its health, only never with the last bit of it. It refuses the Horn Toss and shaking off. A bristling one still stomps and gets rid of 13% of its anger that way, everything else it refuses. Otherwise it can always roar. `BlowsHud::refused` says which blows it is refusing right now.

## Defense

- **Guards** patrol the back, even if their house stands on a High Deck, and meet climbers at the edge, first those next to a Nest: archers have no shields. A shield stops 65% of every blow.
- **To arms!** (`Arms`) calls everybody who can leave what they do: free hands, gatherers, gardeners, cooks and keepers. Only whoever stands at a weapon, drums or keeps watch stays there (`armed`). Until 30 December 2026 it was only free hands and gatherers, and so every post in a garden or a kitchen cost the town a defender. They hit a quarter as often as guards, and more slowly: they hold things up until guards and archers are there. Once the attack is over, they put their weapons away by themselves.
- Everybody else goes on working until a foe is within 75 units, and then hides. Whoever has nothing to do already takes cover when archers are standing below. Whoever is attacked fights back.
- **Archers** shoot at climbers first, then at enemy archers. Arrows are aimed ahead of the target and can miss: 62% hit, against running Reavers 38, against hounds and the scout 20. The ballista saves its bolts for the big ones.
- **The Pitch Kettle** pours as soon as its pitch is hot and somebody within reach is more than halfway up the flank, on everybody there at once (3 damage). Nobody can see from below where pitch is boiling: climbers do not avoid it.
- **Nobody fights asleep:** guards and archers wake up when a danger is announced, and from then on only eat when they have to.
- When Reavers or the Wyrm are down there and closer than 220 units, nobody climbs down anymore. Whoever is already down has to be called: Reavers go for anyone they see within 330 units, and on the open road a blow hits 1.7 times as hard.

## Wounds, death, fire

- **Health:** below 60% somebody limps and works up to 45% slower, below 30% they go down and drag themselves to bed, unless they are starving: then they eat first. In bed they heal in about a minute far enough to get up (72%), by the fire in twice the time. A keeper with a herb gives 34% in one go. Hunger wears people down as far as 42%. A fall from the back costs 14 to 33%, a hound bite 52%.
- **The dead** stay where they fell. Free hands wrap them, carry them to the rope and let them down, and a cairn stays by the road. There must be no fighting among the houses for that. Dead attackers go overboard.
- **Mourning:** whoever finishes a chat and has nobody yet finds a friend. If that friend dies, they lose a quarter of their spirit, kneel by the body and mourn for two minutes.
- **Unburied:** after a minute two crows come, and everybody’s spirit drops by 9% per dead body.
- **Fire** that nobody puts out grows to its full height in a good half minute, much faster with a lot of wood in the stores, slower in the cold. From 42% everybody has to get out, from 55% it jumps to neighbors within 12 units, also to the deck above. Up to four free hands put it out, but whoever has nothing left in their stomach eats first. The hearth chars, but never burns down.
- **Book of Names** (`Record::book`): everybody who came along, with their last job, stretch and way of dying.

## The Gray Fever

The rules are in `illness.rs`, the numbers in `tuning/illness.rs`. It is a value of its own on a person (`Resident.ill`, 0 to 100%) and never a wound: the sick do not bleed and do not count as wounded. Only at its height does it eat away at their health.

- **Where from:** a camp in which somebody coughs (from stretch 3 on, just under every third camp with several people, then none for two stretches), the medicine from the Physician’s Cart, or dead who lie on the back for more than a minute. By itself it breaks out at most once in two stretches, never on the first two, never in the last minute before a border, in a fight, while the beast is bucking or as long as somebody is listening for us (`fever_may_begin`).
- **You know beforehand:** `SiteInfo::ill` names the one who coughs before you call, they sit apart from the others. Whoever takes these people aboard gets hands and the fever.
- **Course:** whoever catches it does not know it for about 80 seconds, but already passes it on. From 20% they cough, and everybody knows (`FellIll`, with whoever they have it from). On their feet it rises to 100% in a good two minutes, from 60% one lies down, in a fight only from 85%. For somebody who lies there alone it goes on rising half as fast, and at 100% their health lasts for just under two more minutes. The sick work up to 40% slower and do not climb down.
- **Contagion:** under one roof or closer than 16 units on the same level, 1.5% per second and sick person, 2% while nursing. It rests during an attack and while the beast is bucking. The dice are only rolled when a sick person really is next to a healthy one. Whoever gets well is immune until the border after next.
- **Nobody gets well alone.** What helps:

| Help | does | costs |
| --- | --- | --- |
| Somebody sits by the bed (`Act::Watch`) | The fever drops slowly. The closest friend comes on their own, with a bad fever even away from work | They breathe the same air |
| Herbs | A keeper already goes at the first cough: there one herb is enough, at 60% it takes three | Herbs and time that the beast goes without. If its anger grows, the beast comes first |
| Yellow rag (`Isolate`) on a Tent, Cabin, House or Longhouse | Whoever coughs moves in and infects nobody anymore. The fever burns out in two and a half minutes, but keeps rising until then: from about 88% the rag comes too late, then only herbs save them | The healthy ones from the house have no bed, one of us has to sit before the door, and no traveler climbs up (`Hindrance::Rag`) |
| Infirmary | three beds, the fever does not rise there and is over after a hundred seconds | the improvement and a keeper who is missing from the beast |

- **The advice** names exactly one house: as many of the sick as possible get a bed, as few of the healthy as possible lose one (`best_for_rag`). Once there are enough beds apart, it names none anymore. When the last one is well, all rags come down by themselves (`FeverOver`).
- **`FeverHud::more`** counts who will start to cough within the next minute. That is read off, not estimated.
- **Whoever goes alone:** if somebody lies there with more than 80%, little spirit and no help, they fold their blanket (`BlanketFolded`). Twenty seconds later they climb down, if nobody helps them by then, so that nobody else catches it. One and a half stretches on they stand by the road, well, and come along again, or a cairn lies there with our blanket, one as often as the other (`MetAgain`).
- **`lazar_house`** only stands by the road if somebody of ours is coughing. Whoever stays with the sister is out of the game, every second one follows in spring (`CameInSpring`, only at the end). If you take her along, everybody under the rag and in the Infirmary gets well twice as fast, and she herself never falls ill.

## Road, Frost, end

- 8 stretches. All numbers of a land are in its row of `LANDS` (`tuning/lands.rs`), the rules ask for properties, never for the name. Meadowlands 2800 to 3900 units, flat. High Fells 1600 to 2250, steep (20 to 40% more use of strength), no grass, little to eat, a lot of stone and herbs, and trolls: hard but short. The Fallen City 1800 to 2600, up to 15% steep, a lot of stone, beams, some food, little grass and always travelers. The first is always Meadowlands with an easy start. The seed picks one of six (`OPENINGS`): different stores, different richness, a different order of wood, berries and the first travelers.
- In the first two stretches the town grows, so there the next grove is never more than 1400 units behind a grove, across the fork as well. Whoever marks what is there hardly ever spends a minute without wood and without a building site.
- At every fork there are two ways through two different lands: never the one you are in and never the one before, so that three stretches in a row are three lands (`lands_ahead` in `route.rs`). If that leaves fewer than two, the previous one may come up again first, then your own. So of six lands four remain, and two of those are drawn. `ForkOption::catch` says what awaits our town there. At the first fork there are only lands with `early`: there the town is still growing and needs wood. The time at a steady pace (`ForkOption::ticks`), the slope, the grass (`grass`), what the land is known for (`known`) and what you can see from afar (`signs`) are always shown, but the signs only if they do not hold for both ways: smoke means travelers, crows a quarter more danger in attacks, calm 30% less, and into some lands no hounds follow us. Only a manned Lookout knows the exact yield.
- The fork comes into sight 500 units earlier than a site. It is decided when the mouth reaches the signpost (340 units ahead of the middle of the beast), then the sites beyond it become visible, too. Without a choice a hungry beast goes to the grass, a tired one goes around the steep way, and otherwise it takes the short way.
- Sites are spread according to how rich the stretch is (0 to 3 per raw material, the Lookout shows that), without long runs. On four out of five stretches travelers camp, one to three times (`LandSpec::travellers`, `camps`).
- **Frost:** starts 2400 units behind the tail, 14.5 units/s, 1 faster every good four minutes. What it loses while the Wyrm blocks the way it makes up like this in the last third. One number counts everywhere, the **lead** (`FrostHud::lead`): how long it would take to reach the tail if the beast stood still, at the start a good three minutes. `trend` says, averaged over a few seconds, whether it is gaining. What encounters and an offering change about the Frost is also given in this time. Below 45 seconds the warning comes, and the picture turns wintry (`winter`). From 33 seconds on the cold bites: hunger and tiredness rise, from 30% cold the gardens rest, and the beast suffers. Once the Frost is there, the beast dies in about two and a half minutes, and every 20 seconds somebody freezes to death. It does not roll any farther than under the beast: by hurrying you get out again.
- **Burning the road** (`burn_road`): wood buys lead. 25 wood the first time, 6 more for every further time on this journey (the Frost gets used to it, only in the valley does it start over), then 90 seconds of waiting. It used to be that the first price applied again at every border: then it was always right to set a fire just beyond it, even without need. The embers come from the hearth, and it never goes out: it works at any time, also in a fight, while standing and while the beast lies exhausted. A wall of fire stands behind the tail for 20 seconds (middle at −295, 65 to both sides) and is left behind on the road. Within four seconds the Frost shies back by 25 seconds of lead and comes on again from there. Hounds coming from behind turn back before the fire; if the whole pack finds the road burning, it gives up. Attackers on the ground wait in front of it until it has burned down, and the countdown takes that into account. If nobody big leads them, they give up after ten seconds. Whoever stands in it takes 3 damage every second: archers behind the tail, a war cart on its chain. It does not help against anything that is in front, on ropes, on board or already at the legs. Our own people know the way past it. **Without wood** the good chair burns first, if one stands by the fire (`BurnHud::chair`). After that a building can go into the fire, but only in real need: when the beast lies exhausted or the lead is below 45 seconds. It hits whatever stands nearest to the tail and can be spared, never the hearth, a Rope Lift, the altar or a High Deck that carries something. Everybody gets out, but whoever lived there has no bed anymore, and the town mourns. A house burns like the wood that is in it (`BURN_TIMBER`, `BurnFuel`). If that is less than the fire costs now, the Frost only shies back by that share, and the wall only stands that long, at least six seconds: a Tent at the first fire gives 10 instead of 25 seconds of lead and 8 instead of 20 seconds of fire. So attackers do not give up in front of it, because they only do that after ten. Both test players had noticed before that a throwaway tent at the tail brought twice as much as its wood and ended the strongest attack of the journey. The command has to name the number from `BurnHud::fuel`, so that nobody burns their house by mistake; if there is enough wood by then, the house stays. `BurntForRoad` says which one it was, and it does not count as lost. So that this is rarely needed, repairs leave the wood for the next fire untouched as long as the lead is below a minute and a half. `DeedsHud::burn` names price, waiting time, gain, a hindrance and how many pursuers a fire would hold up now (`holds`), the head of the picture names place and time left (`RoadFire`, `RoadFireX`).
- **The valley begins at the gate:** on the last stretch the land ends 590 units before the end (`Leg::land_ends`). Beyond that no wood calls, no water stands and no sun burns, not even when we journey on from there.
- **Points** (`Outcome::tally`) go to every journey, a lost one, too: 25 per stretch, 40 per living person, 10 per answered encounter, 5 per granted wish, 10 per attack withstood, 100 for the Wyrm. Only a journey that arrives gets these on top: the state of the beast (up to 400, half of it health), buildings (12, improved 24), stores and lead (up to 180). After journeying on, the journeys add up; leaves are given for each one on its own.
- **Arrival:** from 1050 two leaves, from 1550 three. After that you can journey on. The winter in the valley is over then (`winter` in `sim.rs`): it is morning, because the sun always shines in the valley, and night should not suddenly be there afterward. Everybody is healthy, fed and well rested, nobody is in bloom anymore, the roofs are clean, the beast has at least 90% health, and the stores hold at least 70 food, 30 wood, 10 stone and 8 herbs, as far as there is room. Eight new stretches follow with 5200 units of lead, and each time the Frost is 11% faster and the danger per stretch 34 greater. There is no peaceful first stretch anymore: none is calmer than the third of the first journey. It gets hard mostly because the town is full and heavy from the start.
- **Defeat:** the beast is dead or nobody is left. `Outcome::cause` says what did it: whatever took the most health from the beast in the last minute and a half (Frost, hunger, exhaustion, too much load, wounds of our own making, axes and spears, hounds).

## Sky

The rules are in `sky/`: `day.rs` (the clock), `weather.rs` (the front), `storm.rs` (gusts, sand, rain, roaring in the fog), `evening.rs` (the sleep of the beast, the evening circle), `light.rs` (the single light by the road). Every number is in `tuning/sky.rs`, what the interface needs is in `Hud.sky`.

- **The day** has 3300 ticks: morning 300, day 1800, evening 300, night 900. Every journey begins in the morning. It gets dark in the last 200 ticks of the evening and light in the last 200 of the night (`SkyHud::night`, 0 to 1000). `DayTurns` announces every change and counts the lamps at nightfall, one for every living person.
- **On the last stretch** the clock follows our way: for whoever hurries the night passes faster, and after three fifths of the distance it is day and stays so. So you always arrive in the light. `SkyHud::left` is 0 there, because nobody can say how much longer the night lasts.
- **What changes** all rules ask in one place (`climate.rs`): `climate().of(SkyPower::Aim, …)` for sight, rope, aim, fire, garden, sway, speed, strength, hunger, recovery and noise. No rule asks about night or rain. If something is added that works the same way, for example the heat of a land, it belongs in `Sim::climate`. What the sky is changing right now is in `SkyHud::effects`.
- **Every remaining time** (`begins`, `ends`, `gust`, `torn`, `circle`, `sleeps`) holds for the speed the beast is keeping right now and is calculated anew with every tick. Tests read them off and wait to see whether they are right.

### Night

- **A rest is worth 40% more at night.** If the beast does not get 25 seconds of sleep in a night (it lies, whether from tiredness or because it is told to), every step after that costs 8% more strength, for each night in a row, at most three times (`SkyHud::sleepless`). `SkyHud::sleeps` says how much it is still short tonight. One good night makes up for all of it. So whoever puts their rest into the night gains, whoever never rests at night pays more every night.
- **The people** go to bed at night as soon as they are below 60% rest. Guards, archers and scouts sleep before that, in the last 90 seconds of the day. A marked site comes first: whoever wants to harvest at night does so with tired people.
- **Sight** 900 → 630 units, with a scout 2200 → 1540, never below 620 (`READY_AHEAD`), otherwise an encounter would open unseen. What has been seen once stays seen (`Route::seen`), even if the scout sleeps or fog comes.
- **Everybody hits less well** (× 0.7), friend and foe, unless something is burning: fire gives light.
- **Attackers are torches:** `RaidHud::known` is `false`, kind and number are missing until the first are within 330 units or a scout is awake. The announcement comes as early as by day. Three you always recognize (`unmistakable`): the Wyrm because the earth quakes, the Herons by lanterns as high as masts, and the Hosts because they hum.
- **Hounds** roam twice as often at night.
- **The evening circle:** if the beast stands for 15 seconds in the evening or in the first 30 seconds of the night, nothing threatens and at most one in three is hungry (`SkyHud::circle` counts down), everybody who is free sits down by the fire: spirit +8%, mourning ends, and somebody tells a story (`EveningCircle`). First about one of the dead of whom nobody has told yet, then about a decision on the road, otherwise about how each of them came aboard. Walking past something is no story. Once a night, and while they are gathering, nobody new sets out against us.
- **A single light** stands by the road ahead in three out of four nights (`LightSeen`): a camp of travelers where there really is one, otherwise a tree full of fireflies (spirit +3%, often in the Meadowlands, rarely in the High Fells, never in the ruins) or nothing. A scout who is awake knows it beforehand, otherwise you see it from 450 units (`LightReached`). No encounter ever asks there: otherwise nobody would hear what it was.

### Weather

- **Weather is a piece of road** that comes toward us at 8 units per second: 1200 units long, soft for 150 at both ends. Whoever rests lets it pass by, whoever hurries is through it faster. At most one per stretch, never on the first and the last, never where the Wyrm waits, and never over an encounter: then it comes before or after it and is shorter. Which one comes up where is in `LandSpec::weathers`. It is decided when the way is chosen, before that the signpost shows clouds (`RoadSign::Clouds`). It can be seen from 1800 units.
- **The Frost eats the weather:** the weather’s strength drops with the cold of the Frost, for rules, picture and interface alike (`weather_power`). Once the Frost is there, nothing of the weather is left in the `Hud` either.
- **Rain** puts out every fire, makes garden plots one and a half times as fast and washes away our trail of blood. All ropes are a third slower, for attackers too, and the way back takes that into account. In the ruins all noise is half. The burning road throws the Frost back only half as far (`BurnHud::gain` names it).
- **Storm:** a gust every 14 seconds (`Gust`, `WeatherHud::gust` counts down and is silent when no more come before the end). It costs everything that stands on a High Deck 9% condition, just under two percent more with every stretch, and up to double the harder it sways, but never below 30%: a gust breaks nothing. Whoever is on a deck or on a rope sometimes falls. `Hold on!` lowers the damage to three tenths and holds for a whole storm. Whoever is starving eats anyway. As long as something else threatens or asks, the wind holds its breath. At the end `WeatherEnds` says what the storm has cost, in buildings and wood.
- **Fog:** sight 620, everybody hits half as often, the beast is 15% slower. Nobody starts a new attack. Roar tears it open for 10 seconds (`WeatherHud::torn`), hoarse for five.
- **Sandstorm** (only in the Dune Sea): sight and aim as in fog, only half as strong. Gardens rest, and whoever is on the ground loses health until they turn back.
- **Mood** suffers a little from rain, clearly from storm and sand (`MOOD_WEATHER`).
- **Storm, fog and sand keep the peace:** whoever is not on the way yet stays at home.

## The Fallen City

The rules are in `lands/ruins.rs`, the houses by the road in `lands/street.rs`, every number in `tuning/ruins.rs`. A land with a rule of its own has exactly one number of its own (`LandSpec::gauge`, `Hud.land`). Here it is **`Stir`**: how much the sleepers have heard of us, 0 to 1000 permille, zero at the border.

| Source | per second | | once | |
| --- | --- | --- | --- | --- |
| standing / slow / steady / hurry | −25 / −15 / +12 / +45 | | horn (not when it relieves the Ringer) | +250 |
| standing, and everybody holds on | −60 | | Stomp / Toss / Roar | +200 / +120 / +350 |
| drummer at work | +6 | | every shake | +600 |
| every building site where somebody is hammering | +5 | | a blow between the houses | +15 |
| every building on a High Deck while we walk (Braced Deck +0.5) | +1 | | one of ours gets hurt | +200 |
| everybody who breaks wood or stone | +1.5 | | the bell of the Ringer | +180 |
| a crimson or goaded beast | +6 | | a woken sleepwalker | +250 |

- **Thresholds:** from 400 nobody mends anything on their own anymore until it is below 300 again, orders still get done. Whoever selects a damaged house meanwhile reads why nobody comes (`Trouble::Hushed`). 700 warns (`LandWarns`, once, until it has been below 400 again), 900 urgently. At 1000 they get up. Until then the game shows at most 999, that is 99%.
- **`LandHud::lull`** says **when nobody gets up**: on the first 400 units (`Edge`), while an encounter is waiting for an answer (`Answer`: steps and hammers do not count then either, it can only get louder through a loud deed), while the Wyrm is announced or there (`Wyrm`, the number rests) and on the last 200 units (`Border`). For that long `ticks` is empty, instead of showing a zero that will not happen.
- **Sleepwalkers:** from 400 on, every 25 to 35 seconds one comes out of a door in his sleep, 400 to 720 units ahead of us, walks 160 toward us and back into the next bed. He does not count as an attack, and nobody strikes at him. If we walk beside him (110 units around the feet) at a steady pace or in a hurry for one second, if somebody breaks wood or stone beside him, or if something is as loud as a Horn Toss, he wakes up and climbs up. The others sleep on, but come after him 15 seconds later if it stays above 500. At most one at a time, never while a card is open, never when the Ringer is closer than 720. `LandHud::walker` says where he is and whether our steps would wake him.
- **The Hushed** come in groups out of the nearest doors, the first three strong, each further one bigger by one, and climb up the leg beside them. Up there they go to the loudest within 90 units (fighting before hammer before drum) and otherwise to the nearest, into a tent and into bed, too. A blow takes 40% health. When somebody collapses, they stand over them for six seconds, then go on searching. Whoever is lying makes no sound, and they pass them by until nobody else can be heard. Then they stand beside them and strike them dead, too, once they have listened for six seconds. On stretches 2 and 3 they do not do that and leave everybody a little health. On the ground they only notice whoever makes noise.
- **Being still:** if everybody holds on and the beast is standing or coming to a halt (`keeps_still`), they stand and listen, too. This can be relied on: from the key press on they hit nobody, however many they are, and none of us strikes either. As soon as the beast stands, the picture calls it holding our breath (`LandHud::still`). Below 300 they lose us, climb down and lie down again; on their way to bed nobody does anything to them. From 1000 this takes a quarter of a minute, coming to a halt included, and `LandHud::ticks` reckons with it from the key press on. While everybody holds on, no door opens, and bows, ballista and Pitch Kettle rest. Nobody lets go by themselves while the beast is standing and somebody is listening at more than 300. Whoever is starving eats even then.
- **Being loud:** as long as it is louder than 500, the next group comes every 15 seconds. Anything as loud as a scream (200) calls them at once, five seconds after the last group at the earliest. There are as many as four fifths of the danger of the stretch will buy (price 3), minus the Ringer, but never fewer than seven, that is two groups. Every one struck dead pushes spirit down by 1.5%, per stretch by 12% at most (`HushedMourned` says it once), and nobody celebrates the victory. When none are left, the city is empty (`CityEmpty`): nobody hears us anymore up to the border, and in front of the next two houses lie 44 food and 14 herbs (`Site::find`), as far as the way still reaches.
- **At the border** whoever is already climbing or is up there comes along, and searches for at most 20 seconds more until they lose us or fall. For that long `Hud.land` is there in the next land, too. On the last stretch the gate is the border: whoever is down there stops on the threshold and watches us go.
- **The Ringer** stands in every city from the third stretch on, between 45 and 70% of the way, on the belt as a bell. 900 units ahead of him `RingerSeen` says how quiet you have to be. If it is louder than 400 while he is at most 500 ahead of us, he wakes up. The first stroke comes five seconds later, then one every five, until we are 150 past, and each one counts the same (`LandHud::ringer` names the time until the next). The horn within 500 relieves him, awake or asleep. It wakes nobody, but as always it calls everybody back and takes the marks off the sites. If he is too far away and nobody is down below, the game refuses (`TooFarToHear`). Whoever gets past unnoticed gets 5% spirit (`RingerPassed`). While he sleeps or sits, neither horns nor hooves nor arrows hit him. Whoever strikes him dead gets 12 stone and loses 6% spirit. When nobody is left to wake, he sits down by himself.
- **Before the gate** he does not sleep, he listens: his limit there is 250, and every stroke calls a group, however quiet it is otherwise. Whoever stays below it reaches the goal without a fight.
- **Clan and hounds** stay outside. Whatever is waiting for the clan (informer, defectors, the King’s Horn) goes on waiting.
- **At the fork** the price is shown in time (`Catch::stops`, `ticks`): calculated from the length of the stretch, the steady pace and whatever keeps making noise in our town, that is the drum, building sites and buildings on High Decks. One halt takes back 700 and costs a quarter of a minute. `suits` means: without a single halt.
- **What remains:** the child behind the curtain wakes up after four minutes (+9% spirit), the strangers’ book stands in ours with 212 names (`Record::carried`), and `Record::passed` knows for every land whether somebody there woke up because of us, a sleepwalker too. At the border `LandLeft` says so. Whoever woke nobody gets a basket from the last window (16 food, 6 herbs) and has slept well themselves (+6% spirit, +12% strength of the beast). Otherwise it would be just as good to wake them and only then hold our breath.

**Quiet or loud:** both work, depending on the town (`colossus worth manners`, 300 worlds each). Whoever builds carefully arrives in 92 of 100 journeys when quiet and in 83 when loud. Loud saves a good 10 seconds of lead per stretch, but costs 6.6 instead of 1.6 people per journey. A town full of weapons does better loud (83 instead of 73), also because the open houses feed it. Without a single weapon, with noise somebody collapses badly wounded six times on average already on stretch 2, from stretch 4 on three or more die per crossing, and only 21 of 100 arrive. Whoever does not watch the ear and only stands still once they are up loses nobody doing so, but goes without the basket and arrives a little less often than the quiet one with every town (89, 67 and 84 instead of 92, 73 and 87).

## The Dune Sea

The rules are in `lands/desert.rs` (heat, shade, forecasts) and `lands/dry.rs` (who lies in it), every number is in `tuning/desert.rs`. The third stretch at the earliest. The one number is **`Heat`**, 0 to 1000 permille, zero at the border.

| | per second |
| --- | --- |
| in the sun: standing / slow / steady / hurry | +10 / +13 / +16 / +22 |
| in a ribcage: standing / walking | −50 / −10 |
| at night, in a sandstorm and closer than 75 seconds to the Frost, whose clouds are shade, too | −30 |

- **What it costs:** from 300 steps need more strength (up to +80%) and everybody needs more food (up to +50%), from 500 the gardens rest. A rest in the sun gives 40% of the usual strength, one in a ribcage the full amount, and by day it counts there as the sleep of the beast. All of this runs through `Sim::climate`.
- **Hurrying pays off here as long as the beast is strong:** the sand is hard. Above half strength hurrying costs only 35% of the strength it costs elsewhere, so over a distance little more than a steady pace, and a seventh less heat, because the beast is in the shade sooner. Below that the beast sinks in with every step, and hurrying costs two and a half times as much (`DUNES_HASTE`, `HASTE_NEEDS`; `BeastHud::haste` reckons with both). On top of that nobody can climb down, the beast gets hungry and sullen, and in the shade The Dry hear it.
- **Thresholds:** 600 warns. From 700 somebody who is outside drops after three seconds and then every twelve (`Fainted`), first whoever is working on the ground, then whoever is working up top, then anybody: 35% health, two carry them to bed (`send_bearers`). From 800 nobody climbs down anymore (`Hindrance::Heat`). At 1000 the beast lies down where it stands (`BeastSinks`), and for ten seconds no command helps. After that it goes on at 850. This is no endless loop: even from the worst position it reaches the next shade. Whoever comes into the first dunes in the morning, walks on at a steady pace and never rests goes above 700 on every stretch and loses somebody to the sun.
- **Three ribcages** per stretch, 240 wide, with 350 to 560 units of sun between them, are on the route as `MarkKind::Ribs`. One is always free, the first or the last, never the middle one. In the others lie **The Dry**, at least four, more in the second group than in the first. How many there are you know 620 units ahead, or from the Lookout. Archers hit half as often in a ribcage.
- **The Dry by day:** they lie under their mounds (`FoeAct::Lie`) until the beast has stood beside them for five seconds or somebody works at a site closer than 100 units. If the beast runs, they hear it already 200 units before the shade (`DRY_HEARS_HOOVES`), stand in the way and cling to its legs. While they do, it only gets ahead at the slow pace. Whoever then still drops into a steady pace gets past them. `LandHud::stirs` counts the five seconds, `SiteHud::wakes` names at the site how many would get up (`None`: nobody knows that yet). On the road they are slower (1.6) than the steady pace (2.0): whoever walks is never boarded, whoever stands or dawdles is. Up top they drink 10 food at the stores and then look for whoever is asleep. They do not take a step out of the shade. If they lose us, they lie down again.
- **The light** is worked out by each of them for their own spot in the world, so the edge of it moves across the town from head to tail by itself. Whoever gets into it stands rigid and crumbles after three seconds, whoever has drunk after fifteen. A Stomp beforehand hits whoever lies under the hooves, and wakes the rest.
- **Night turns everything around:** steps cost 30% of the strength, everybody eats half as much, and it is cold (200, never more than the gardens can take, and never with the picture of the Frost). But at nightfall whatever still lies on the stretch gets up (`NightRaises`), the smallest group first, the next one every 24 seconds, from the front as well as from behind. As long as somebody is on the way (`LandHud::tonight`), the beast does not close an eye: a rest gives only a fifth. Whoever has cleared all the ribcages by day sleeps undisturbed and hears a story by the fire. The clan stays by its fires at night and comes in the morning.
- **Morning** sweeps them all away at once (`LightSweeps`, `Head.Dawn`), in the shade too, and also those who have drunk.
- **Forecasts:** `LandHud::shade` names the next shade, the time to get there and the heat on arrival, `border` the same for the end of the dunes, `out` the time until you are out, all at the chosen speed. `cools` says how much longer you have to stand, `light` when it gets light. If the strength only lasts as far as an occupied shade, that is listed among the worries beforehand (`AlertCode::Trapped`). If it does not even last that far, `ShadeHud::rest` says how long the beast has to rest here: even in the sun that is better than falling down. Walking slowly never helps more than such a rest, because it only gets hotter that way. How much longer an exhausted beast will lie (`BeastHud::motion_left`) takes dusk, night and morning into account (`climate_in`). At the fork you see halts, time and the gain, calculated with the strength the beast has now: if it would have less than a fifth left over there, `Catch::rest` names the rest it needs beforehand. The Frost goes around the dunes and loses 520 units once (`LandSpec::delay`). For every number a test plays through whether it is right, for every piece of advice whether its opposite is more expensive.
- **Mirages** (`Site::mirage`), one to two per stretch, shimmer. A scout, coming within 300 units or dusk dissolves them. Whoever goes down brings back sand after four seconds (−2% spirit).
- **Sandstorm**, but never over the first dunes of a journey, so that everybody gets to know the sun: no heat and no hits from afar, but whoever is on the ground loses health. Afterward a new wreck with 16 wood lies by the road (`StormBares`).
- **Clan:** it only comes from behind, with three tenths of the danger of the stretch (`Raiders::roaming`), 70% archers, from the fifth stretch on with a war cart. The rest lies in the shade. Never both at once. Before the gate the cart leads by day, at night The Dry come. Hounds do not go in.
- **Names:** `tales/dunes.rs` knows whom we have buried and who was closest to them. Whoever goes out and does not come back is in the book with `Loss::Stayed`, and with whom. Whoever’s name gets sold is called “Somebody” everywhere, and the book has `Named::sold`.

**In a hurry, calmly or by night:** all three ways get you equally far, depending on the town (`colossus worth dunes 200`, 1185 border crossings, each played to the end four times in each way): 1321 points in a hurry, 1318 calmly, 1320 by night, with 78 of 100 arriving each time. Whoever has guards and at least ten people does best to rest in every shade (1386 points against 1372 in a hurry and 1382 by night). Hurrying is the best choice without weapons (1271 against 1240 and 1254) and with full stores. Here it means: run as long as the beast has more than half its strength, pass occupied shade at a steady pace, and below that rest like everybody else. Whoever also drives a tired beast does not get far that way: the racer now arrives in 43 of 100 games, without this limit it was 61. On average whoever switches according to the situation does best (1330).

## The Sporewood

The rules are in `lands/fungal.rs` (caps, bloom, edge of the wood) and `lands/hosts.rs` (who comes to fetch us), the places by the road in `tales/wood.rs`, every number in `tuning/fungal.rs`. The one number is **`Bloom`**: this many of us are in bloom (`value`), this many can hold somebody (`limit`). Nothing hurts here. Happiness is the sickness.

- **Caps on our roofs** (`Building.cap`): every roof sprouts on average every 80 seconds while the beast is walking, and every 33 while it is standing. Resting is sowing. After 18 seconds the cap is ripe, after 30 red, after 42 it bursts. Ripe, it is a meal (3 food), under every third one 2 herbs grow. Whoever has no job cuts on their own, the reddest first (`send_trimmers`). Everybody else waits for a word. `Trim` sends whoever is closest at once, also out of bed or away from work. `LetGrow` lets it grow on a Tent or a House and sows the first one at once: whoever sleeps there is sure to bloom with it, and `CapInfo::blooms` names them beforehand. This holds for this wood, in the next one the house asks again. Anybody else in the house or beside it blooms every second time.
- **The way down:** whoever gathers down there comes back in bloom in one of four cases (`SPORES`, shown as `SiteHud::spores` at the site).
- **Smoke and Frost:** a burning road smokes out all roofs, and a close Frost kills every cap (`CapsDie`).
- **Whoever is in bloom** (`Resident.bloom`) does not eat, does not tire, works 30% faster and has full spirit. They do not fight, do not flee, do not put out fires, do not nurse and hold nobody (`Resident::minds`). A keeper who begins to bloom leaves the post to somebody with a clear head (`begin_to_bloom`). Every 23 seconds they stand still and listen (`Doing::Listen`). A fever stands still in them. With two herbs, keepers only bring back as many as nobody could hold at the edge.
- **The edge:** on the last 400 units the wood calls all those in bloom to the rope at once (`WoodCalls`, `Head.EdgeCalls`), at a steady pace for 20 seconds. For three seconds they only stand there and listen (`EDGE_LISTENS`): time to hold on. With `Brace` every healthy one takes somebody in their arms, friends first, and whoever sees one coming waits. The pairs stand side by side, so that you can count them (`pair_spot`). Whoever has nobody climbs down without hurry and stays (`Loss::Stayed`): they wave between the stems, and behind them a lamp goes on. If they are already hanging on the rope, herbs bring them back: two for the first, one more for each further one. Whoever is carrying a load does not breathe in spores again while doing it. Beyond the border whoever is still on the way turns back, too. **Standing is the mistake here:** after 22 seconds somebody tears away every second. For that long holding on does not tire.
- **Beyond it** the bloom falls off each of them separately, ten to forty seconds after the border: at most 20% fed, 15% rested, 25% less spirit. Whatever is still growing on the roofs comes across and ends there.
- **The Hosts** (`host`) come from the front, slower than the beast, climb for eight seconds, sit down beside somebody and put an arm around them. After five seconds that one is in bloom. Nobody hides from them. If one dies up top, it bursts: within 40 units every second one blooms. Down below and on the flank this does no harm. So shoot, Stomp and pitch while they are down there. If one is sitting up top, the guards hold back until we call to arms, and a shake throws it off with 85% (`SHAKES_HOSTS`). When the edge calls, they go home. If somebody has gone away or stayed behind earlier, they walk ahead of the Hosts (`FriendAmongThem`). Before the gate the whole town comes.
- **Our dead** get up as a Host after 40 seconds on the back and bear their names (`DeadGetsUp`). The moss grows first (`BodySlot::Moss`). Burying helps.
- **A clock:** on the last 1500 units no attack begins (`HOSTS_NEED`), because when the edge calls, the Hosts go home. So whatever is planned sets out 400 units earlier, and there is no room in the wood for a second attack. On the last 700 there is no encounter either anymore, the beast does not wish for a rest, and a crimson one asks for no life (`must_go_on`, `has_its_moment`). There is no weather, and the mushroom hats take a quarter of the sight.
- **At the fork** both are shown, calculated with our town: the roofs (`Catch::amount`) and the free hands (`Catch::hands`). One pair of hands keeps about four roofs clean.
- **Ida:** at The Laid Table there is one chair too many. Whoever is next to climb up to us for the first time has that name (`names::IDA`, nobody else).

**Clean, happy or thoughtless** (`colossus worth woods 40`, 229 border crossings, each played to the end four times in each way): cutting everything is best in 54 of 100 cases, letting as many bloom as we can hold in 44. On average the two are almost level (1339 and 1322 points). Whoever does not bother about the caps and holds nobody at the edge loses five to six people on average and arrives in 59 instead of 80 of 100 journeys. Only with the Frost breathing down our neck is that sometimes the smarter one.

## The Shallow Sea

The rules are in `lands/sea.rs` (deeps, waves, swimming) and `lands/herons.rs` (who reaches for our High Decks), the places by the road in `tales/sea.rs`, every number in `tuning/sea.rs`. The third stretch at the earliest. The one number is **`Draft`**: what we weigh (`value`) and how much of that the next deep lets pass (`limit`), both in permille of the comfortable load. The sea weighs what we have hoarded.

- **Two deeps** per stretch (`MarkKind::Deep`, 420 units wide), and behind each at least 780 units of shallow water. Whoever arrives at a steady pace may take 65 to 71% of the comfortable load into the first, 52 to 58% into the second. The tide is on the ebb: every ten seconds that becomes 2% more (`EBB_TICKS`). So whoever rests before a deep gets more across and pays with lead. `LandHud::deep` calculates everything for the moment of arrival: how much it lets pass, how much too heavy we are, what it will cost and how long we would have to wait.
- **Waves:** in every deep three roll over us, after 22, 48 and 74% of the way. Whoever stands or dawdles there gets another one every eight seconds, and `DeepHud::next` announces each. If we are light enough, nothing happens. For every percent too heavy the first takes 3% of the stores, the other two 1.5% each. The second and the third damage what stands on the back (2.5 and 2% per percent, up to half as much again at the ends, never below 15%). From 10% too heavy the last one tears off whatever stands farthest out, but never the fire and never a lift, and a rope always holds afterward. And with every wave the beast swallows water: 0.18% health per percent.
- **High stays dry:** what stands on a High Deck the waves do not reach, and not the Tarred Store either, even on the back (`Building::stays_dry`). In return the Herons reach for everything that stands high.
- **Overboard** goes whoever stands on the back and does not hold on: 1.5% per percent too heavy, at most 40% per wave. They swim for 40 seconds (`Resident.swims`, `Doing::Swim`) toward the nearest rope, but nobody can swim after a beast that walks on at a steady pace: it has to stand outside the deep or walk slowly. After that they drown (`Loss::Drowned`). Whoever reaches the shore has ground under their feet again. Whoever falls off the flank in the sea gets wet instead of hurt.
- **Wading and drifting:** the water carries four tenths of the load, and a rest gives 10% more strength. But wading tires, the way counts like a slope of 12 to 22%. The red in the fur fades three times as fast. Down below people row, at three quarters of the speed. There is no grass, there are no travelers and no hounds.
- **Flotsam** (`Site::find`, `SiteHud::drifts`): every 330 to 520 units something with three to six pieces drifts up, in addition to the sites, which lie farther apart than on land (driftwood, shoals full of fish, sea herbs). There is no stone.
- **The Herons** (`heron`) stand ahead of us in the shallow water, then walk beside us on stilts as high as our High Decks and fish with hooks for whatever stands highest: three times, up to six pieces at once. If no storehouse stands up there, the hook takes half of that from below every second time and otherwise tears at the roof. If somebody is within reach and nobody is holding on, they end up in the basket in almost every second case if they are outside, and in every fifth if they are behind a window (`Hooked`, `PeopleHud::taken`), and the Heron goes home with them (`Loss::Taken`). Spears and pitch do not reach up there, arrows rarely hit. A **Stomp in the water** makes a wave that breaks every stilt within 150 units around the front legs. Whoever was sitting in the basket then falls into the water and swims (`BasketSpills`). They do not follow into a deep or onto land (`HeronsStay`), and whoever turns back there drops what they have in the basket. None of them waits on dry ground. **The Old Heron** (`old_heron`, 14 health) leads them from the fourth stretch on and stands before the gate. Every second time, somebody we thought we had lost sits in her basket.
- **A clock:** behind each of the two deeps somebody is waiting (`Route::behind_deep`), behind the first a smaller group, and only if there are 750 units of room up to the next one or to the shore (`room_to_wade`). They are there just ten seconds after the report. Otherwise the deep would be there before they can fish. Closer than 60 units to a deep no boat pushes off anymore (`Hindrance::Deep`), and inside it no place by the road asks for an answer. The Wyrm does not dig in the sea, it comes one stretch later.
- **At the fork** you see how much too heavy we would be for the second deep right now, and how long the ebb would need for that (`Catch`).
- **What remains:** whoever gives the sea something of ours may take 10% more along until the end of the stretch (`give_to_sea`). That is why the sunken town always lies before a deep. The good chair weighs 60 and stays by the fire until we lack the wood for the road (`burn_chair`). If the child in the lighthouse has wood for their lamp, somebody who has seen the light is waiting on the next stretch. If we take the child along, we see a quarter less far on this stretch.

**Light, patient or thoughtless** (`colossus worth tides 40`, 201 border crossings, each played to the end four times in each way): whoever throws what is too much overboard in time does best in 37 of 100 cases, whoever waits for the ebb before the deep in 36, whoever does not bother about anything in 18 (several can be level). On average it is 1326, 1323 and 1301 points. With a tired beast waiting is best in almost every second case, with the Frost breathing down our neck throwing things away in two out of three.

## Encounters

The rules are in `crates/sim/src/tales/`, the cards with all numbers as a table in `tuning/tales.rs`.

- **When:** the first after 3700 to 4650 units, then every 3100 to 4600, so about every one and a half stretches, on average four per journey. Each comes at most once per journey. `OMENS` sets in which lands, from which stretch on and at which stage of red it is possible. Those whose text speaks of grass, trees or hills stay in such lands, the others fit anywhere a road runs over dry ground (`ANYWHERE`): The Warm Shrine needs a beast that is at least stained, the calf avoids a crimson one. What the player does not know yet from earlier journeys (`NewGame::known`) comes first.
- **Where:** in the widest gap between two sites, at least 1400 units before the goal. It is seen like a site. It stays at least 700 units away from the Ringer, so that two do not want something at once, and in the dunes it stands in the sun (`between_ribs`).
- **Card:** it opens 470 units ahead of the middle of the beast and closes 150 behind it, that is a good 30 seconds at a steady pace. Whoever stops has as much time as they like. The last answer is always free and counts if nobody decides.
- **No fight in between:** from 1400 units before it and for 15 to 45 seconds after it no new attack begins. The pause differs from place to place, so that nobody can count along. If one is still going on or hounds are around, the card stays closed. If the beast passes by while fighting, the encounter does not count as seen. The same applies if nothing is possible right now but walking on.
- **Time:** many answers cost 4 to 24 seconds of standing. The beast stops by itself 200 units before it, before wide things 320, up to four people climb down and work there, from a rope far back, too. For that they are fetched from the table and out of bed, and if everybody is holding on just then, they let go. For that long you can break it off with the last answer; the price is gone then.
- **Too dear for the beast:** if an answer would leave it with less than 5% strength (`LAST_STEPS`) or no health, the card says so beforehand (`ChoiceHud::peril`): it collapses after a few steps or dies. The answer is not forbidden.
- **New people** walk to the rope like travelers and climb up.
- **Who attacks** depends, as with every attack, on the stretch and the size of the town, and is on the card. Those who fight come at once, hounds and crows only once the work is done.

What the card says happens. Besides numbers it names gifts that have no number (`gifts`: peace, blades, a shorter way …), and how much of the gain no longer fits into the stores (`wasted`). If somebody can end up staying there, it says that, too (`Gift::Lost`, “else one of us stays there”). The result (`EncounterEnds`) says whether the chance came off, and everything that was won and lost. Three things it only gives away as a chance, the truth only shows later: whether the hanged man is an informer, whether the medicine carries the fever, whether the defectors stay loyal. The last depends on the spirit of the town: at 60% it is 62%, and for every point more or less, 1.3 points.

**What remains** (`Legacy`, a struct in the state; in the interface under `hud.legacy`):

| From | Effect |
| --- | --- |
| The hanged man, if an informer | At the next attack with Reavers he goes over to them and lets down a rope, on which they come up without hooks |
| Defectors | Fight unasked and as well as guards. After the first attack they have proved themselves, or they change sides in the middle of it |
| Defectors fed, stag hunted | The next attack is 65% weaker or 60% stronger |
| Toll paid, life given | No attack for 4 or a good 8 minutes, and soon after that three travelers who dare to come out again camp by the road. In food the toll costs a good third of the stores, at least 20. Whoever was given away comes along as a Reaver next time |
| Medicine with fever | After 45 seconds three people fall badly ill |
| Blades (spears, smith, slain defectors) | Per grade a blow of the guards counts double 33% more often, three grades at most |
| The smith’s forge | weighs 60 at the hearth, after two minutes one grade of blades |
| Surgeon | Herbs heal the beast and the people twice as well, as long as she lives |
| Calf | walks along for 3000 units, lifts spirit and mood, saves the beast strength. Cannot keep up with a hurry, and whatever bites goes for the calf, too. If it finds its mother, it leaves for good and says thank you with health and 600 units of lead; the message names the lead as a time. `Record::calves` remembers what became of it |
| Horn | The next attack flees as soon as it is close |
| Dream | The next fork is visible at once and completely |
| White Stag, followed | The stretch gets 700 units shorter. Only works while its end is out of sight |

### Is one answer always the best?

`cargo test --release -p colossus-sim --lib weigh -- --ignored --nocapture` puts 40 towns of a sensible player into seven kinds of trouble, gives every answer and shows what it has brought after five minutes compared with walking on (40 points are one person). As of 28 December 2026, the mean of three measurements:

- **Hands** are in almost every situation the best thing lying by the road: taking in the defectors +90, the people behind the curtain +81, breaking the mushroom ring +78, saving the burning village +69, and for a hungry town the first three are worth even more (+166, +136, +133). But they need beds, and whoever stops for the last three while on the run loses (−226, −284, −389). To sad towns the defectors bring nothing.
- **When we are hungry,** the dark answers tempt: slaughtering the calf +86, plundering The Laid Table +107, hunting the stag +53. Without need the same ones bring little or do harm: −73, +25, +3.
- **Chased by the Frost,** almost every halt is ruin, −275 in the median. What helps is the bell (+972), the shrine (+921), the stag you follow (+727), the horn over the sea (+483), wood for the light (+412), feeding the calf (+329), the toll (+161) and a life given (+131).
- **If the beast is already crimson,** slaughtering the calf (+3) and the shrine (+36) bring less than most other answers. Without the Frost breathing down our neck the shrine does harm in every other situation.
- **Without guards** peace is the best thing there is to buy: a life given +128, the toll +105.
- **Without need** the sawed up horn, the bell and the chains bring +14 to +22: stone if you need it, and otherwise little.

In 32 of 34 encounters the best answer changes with the situation. The exceptions are the bread at The Weighing House, because whoever has ten stone to spare never does anything wrong with it, and the sister from The Lazar House. The standard error is 20 to 40 points, higher on the run. So small differences say nothing, and what blades bring in later fights the measurement hardly sees.

`colossus worth answers` also shows how often five styles of play give each answer.

## Balancing

The yardstick is `colossus bots --games 1000`: eleven styles of play and eleven single decisions, most of them bad habits, plus every land in comparison, played by bots with human attention. The program writes the result to [bot-bericht.md](bot-bericht.md). Whoever changes a number in `tuning.rs` or `tuning/` plays the thousand games again.

`colossus` stands for `cargo run --profile bots -p colossus-cli --`. The styles of play are named as in the report, for example `colossus watch careful 0`.

| Command | shows |
| --- | --- |
| `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md` | the report, in about ten minutes and with a check for overflow |
| `colossus list <style> [games]` | one line per game |
| `colossus watch <style> <world>` | the diary of one game: every command, every event, the state every 30 seconds |
| `colossus stop <style> <world> <tick> > stelle.colossus.json` | a save of this game after that many ticks, ten per second. `watch` shows the right spot |
| `colossus visit <land> [--at <occasion>] [--seed <world>] > stelle.colossus.json` | a save five seconds before an occasion in this land, see below |
| `colossus worth styles [games]` | how every style of play fares, for a quick look after a number has changed |
| `colossus worth plans [worlds]` | who builds what and when, and what each building is worth in towns drawn by lot (otherwise 400 worlds, a good minute) |
| `colossus evolve [generations] [seed]` | breeds building plans from each other and tells what the best twelve have in common (otherwise eight generations, four minutes) |
| `colossus worth buildings [games]` | what it costs to do without a building or to start with it, and what it brings to improve nothing, only one or everything else |
| `colossus worth improvements [games]` | how often each style of play improves what, and how it fares without |
| `colossus worth partings [games]` | what a single improvement brings: the same position played to the end once with it and once without it, split by situation |
| `colossus worth lands [games]` | what the report says about the lands, with more games (otherwise 600) and the fork experiment by situation |
| `colossus worth manners [games]` | quiet, quiet too late or loud through the Fallen City, in a hurry, calmly or by night through the Dune Sea, for three kinds of towns |
| `colossus worth dunes [games]` | which of the three ways through the dunes is best for which town: every border into them is played to the end in each way (otherwise 100 games per town, a good five minutes) |
| `colossus worth woods [games]` | the same for the Sporewood: through it clean, happy or thoughtless, plus how many bloom, stay and die |
| `colossus worth tides [games]` | the same for the sea: getting lighter in time, waiting for the ebb, through it thoughtlessly or according to the situation |
| `colossus worth nursing [games]` | what helps against the fever: the rag at the first cough, late, only herbs or nothing, on the journeys on which it breaks out |

**Jumping into a land:** `colossus visit highland --at raid` searches world by world for a journey in which it comes to that, and writes the save from just before to standard output, and world, player, stretch and time of day to standard error. It is played with `Route::Seek`, which takes the land whenever it is offered, by the careful, the warlike and the red player. That changes nothing about the rules, the save is played for real. It only counts if the occasion really happens when nobody does anything after it. The first stretch is left out. Lands are named as in `Biome`, in lower case. `--seed` names the first world that is searched: a different number gives a different town.

| Occasion | when |
| --- | --- |
| `begin` (without `--at`) | the crossing into the land, the beast still stands in the previous one |
| `middle` | half the distance is done |
| `fork` | the fork at the end comes into sight |
| `raid` | an attack is announced or begins |
| `tale` | an encounter opens |
| `evening`, `night`, `morning` | the evening, the night or the morning begins |
| `rain` (not `desert`), `storm` (not `ruins`, in `desert` the sandstorm), `fog` (only `highland` and `ruins`) | this weather reaches us |
| `stir` (only `ruins`) | the warning at 700 |
| `walker` (only `ruins`) | somebody walks across the road in their sleep |
| `awake` (only `ruins`) | the Hushed get up |
| `ringer` (only `ruins`) | the Ringer wakes up |
| `gate` (not `meadow` and `highland`) | the same on the last stretch, outside the Fallen City the attack before the gate |
| `sun` (only `desert`) | the warning of the heat at 600 |
| `shade` (only `desert`) | the beast steps under a ribcage |
| `mounds` (only `desert`) | you see that somebody is lying in the next shade |
| `awake` (only `desert`) | The Dry get up |
| `mirage` (only `desert`) | a mirage comes into sight |
| `dune`, `seller`, `sled`, `ship` (only `desert`) | this encounter opens |
| `sprout`, `red`, `bloom` (only `fungal`) | the first cap grows, one is red, one bursts and somebody is in bloom |
| `hosts`, `embrace` (only `fungal`) | one of them is climbing, one has had somebody in its arm |
| `edge` (only `fungal`), `after` (only `meadow`) | the edge of the wood calls, the bloom falls off |
| `table`, `beds`, `ring`, `caps` (only `fungal`) | this encounter opens |
| `mark`, `deep`, `wave`, `overboard` (only `sea`) | we are too heavy for the next deep, are in it, a wave takes something, somebody is swimming |
| `heron`, `hooked`, `old` (only `sea`) | the Herons come, one has somebody in its basket, The Old Heron comes |
| `flotsam`, `town`, `chair`, `light`, `great` (only `sea`) | something drifts up, this encounter opens |
| `cough`, `fever` | a camp in which somebody coughs comes into sight, the first of us coughs |
| `outbreak`, `blanket`, `again`, `lazar` (only `meadow`) | several are lying ill, somebody goes alone, somebody comes back, The Lazar House stands by the road |

A new occasion is a row in `OCCASIONS` in `crates/cli/src/visit.rs`: a name, the lands in which it exists, and a question to the events and the `Hud`. A test visits every land for every occasion.

**The way of the bots:** whoever chooses by the situation at the fork (`Route::Judged`) reckons with what the signpost shows, in seconds of the way: the yield, as far as it is missing, and grass against time and slope, plus the signs by the road. When tired the slope counts double, with the Frost breathing down our neck the time triple (`worth` in `crates/cli/src/player/beast.rs`). What the halts in the Fallen City cost counts half, because the beast has to rest anyway. The others take the shortest way, the gentlest one or roll dice. Only `Seek`, `Shun` and `Tour` know names, they are there for measuring: always, never, and first to where they have not been yet. **Where somebody is listening** (`Stealth` in `player/habits.rs`, `player/hush.rs`), the careful one stops at 650, before the Ringer 60 below his limit, has everybody hold on and walks on at 150. They pass sleepwalkers and the Ringer at the slow pace. They send the drummer away, do not strike and answer the Ringer with the horn. The newcomer only stands still at 850 and only holds on once the sleepers are awake. The warlike one and the racer are loud and fight. **Night and weather** (`Heed` in `player/habits.rs`, `player/sky.rs`): by day the careful one only rests as long as it takes to last until the evening, and lets the beast sleep its fill at night as soon as it has less than 70% strength. The evening circle then falls into the same rest. They move a rest into the fog, in a storm they have everybody hold on three seconds before every gust and hurry through if the beast has strength to spare, in fog they roar. The newcomer only thinks of it sometimes and only rests at night below 45%. “walks through every night” and “pays no attention to the weather” show what that is worth.

**Comparing lands:** `Stretch` (`bots/stretch.rs`) records for every stretch what it cost and brought and which commands it asked for. Only stretches 3 to 7 are compared. These numbers do not say whether the choice was good, because strong towns choose differently from weak ones. The fork experiment (`bots/forks.rs`) says that: the same position, every way played to the end.

**The fever** (`worth nursing`, 900 worlds, only the journeys on which it breaks out; how many arrive, and how many people it costs):

| Style of play | rag at the first cough | rag late | only herbs | nothing |
| --- | --- | --- | --- | --- |
| careful | 85%, 0.9 | 79%, 2.7 | 78%, 3.5 | 81%, 4.1 |
| warlike | 67%, 1.3 | 53%, 2.8 | 54%, 3.2 | 54%, 3.6 |
| newcomer | 54%, 0.6 | 53%, 1.5 | 51%, 1.7 | 50%, 1.9 |

So the rag pays off for everybody, and most of all right away. Nowhere is it required: even whoever does nothing rarely loses the journey because of it, but they lose many people.

Goals the numbers hang on:

- Whoever plays carefully arrives in 85 to 95 of 100 games, after 22 to 28 minutes, with two to eight dead, four to nine fights and rarely a shake. The second journey succeeds in about one case in two.
- A newcomer arrives in 40 to 55 of 100 and otherwise loses late, through a chain of setbacks. Both are deliberately on the merciful side: bots click faster than people, and no human has played a whole journey yet.
- Whoever rushes, forgets the beast or only has eyes for the town arrives in at most 20 of 100, and each of them fails in their own way. Whoever hoards or builds without end gets by more often than not (55 to 70), but with a tired beast and few defenders. Fighting and the red way (70 to 90 each) are real options, and the red way pays for it with lives. Bloodlust ends in ruin.
- **No building is ballast, and none is a must.** Drawn by lot into a town, each of them may cost nothing on average, whatever else stands there.
- For three minutes nothing is dangerous, and it is rare that nothing happens for longer than 40 seconds.

This is where it stands on 30 December 2026 (91 worlds per style of play in the report): careful 95, red way 86, warlike 79, builder 69, greedy 63, newcomer 53, town only 12, racer 9. Whoever always chooses the same land arrives almost as often, whoever chooses many different ones most often ([bot-bericht.md](bot-bericht.md)).

### What is a building worth?

A player with a fixed list of buildings cannot tell whether that list is any good, and whoever changes one entry only learns something about that one list. So there are two other ways (`bots/plans.rs`):

- **By lot** (`worth plans`): every world is played twice, once with a town drawn at random and once with everything that was left out of it. So each building stands in one of the two, and what makes a world easy or hard falls out of the difference. The table “What is built” in the report shows the result.
- **Breeding** (`evolve`): forty plans play the same worlds, the best twelve have children with small mistakes in them. What the winners have in common is what the rules reward.

Until 30 December 2026 the answer was sobering, and the owner had felt it (“Why should I build a Storehouse?”). In twelve hundred worlds:

| Building | points before | points now |
| --- | --- | --- |
| Moss Garden | −8 | +83 |
| Rope Lift | +46 | +89 |
| Pitch Kettle | +3 | +43 |
| Guardhouse | +127 | +42 |
| Ballista | +27 | +22 |
| Archers’ Nest | +74 | +17 |
| Cookhouse | −8 | +15 |
| House | −24 | +8 |
| Storehouse | −48 | +7 |
| Lookout | −44 | +1 |
| Keepers’ Lodge | −50 | −11 |
| Drum Tower | −66 | −15 |

The standard error is 17 to 19 points, so nothing below zero can be told from zero any more. The plans that were bred always ended in the same place, three Tents, a garden, a Guardhouse and a Ballista, and the Storehouse stood in one of twelve. Now two breedings that began differently end in two different towns: one lives on a garden behind Ballistas, the other on Rope Lifts, Houses and a Drum Tower behind guards and pitch. The Storehouse stands in eleven and in twelve of twelve, the best plans even begin with it, and they score 1890 to 1950 points where it used to be 1750. A Storehouse, a Guardhouse and food of some kind belong into a good town, everything else is a matter of taste.

What made the difference, in the order of its weight:

- Up to 80% of what the beast carries gladly a load hardly tires it. Before that every house was paid for with strength from the first day on.
- Whoever has a post in a garden, a kitchen or a lodge takes up arms when all are called. Before that every such post cost the town a defender, and nobody could see it.
- Every building does something no other one does, and [some help whoever stands beside them](#good-neighbors).
- **The yardstick was wrong as well.** With a Storehouse the careful player gathered food up to the roof and stood still for it. That alone cost some sixty points and looked as if the building were to blame. **Whoever measures something measures the yardstick first.**

`colossus worth buildings 200` still tells what it costs the careful player to do without a building or to begin with it, and `colossus worth buildings 200 Garden` checks a single one.

Independently of that, simple players in `crates/sim/tests/pilot` play 20 games each in the tests, the sensible one 180 (`cargo test -p colossus-sim --test balance -- --nocapture`):

| Style of play | Result |
| --- | --- |
| sensible | 149 of 180 arrive, on average after 23 minutes with 13 people |
| the same, but without guards | 60 of 100 |
| without guards and without blows of the beast | 4 of 20 |
| only looks after the town, never after the beast | none |
| red way | 17 of 20, on average after 22 minutes, with 7 people and a good half of its health |
| every deed, as often as possible | none |
| does nothing | loses after 11 minutes on average |

## Saves

Version 2 brought the Red Way. `save::upgrade` loads saves of version 1: red, hounds and the new counters start at zero. Version 3 brought attacks, health, fire and the Book of Names: everybody is healthy, the book begins with those who are there, and nobody attacks on the current stretch.

Version 4 brought the encounters. In older saves the first one stands a good way ahead.

Version 5 brought ways that differ in slope and danger, the points for every journey and what everybody in the Book of Names has done. In older saves all ways are ordinary, and counting starts from now. The version grew while people were already playing with it; `upgrade` adds whatever a save of it is missing.

Version 6 brought the fire on the road, version 7 attacks in two waves, version 8 the hounds as a cause of death of their own and the pause between two bouts of grazing, version 9 the waiting time of building sites, the order of the attackers and the scratch that keeps working. Version 10 remembers the encounters as a list instead of as bits of a number, so that there can be more than 32, version 11 what a land has heard of us, version 12 the time of day and the weather, version 13 the improvements, the names on the houses and the dead after whom no house is named yet: in older saves these are all of those in the Book of Names. Version 14 brought the fever, version 15 the Dune Sea, version 16 the Sporewood, version 17 the Shallow Sea. Because the checksum covers the whole state, every new field needs a new version, even one with a default value: otherwise all saves from before would count as damaged. The only exception is what is missing from the save as long as it is empty (`skip_serializing_if`). `tests/fixtures/old` holds a real save of every version, which is never written again.
