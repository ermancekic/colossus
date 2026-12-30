# Bot report

Written by `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Do not change it by hand. Every style of play gets the same worlds. The players see only what the interface shows, look at it every one to seven seconds, miss some of it, and need a moment for every click (`crates/cli/src/player`).

## What the numbers say

Of 100 games, so many arrive: careful 95, red way 86, warlike 79, builder 69, greedy 63, newcomer 53, town only 12, racer 9, bloodlust 0, aimless 0, does nothing 0.
A single bad habit takes the careful player from 94 down to 0 at worst (“never feeds”). The game forgives “always takes the short way” most easily: 96 arrive, with 2.5 dead instead of 3.0.
When the careful player or the newcomer loses, 98% of the time it is after minute 12, and after 16 setbacks in the median, not because of a single blow.

## Styles of play

Shares in percent, everything else medians. “People”, “Dead” and “Health” (of the beast) are for the games that arrived, in brackets for all of them. “Near” counts how often its anger stood above 70% and passed again.

| Style | Games | Arrived | red | Beast dead | abandoned | Minutes | People | Dead | Health | Buildings | Improved | Fights | Shakes + near |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| careful | 91 | 95 | 0 | 1 | 4 | 23.3 | 15 (15) | 2 (2) | 94% | 17 | 1.8 | 7 | 0.0 + 1.0 |
| newcomer | 91 | 53 | 0 | 31 | 16 | 24.0 | 8 (6) | 7 (8) | 86% | 13 | 0.6 | 6 | 0.9 + 1.4 |
| greedy | 91 | 63 | 0 | 35 | 2 | 24.2 | 15 (15) | 4 (4) | 94% | 18 | 1.1 | 7 | 0.6 + 1.3 |
| racer | 91 | 9 | 0 | 47 | 44 | 19.1 | 3 (2) | 3 (8) | 68% | 12 | 0.1 | 5 | 0.5 + 0.5 |
| town only | 91 | 12 | 0 | 48 | 40 | 20.9 | 11 (3) | 5 (11) | 89% | 3 | 0.7 | 5 | 3.1 + 2.1 |
| builder | 91 | 69 | 0 | 25 | 5 | 25.9 | 15 (14) | 4 (5) | 93% | 18 | 2.7 | 7 | 0.2 + 0.8 |
| warlike | 91 | 79 | 0 | 3 | 18 | 22.9 | 11 (9) | 2 (3) | 89% | 17 | 0.9 | 8 | 0.1 + 0.8 |
| red way | 91 | 86 | 60 | 5 | 9 | 23.3 | 10 (10) | 6 (6) | 48% | 16 | 1.6 | 7 | 0.8 + 1.5 |
| bloodlust | 91 | 0 | 0 | 93 | 7 | 9.7 | – (8) | – (5) | – | 10 | 0.0 | 2 | 4.0 + 3.5 |
| aimless | 91 | 0 | 0 | 7 | 93 | 9.5 | – (0) | – (6) | – | 2 | 0.4 | 1 | 0.6 + 0.5 |
| does nothing | 91 | 0 | 0 | 82 | 18 | 10.7 | – (4) | – (2) | – | 2 | 0.0 | 1 | 5.3 + 3.5 |

## When games end

3 minutes per bar, the upper line arrivals, the lower line defeats.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
careful         ·  ·  ·  ·  ·  ·  ▁  █  ▃  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ▄  ·  ·  █  ▄  ▄  ·  ·  ·  ·  ·  ·
newcomer        ·  ·  ·  ·  ·  ·  ·  ▅  █  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▃  ▄  █  ▇  ·  ·  ·  ·  ·  ·
greedy          ·  ·  ·  ·  ·  ·  ·  ▇  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ·  ▁  ▄  ▆  █  ▂  ·  ·  ·  ·  ·
racer           ·  ·  ·  ·  ·  ·  ·  █  ▅  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ▂  ▇  █  ▄  ▃  ·  ·  ·  ·  ·  ·
town only       ·  ·  ·  ·  ·  ·  ▂  ▆  █  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ▁  ▇  ▇  █  ▃  ·  ·  ·  ·  ·  ·
builder         ·  ·  ·  ·  ·  ·  ·  ▁  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ·  ▄  █  ▆  ·  ·  ·  ·  ·
warlike         ·  ·  ·  ·  ·  ·  ▁  █  ▃  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▃  ▃  ▇  █  ▃  ·  ·  ·  ·  ·  ·
red way         ·  ·  ·  ·  ·  ·  ▁  █  ▅  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▂  ▅  █  ▅  ▂  ·  ·  ·  ·  ·
bloodlust       ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  █  █  ▄  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·
aimless         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  ▇  █  ▃  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
does nothing    ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ▁  █  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## What people die of

Losses per game and their most frequent causes.

| Style | per game | Causes |
| --- | --- | --- |
| careful | 2.9 | slain 49%, stayed behind 17%, shot 12%, walked away 7%, the Wyrm 4% |
| newcomer | 7.9 | stayed behind 48%, slain 24%, frozen 6%, shot 6%, the Wyrm 6% |
| greedy | 5.0 | slain 33%, stayed behind 21%, starved 18%, frozen 9%, walked away 5% |
| racer | 7.8 | slain 62%, frozen 16%, stayed behind 6%, shot 4%, starved 3% |
| town only | 11.0 | stayed behind 39%, slain 30%, frozen 15%, shot 5%, walked away 4% |
| builder | 6.5 | stayed behind 39%, slain 35%, frozen 10%, shot 6%, the Wyrm 4% |
| warlike | 5.4 | slain 63%, starved 12%, shot 7%, the Wyrm 6%, stayed behind 3% |
| red way | 7.4 | given to the altar 49%, slain 22%, stayed behind 10%, shot 4%, walked away 3% |
| bloodlust | 5.5 | given to the altar 77%, slain 13%, stayed behind 6%, frozen 2%, starved 1% |
| aimless | 6.0 | starved 72%, frozen 14%, slain 5%, stayed behind 3%, walked away 3% |
| does nothing | 2.5 | stayed behind 37%, slain 28%, fell 17%, starved 10%, walked away 5% |

## Single decisions

The careful player with exactly one habit changed, in the same 100 worlds.

| This player … | Arrived | Minutes | People | Dead | Health | Shakes |
| --- | --- | --- | --- | --- | --- | --- |
| changes nothing | 94% | 23.2 | 13.6 | 3.0 | 90% | 0.0 |
| never rests | 90% | 23.0 | 13.6 | 3.0 | 79% | 0.1 |
| never feeds | 0% | 15.7 | 12.4 | 1.4 | 0% | 0.1 |
| always hurries | 10% | 21.2 | 5.8 | 6.1 | 17% | 0.5 |
| ignores the balance | 92% | 23.6 | 13.5 | 2.8 | 83% | 0.1 |
| builds no defense | 81% | 23.2 | 12.0 | 5.9 | 89% | 0.1 |
| goes without a pitch kettle | 95% | 23.2 | 13.3 | 2.7 | 91% | 0.1 |
| never calls anybody back | 95% | 23.3 | 14.1 | 3.3 | 89% | 0.0 |
| walks through every night | 95% | 23.3 | 13.6 | 2.7 | 86% | 0.0 |
| ignores the weather | 95% | 23.2 | 13.6 | 2.7 | 90% | 0.0 |
| ignores the heat | 93% | 23.5 | 12.6 | 3.3 | 87% | 0.0 |
| holds nobody at the edge of the wood | 83% | 22.6 | 10.0 | 7.0 | 89% | 0.0 |
| goes heavy into every deep | 94% | 23.2 | 13.6 | 2.9 | 90% | 0.0 |
| always takes the short way | 96% | 22.4 | 12.8 | 2.5 | 91% | 0.0 |
| does nothing about the fever | 90% | 23.2 | 13.2 | 4.3 | 90% | 0.0 |
| gives one life at the Blood Altar | 93% | 23.2 | 11.2 | 3.7 | 90% | 0.1 |

## What is built

How many of 100 games had it at some time, and in brackets the minute of the first one in the median.

| Style | House | Storehouse | Rope Lift | Moss Garden | Cookhouse | Keepers’ Lodge | Drum Tower | Lookout | High Deck | Blood Altar | Guardhouse | Archers’ Nest | Ballista | Pitch Kettle |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| careful | 91 (6) | 60 (12) | 99 (3) | 100 (3) | 9 (14) | 1 (13) | 9 (10) | 20 (11) | 100 (2) | – | 93 (8) | 100 (1) | – | 22 (15) |
| newcomer | 42 (11) | – | 1 (6) | 100 (2) | 27 (12) | – | 27 (11) | 96 (5) | 100 (2) | – | 99 (4) | 71 (7) | – | – |
| greedy | 97 (6) | 63 (10) | 100 (2) | 24 (9) | 8 (12) | 36 (12) | 93 (6) | – | 100 (3) | – | 98 (4) | 100 (2) | – | – |
| racer | 33 (12) | 26 (14) | 91 (5) | 98 (4) | 5 (16) | – | 19 (13) | 20 (13) | 99 (3) | – | 57 (10) | 100 (1) | – | 12 (16) |
| town only | 87 (6) | 41 (11) | 90 (5) | 100 (2) | 96 (3) | – | – | 5 (10) | 100 (1) | – | 88 (5) | 11 (11) | – | – |
| builder | 89 (6) | 19 (8) | 100 (2) | 100 (4) | 65 (11) | – | 96 (7) | 73 (9) | 100 (3) | – | – | 41 (11) | – | 2 (18) |
| warlike | 70 (6) | – | 98 (4) | 15 (10) | – | 2 (13) | 74 (9) | – | 100 (2) | – | 99 (3) | 100 (1) | 23 (12) | 79 (7) |
| red way | 85 (6) | – | 100 (2) | – | 20 (12) | 62 (9) | – | – | 100 (3) | 99 (2) | 98 (4) | 99 (5) | 12 (13) | 34 (10) |
| bloodlust | 23 (6) | 15 (7) | 90 (2) | – | – | – | – | – | 95 (4) | 99 (3) | 66 (5) | – | – | – |
| aimless | – | 12 (1) | 69 (2) | 37 (2) | 8 (1) | 11 (2) | 29 (1) | 62 (3) | 31 (2) | 10 (3) | 9 (2) | 30 (2) | 3 (2) | 9 (3) |
| does nothing | – | – | – | – | – | – | – | – | – | – | – | – | – | – |

The careful player with a town drawn by lot, in 400 worlds. Each world is played twice, the second time with everything that was left out of the first town. “Put up” says how often it came to that when it was in the plan. The rest is what the building has changed on average, whatever else stood there, with its standard error. On average 90 of 100 of these towns arrive, with 11.2 people and 1507 points.

| Building | put up | Points | Arrived | People |
| --- | --- | --- | --- | --- |
| Moss Garden | 88% | +133 ± 30 | +5.8% ± 2.1 | +1.50 ± 0.33 |
| Rope Lift | 66% | +80 ± 30 | +2.2% ± 2.2 | +1.11 ± 0.33 |
| Pitch Kettle | 72% | +40 ± 30 | +2.2% ± 2.2 | +0.54 ± 0.34 |
| Archers’ Nest | 90% | +36 ± 30 | +4.8% ± 2.2 | +0.26 ± 0.34 |
| Ballista | 41% | +33 ± 30 | +1.8% ± 2.2 | +0.36 ± 0.34 |
| House | 70% | +30 ± 31 | +2.2% ± 2.2 | +0.28 ± 0.34 |
| Guardhouse | 74% | +20 ± 31 | +4.8% ± 2.2 | +0.43 ± 0.34 |
| Cookhouse | 70% | +8 ± 31 | -1.2% ± 2.2 | -0.04 ± 0.34 |
| Storehouse | 77% | +7 ± 31 | -2.2% ± 2.2 | -0.20 ± 0.34 |
| Lookout | 92% | +1 ± 31 | +1.2% ± 2.2 | -0.15 ± 0.34 |
| Drum Tower | 86% | -5 ± 31 | -0.2% ± 2.2 | -0.07 ± 0.34 |
| Keepers’ Lodge | 70% | -12 ± 31 | -1.2% ± 2.2 | -0.15 ± 0.34 |

## Lands

The careful player with one fixed rule for every fork, in the same worlds.

| This player takes the way … | Games | Arrived | Minutes | People | Dead | Health | Points |
| --- | --- | --- | --- | --- | --- | --- | --- |
| as it fits | 100 | 94% | 23.0 | 13.6 | 3.0 | 90% | 1667 |
| always Meadowlands | 100 | 94% | 23.1 | 13.3 | 3.0 | 91% | 1662 |
| always High Fells | 100 | 92% | 22.8 | 13.3 | 2.7 | 86% | 1617 |
| always Fallen City | 100 | 96% | 23.2 | 14.8 | 2.5 | 90% | 1733 |
| always Dune Sea | 100 | 93% | 22.9 | 13.0 | 3.1 | 89% | 1642 |
| always Sporewood | 100 | 96% | 23.5 | 13.8 | 3.0 | 90% | 1691 |
| always Shallow Sea | 100 | 95% | 24.2 | 12.8 | 2.4 | 90% | 1576 |
| never Meadowlands | 100 | 95% | 22.3 | 12.4 | 2.9 | 93% | 1584 |
| never High Fells | 100 | 97% | 24.4 | 13.3 | 3.2 | 93% | 1678 |
| never Fallen City | 100 | 94% | 24.5 | 11.7 | 4.1 | 87% | 1543 |
| never Dune Sea | 100 | 96% | 23.6 | 14.2 | 1.8 | 89% | 1630 |
| never Sporewood | 100 | 96% | 23.5 | 13.2 | 2.4 | 91% | 1642 |
| never Shallow Sea | 100 | 94% | 23.0 | 13.8 | 2.9 | 89% | 1681 |
| many lands | 100 | 97% | 23.2 | 13.4 | 2.3 | 92% | 1652 |

Always through the Fallen City, as often as possible: quiet means walking, standing and listening, late means standing still only once they are among us, loud means walking on and fighting until nobody is left to wake.

| Style | Games | Arrived | Minutes | People | Dead | Health | Points |
| --- | --- | --- | --- | --- | --- | --- | --- |
| careful, quiet | 100 | 96% | 23.2 | 14.8 | 2.5 | 90% | 1733 |
| careful, late | 100 | 97% | 23.1 | 13.9 | 2.7 | 91% | 1718 |
| careful, loud | 100 | 70% | 21.4 | 7.4 | 8.7 | 94% | 1199 |
| warlike, quiet | 100 | 81% | 23.1 | 12.4 | 2.7 | 72% | 1425 |
| warlike, late | 100 | 80% | 23.1 | 12.1 | 2.9 | 73% | 1428 |
| warlike, loud | 100 | 76% | 22.3 | 8.3 | 6.5 | 82% | 1230 |
| unarmed, quiet | 100 | 80% | 22.1 | 11.7 | 6.0 | 91% | 1453 |
| unarmed, late | 100 | 79% | 22.4 | 11.8 | 5.6 | 91% | 1475 |
| unarmed, loud | 100 | 28% | 18.8 | 2.5 | 13.4 | 93% | 611 |

And for each stretch there: minutes, share of the time standing, lead in seconds, dead, how often somebody broke down badly wounded, the mean spirit, how many sleepwalkers came and how many of them were woken, how often a group got up, how many groups came then on average, and how often the city was empty in the end.

| Style | Minutes | stands | Lead | Dead | badly wounded | Spirit | Sleepwalkers | woken | got up | Groups | empty |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| careful, quiet | 2.9 | 15% | -32 | 0.1 | 0.1 | 79% | 0.8 | 11% | 1% | 2.0 | 0% |
| careful, late | 2.7 | 22% | -35 | 0.1 | 0.0 | 76% | 2.0 | 87% | 53% | 1.2 | 0% |
| careful, loud | 2.2 | 10% | -6 | 2.8 | 7.4 | 73% | 0.6 | 92% | 98% | 4.1 | 50% |
| warlike, quiet | 2.9 | 14% | -32 | 0.3 | 0.2 | 77% | 0.9 | 13% | 3% | 2.7 | 0% |
| warlike, late | 2.8 | 23% | -41 | 0.1 | 0.1 | 77% | 2.1 | 88% | 58% | 1.2 | 0% |
| warlike, loud | 2.2 | 10% | -7 | 1.4 | 4.1 | 73% | 0.6 | 92% | 100% | 4.0 | 67% |
| unarmed, quiet | 2.9 | 13% | -32 | 0.1 | 0.2 | 76% | 0.9 | 14% | 1% | 2.0 | 0% |
| unarmed, late | 2.9 | 25% | -44 | 0.2 | 0.1 | 73% | 2.2 | 91% | 71% | 1.4 | 0% |
| unarmed, loud | 2.0 | 9% | -3 | 5.0 | 8.9 | 68% | 0.5 | 92% | 100% | 3.9 | 26% |

The same from stretch to stretch: the dead, and in brackets the badly wounded.

| Style | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| careful, quiet | 0.0 (0.0) | 0.0 (0.0) | 0.0 (0.0) | 0.0 (0.1) | 0.1 (0.1) | 0.1 (0.2) | 0.0 (0.0) |
| careful, late | 0.0 (0.0) | 0.0 (0.0) | 0.0 (0.0) | 0.1 (0.0) | 0.0 (0.2) | 0.2 (0.0) | 0.0 (0.0) |
| careful, loud | 0.0 (2.6) | 0.0 (3.4) | 0.2 (2.0) | 2.4 (6.7) | 5.3 (10.5) | 4.1 (10.9) | 6.0 (11.0) |
| warlike, quiet | 0.0 (0.0) | 0.0 (0.0) | 0.0 (0.0) | 0.3 (0.4) | 0.6 (0.2) | 0.2 (0.2) | 0.1 (0.1) |
| warlike, late | 0.0 (0.0) | 0.0 (0.0) | 0.0 (0.0) | 0.0 (0.1) | 0.3 (0.2) | 0.2 (0.0) | 0.9 (1.5) |
| warlike, loud | 0.0 (0.7) | 0.0 (0.3) | 0.0 (1.2) | 1.0 (3.2) | 2.6 (6.6) | 2.7 (8.8) | 5.4 (10.8) |
| unarmed, quiet | 0.0 (0.0) | 0.0 (0.0) | 0.0 (0.0) | 0.1 (0.2) | 0.3 (0.4) | 0.2 (0.2) | 1.0 (1.0) |
| unarmed, late | 0.0 (0.0) | 0.0 (0.0) | 0.0 (0.0) | 0.0 (0.0) | 0.7 (0.6) | 0.0 (0.0) | 0.0 (0.0) |
| unarmed, loud | 0.0 (5.5) | 0.0 (6.3) | 1.6 (3.4) | 5.7 (9.0) | 5.9 (10.6) | 9.7 (12.0) | 8.7 (11.6) |

Always through the Dune Sea, as often as possible: in haste means running from shade to shade and never stopping as long as the beast can run, calm means resting in every shade, also beside the mounds, at night means waiting for the evening in an empty shade and then walking through.

| Style | Games | Arrived | Minutes | People | Dead | Health | Points |
| --- | --- | --- | --- | --- | --- | --- | --- |
| careful, in haste | 100 | 92% | 22.7 | 12.3 | 3.6 | 88% | 1595 |
| careful, calm | 100 | 93% | 23.4 | 13.2 | 3.1 | 87% | 1636 |
| careful, at night | 100 | 92% | 23.0 | 12.9 | 3.6 | 87% | 1608 |
| warlike, in haste | 100 | 69% | 22.2 | 8.0 | 6.1 | 69% | 1166 |
| warlike, calm | 100 | 80% | 23.0 | 9.3 | 5.1 | 76% | 1306 |
| warlike, at night | 100 | 72% | 22.4 | 8.4 | 5.6 | 77% | 1218 |
| unarmed, in haste | 100 | 83% | 22.2 | 11.1 | 6.2 | 91% | 1452 |
| unarmed, calm | 100 | 81% | 22.4 | 11.2 | 6.5 | 91% | 1429 |
| unarmed, at night | 100 | 81% | 22.2 | 10.9 | 6.9 | 90% | 1411 |

And for each stretch there: minutes, share of the time standing, lead in seconds, how food and strength changed, the greatest heat, how many fainted, how often the beast lay down, how many of the Dry got up, what they drank, dead, and how often somebody broke down badly wounded.

| Style | Minutes | stands | Lead | Food | Strength | Heat | fainted | lay down | got up | drunk | Dead | badly wounded |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| careful, in haste | 2.8 | 18% | +20 | -9 | -12 | 56% | 0.4 | 0.1 | 16.6 | 1.9 | 1.1 | 0.9 |
| careful, calm | 3.4 | 25% | -15 | -3 | +1 | 41% | 0.0 | 0.0 | 14.2 | 2.0 | 0.8 | 1.0 |
| careful, at night | 3.2 | 22% | -3 | -4 | +2 | 44% | 0.0 | 0.0 | 17.7 | 1.7 | 0.8 | 1.0 |
| warlike, in haste | 2.9 | 19% | +13 | -7 | -11 | 56% | 0.6 | 0.1 | 15.6 | 0.3 | 1.0 | 1.0 |
| warlike, calm | 3.5 | 27% | -23 | -4 | +7 | 41% | 0.0 | 0.0 | 14.8 | 0.0 | 0.7 | 0.8 |
| warlike, at night | 3.1 | 22% | -6 | -8 | +5 | 44% | 0.0 | 0.0 | 16.3 | 1.0 | 0.8 | 1.0 |
| unarmed, in haste | 2.7 | 17% | +22 | -10 | -14 | 58% | 0.6 | 0.1 | 15.6 | 2.3 | 1.2 | 1.5 |
| unarmed, calm | 3.3 | 25% | -16 | -3 | +2 | 42% | 0.0 | 0.0 | 14.8 | 1.9 | 1.3 | 1.4 |
| unarmed, at night | 3.1 | 21% | -2 | -7 | 0 | 45% | 0.1 | 0.0 | 16.4 | 2.9 | 1.3 | 1.6 |

The same from stretch to stretch: the dead, and in brackets the badly wounded.

| Style | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| careful, in haste | 0.0 (0.0) | 0.1 (0.6) | 1.5 (0.8) | 1.2 (0.4) | 2.0 (1.4) | 1.4 (1.2) | 1.0 (1.6) |
| careful, calm | 0.0 (0.0) | 0.1 (0.9) | 0.9 (0.7) | 2.2 (1.8) | 1.1 (1.3) | 1.3 (1.3) | 1.1 (1.5) |
| careful, at night | 0.0 (0.0) | 0.0 (0.8) | 1.3 (0.8) | 1.2 (0.2) | 1.0 (1.2) | 1.7 (1.7) | 2.1 (3.2) |
| warlike, in haste | 0.0 (0.0) | 0.0 (0.6) | 0.8 (0.6) | 0.8 (1.0) | 1.6 (1.4) | 2.2 (1.7) | 2.2 (1.9) |
| warlike, calm | 0.0 (0.0) | 0.0 (0.6) | 0.4 (0.2) | 1.8 (1.2) | 0.9 (0.6) | 2.0 (2.1) | 0.9 (2.4) |
| warlike, at night | 0.0 (0.0) | 0.0 (0.7) | 0.7 (0.5) | 1.3 (0.8) | 1.5 (1.5) | 1.5 (1.4) | 0.9 (1.7) |
| unarmed, in haste | 0.0 (0.0) | 0.1 (0.7) | 1.4 (1.0) | 1.5 (1.7) | 2.0 (2.2) | 2.3 (2.4) | 2.5 (3.3) |
| unarmed, calm | 0.0 (0.0) | 0.1 (0.8) | 1.7 (1.2) | 1.2 (2.0) | 1.9 (1.6) | 2.8 (2.6) | 3.7 (6.8) |
| unarmed, at night | 0.0 (0.0) | 0.0 (0.7) | 1.2 (0.8) | 1.3 (1.8) | 1.9 (1.9) | 3.5 (4.0) | 2.6 (4.5) |

Means per stretch, only stretches 3 to 7. “Stands” is the share of the time in which the beast rests or lies. For the goods: what was gathered, and in brackets how the stores changed. Strength, health and mean anger in percentage points, the lead in seconds.

| Style | Land | Share | Minutes | stands | Wood | Stone | Food | Herbs | Strength | Health | Lead | People | Dead | Fights | Anger | Shakes | ends here |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| careful | Meadowlands | 23% | 3.8 | 16% | 44 (+9) | 2 (-3) | 95 (+18) | 1 (+0) | +2 | -4 | -32 | 1.2 | 0.6 | 1.2 | 6.6 | 0.0 | 1% |
| careful | High Fells | 16% | 2.3 | 13% | 9 (-3) | 6 (+4) | 34 (-10) | 2 (+2) | -12 | -1 | -19 | 0.9 | 0.1 | 0.8 | 3.3 | 0.0 | 1% |
| careful | Fallen City | 18% | 2.8 | 14% | 22 (+3) | 10 (+6) | 54 (+9) | 0 (+5) | +22 | 0 | -30 | 1.2 | 0.0 | 0.4 | 3.0 | 0.0 | 0% |
| careful | Dune Sea | 26% | 3.0 | 21% | 7 (-6) | 7 (+5) | 57 (-5) | 1 (+1) | -3 | 0 | +8 | -0.4 | 0.9 | 2.5 | 2.3 | 0.0 | 1% |
| careful | Sporewood | 14% | 2.9 | 9% | 27 (+4) | 3 (-1) | 92 (+23) | 1 (-5) | -22 | 0 | -11 | 0.3 | 0.7 | 0.8 | 2.5 | 0.0 | 0% |
| careful | Shallow Sea | 3% | 3.6 | 15% | 14 (-8) | 0 (-1) | 136 (+22) | 0 (-4) | -11 | 0 | -26 | 0.4 | 0.1 | 1.0 | 0.0 | 0.0 | 0% |
| newcomer | Meadowlands | 14% | 4.1 | 20% | 29 (+3) | 1 (-2) | 59 (-7) | 1 (+0) | +9 | -10 | -47 | 1.1 | 0.6 | 1.1 | 13.5 | 0.2 | 10% |
| newcomer | High Fells | 18% | 2.5 | 13% | 8 (-3) | 5 (+4) | 27 (-14) | 1 (+0) | -13 | -8 | -29 | 0.3 | 0.8 | 0.8 | 12.6 | 0.1 | 4% |
| newcomer | Fallen City | 15% | 3.2 | 17% | 13 (+1) | 5 (+4) | 41 (-2) | 0 (+5) | +16 | -7 | -48 | 1.0 | 0.4 | 0.7 | 9.6 | 0.2 | 4% |
| newcomer | Dune Sea | 20% | 3.0 | 21% | 3 (-3) | 5 (+4) | 34 (-24) | 0 (+1) | -15 | -3 | -1 | -0.4 | 0.9 | 2.2 | 5.1 | 0.1 | 3% |
| newcomer | Sporewood | 16% | 3.3 | 14% | 21 (+2) | 3 (+1) | 67 (+6) | 2 (+2) | -8 | -8 | -28 | -2.5 | 3.2 | 0.7 | 9.6 | 0.1 | 7% |
| newcomer | Shallow Sea | 18% | 3.6 | 15% | 11 (-2) | 0 (-2) | 74 (-2) | 1 (-2) | -10 | -1 | -33 | -0.0 | 0.3 | 1.1 | 2.0 | 0.0 | 1% |

Commands per minute on the same stretches. Blows are Stomp, Horn Toss, Roar and Shake them off.

| Style | Land | Rest | Haste | Feeding | Scratching | Blows | Holding on | Tokens | Horn | Building | Road fires | Caps |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| careful | Meadowlands | 0.39 | 0.02 | 0.82 | 2.07 | 0.83 | 0.20 | 2.66 | 0.04 | 0.55 | 0.03 | 0.00 |
| careful | High Fells | 0.37 | 0.02 | 0.88 | 1.86 | 0.88 | 0.18 | 1.89 | 0.08 | 0.28 | 0.02 | 0.00 |
| careful | Fallen City | 0.70 | 0.00 | 0.81 | 1.73 | 0.30 | 0.43 | 1.69 | 0.00 | 0.42 | 0.03 | 0.01 |
| careful | Dune Sea | 1.39 | 0.90 | 1.10 | 1.88 | 1.76 | 0.23 | 2.12 | 0.21 | 0.21 | 0.02 | 0.00 |
| careful | Sporewood | 0.41 | 0.00 | 1.14 | 1.69 | 0.86 | 1.54 | 1.91 | 0.06 | 0.44 | 0.01 | 2.09 |
| careful | Shallow Sea | 0.56 | 0.00 | 1.31 | 1.35 | 0.58 | 0.15 | 3.35 | 0.02 | 0.37 | 0.00 | 0.00 |
| newcomer | Meadowlands | 0.43 | 0.02 | 0.57 | 1.44 | 0.74 | 0.18 | 2.27 | 0.05 | 0.28 | 0.05 | 0.00 |
| newcomer | High Fells | 0.23 | 0.04 | 0.67 | 1.50 | 0.97 | 0.17 | 1.99 | 0.12 | 0.25 | 0.03 | 0.00 |
| newcomer | Fallen City | 0.41 | 0.06 | 0.53 | 1.43 | 0.37 | 0.12 | 2.00 | 0.13 | 0.22 | 0.04 | 0.00 |
| newcomer | Dune Sea | 0.42 | 0.06 | 0.88 | 1.23 | 1.07 | 0.13 | 2.12 | 0.17 | 0.13 | 0.02 | 0.00 |
| newcomer | Sporewood | 0.30 | 0.03 | 0.85 | 1.39 | 0.70 | 0.31 | 1.34 | 0.08 | 0.26 | 0.07 | 0.00 |
| newcomer | Shallow Sea | 0.30 | 0.02 | 1.08 | 0.91 | 0.88 | 0.11 | 3.00 | 0.03 | 0.15 | 0.02 | 0.00 |

- **Meadowlands and High Fells**: 1 of 11 values differ by at least half: Building.
- **Meadowlands and Fallen City**: 4 of 11 values differ by at least half: Rest, Blows, Holding on, Tokens.
- **Meadowlands and Dune Sea**: 5 of 11 values differ by at least half: Rest, Haste, Blows, Horn, Building.
- **Meadowlands and Sporewood**: 2 of 11 values differ by at least half: Holding on, Caps.
- **Meadowlands and Shallow Sea**: 3 of 11 values differ by at least half: Feeding, Scratching, Building.
- **High Fells and Fallen City**: 3 of 11 values differ by at least half: Rest, Blows, Holding on.
- **High Fells and Dune Sea**: 4 of 11 values differ by at least half: Rest, Haste, Blows, Horn.
- **High Fells and Sporewood**: 3 of 11 values differ by at least half: Holding on, Building, Caps.
- **High Fells and Shallow Sea**: 3 of 11 values differ by at least half: Rest, Blows, Tokens.
- **Fallen City and Dune Sea**: 6 of 11 values differ by at least half: Rest, Haste, Blows, Holding on, Horn, Building.
- **Fallen City and Sporewood**: 4 of 11 values differ by at least half: Rest, Blows, Holding on, Caps.
- **Fallen City and Shallow Sea**: 4 of 11 values differ by at least half: Feeding, Blows, Holding on, Tokens.
- **Dune Sea and Sporewood**: 7 of 11 values differ by at least half: Rest, Haste, Blows, Holding on, Horn, Building, Caps.
- **Dune Sea and Shallow Sea**: 6 of 11 values differ by at least half: Rest, Haste, Blows, Tokens, Horn, Building.
- **Sporewood and Shallow Sea**: 3 of 11 values differ by at least half: Holding on, Tokens, Caps.

The fork experiment: the careful player travels, and at every fork the same moment is played to its end 4 times with each way. “Points” and “Arrived” (of 100) say how much more the first way brought on average, “chosen well” how often the player took the better one.

| Between | Forks | better: the first | the second | Points | Arrived | chosen well |
| --- | --- | --- | --- | --- | --- | --- |
| **Meadowlands or High Fells** | 15 | 60% | 40% | +0 | -3 | 40% |
| **Meadowlands or Fallen City** | 9 | 11% | 89% | -110 | -3 | 56% |
| **Meadowlands or Dune Sea** | 12 | 25% | 75% | +31 | 0 | 58% |
| **Meadowlands or Sporewood** | 23 | 48% | 52% | -17 | -2 | 48% |
| **Meadowlands or Shallow Sea** | 25 | 80% | 20% | +55 | +2 | 80% |
| **High Fells or Fallen City** | 29 | 34% | 66% | -42 | 0 | 48% |
| **High Fells or Dune Sea** | 20 | 40% | 60% | -74 | +1 | 55% |
| **High Fells or Sporewood** | 26 | 35% | 62% | -116 | -8 | 52% |
| **High Fells or Shallow Sea** | 36 | 53% | 47% | +4 | -1 | 58% |
| **Fallen City or Dune Sea** | 9 | 67% | 33% | +19 | 0 | 33% |
| **Fallen City or Sporewood** | 45 | 44% | 56% | +4 | +1 | 42% |
| **Fallen City or Shallow Sea** | 19 | 68% | 32% | +42 | -3 | 68% |
| **Dune Sea or Sporewood** | 19 | 47% | 53% | -13 | +1 | 42% |
| **Dune Sea or Shallow Sea** | 27 | 52% | 48% | -21 | -3 | 52% |
| **Sporewood or Shallow Sea** | 36 | 58% | 42% | +29 | -1 | 58% |

## Tension

- **Idle time** of the careful player and the newcomer: 0.9 times in ten minutes nothing happens for longer than 40 seconds that one would have to decide or look at. The longest gap of a game lasts 55 seconds in the median. Sites, which come every 15 seconds, are not counted.
- **The first three minutes:** In 0 of 1001 games somebody is lost there, not counting lives given at the Blood Altar.
- **Blows of the beast:** Stomp 7.3 per game (83% hit), Horn Toss 4.4 per game (91% hit), Roar 1.9 per game (74% hit), Shake them off 1.2 per game (77% hit).
- **The pitch kettle:** In 276 attacks somebody climbs up while a manned kettle stands there. In 62% of them it is poured, and it hits 2.5 climbers on average.
- **The burning road**, fires per game: careful 0.7, newcomer 1.2, greedy 2.1, racer 1.8, builder 1.5, warlike 0.5, red way 0.8, bloodlust 0.6, aimless 0.7.
- **The Red Way:** In the median the beast is Stained on stretch 2 (90 of 91), Crimson on stretch 5 (87 of 91), and the Red Colossus on stretch 7 (62 of 91).
- **The Wyrm** comes in 580 of 1001 games, and on 98 of 100 journeys that reach the valley.

## The second journey

Whoever has arrived travels on with the same town. So many make it again: careful 40 of 86, newcomer 19 of 48, greedy 0 of 57, racer 0 of 8, town only 1 of 11, builder 11 of 63, warlike 24 of 72, red way 23 of 78.

## What came up

28 of 29 commands (never: LetGrow), all 15 buildings, 6 of 7 improvements (never: Lodge), all 14 attackers, 22 of 23 ways to die (never: LeftBehind), all 34 encounters, 100 of 102 answers (never: (BellRope, 0), (ItPasses, 2)), 112 of 115 endings (never: ChoirThawed, BellRung, GreatPassed).
