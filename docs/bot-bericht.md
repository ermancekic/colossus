# Bot report

Written by `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Do not change it by hand. Every style of play gets the same worlds. The players see only what the interface shows, look at it every one to seven seconds, miss some of it, and need a moment for every click (`crates/cli/src/player`).

## What the numbers say

Of 100 games, so many arrive: careful 89, red way 80, warlike 66, newcomer 45, builder 44, greedy 21, racer 11, town only 11, bloodlust 0, aimless 0, does nothing 0.
A single bad habit takes the careful player from 88 down to 0 at worst (“never feeds”). The game forgives “always takes the short way” most easily: 92 arrive, with 3.2 dead instead of 3.5.
When the careful player or the newcomer loses, 98% of the time it is after minute 12, and after 15 setbacks in the median, not because of a single blow.

## Styles of play

Shares in percent, everything else medians. “People”, “Dead” and “Health” (of the beast) are for the games that arrived, in brackets for all of them. “Near” counts how often its anger stood above 70% and passed again.

| Style | Games | Arrived | red | Beast dead | abandoned | Minutes | People | Dead | Health | Buildings | Improved | Fights | Shakes + near |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| careful | 91 | 89 | 0 | 9 | 2 | 25.3 | 12 (12) | 3 (3) | 92% | 15 | 2.0 | 8 | 0.1 + 0.8 |
| newcomer | 91 | 45 | 0 | 31 | 24 | 25.0 | 8 (6) | 6 (7) | 85% | 13 | 0.4 | 7 | 0.9 + 1.2 |
| greedy | 91 | 21 | 0 | 78 | 1 | 25.3 | 14 (14) | 4 (5) | 90% | 16 | 1.2 | 7 | 1.2 + 1.1 |
| racer | 91 | 11 | 0 | 55 | 34 | 22.1 | 8 (5) | 4 (6) | 87% | 14 | 0.3 | 6 | 0.5 + 0.5 |
| town only | 91 | 11 | 0 | 43 | 46 | 23.3 | 7 (2) | 7 (10) | 77% | 4 | 0.5 | 5 | 3.3 + 2.3 |
| builder | 91 | 44 | 0 | 38 | 18 | 26.6 | 11 (10) | 5 (7) | 92% | 18 | 2.7 | 6 | 0.4 + 0.7 |
| warlike | 91 | 66 | 0 | 27 | 7 | 24.9 | 10 (10) | 2 (3) | 89% | 15 | 1.0 | 9 | 0.4 + 0.7 |
| red way | 91 | 80 | 58 | 12 | 8 | 24.8 | 8 (8) | 7 (7) | 48% | 14 | 1.8 | 8 | 0.9 + 1.7 |
| bloodlust | 91 | 0 | 0 | 98 | 2 | 10.1 | – (7) | – (4) | – | 10 | 0.0 | 1 | 4.7 + 4.0 |
| aimless | 91 | 0 | 0 | 9 | 91 | 10.0 | – (0) | – (6) | – | 2 | 0.4 | 1 | 0.7 + 0.5 |
| does nothing | 91 | 0 | 0 | 81 | 19 | 10.4 | – (4) | – (2) | – | 2 | 0.0 | 1 | 5.3 + 3.5 |

## When games end

3 minutes per bar, the upper line arrivals, the lower line defeats.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
careful         ·  ·  ·  ·  ·  ·  ·  ▄  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▂  ·  ▄  █  ▆  ·  ·  ·  ·  ·
newcomer        ·  ·  ·  ·  ·  ·  ·  ▂  █  ▂  ·  ·  ·  ·  ·
                ·  ▁  ·  ·  ▁  ▂  ▄  ▆  █  ▅  ·  ·  ·  ·  ·
greedy          ·  ·  ·  ·  ·  ·  ·  ▁  █  ▄  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▁  ▄  ▄  █  ▄  ▁  ·  ·  ·  ·
racer           ·  ·  ·  ·  ·  ·  ·  ▂  █  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ▂  ▂  ▆  █  ▅  ▁  ·  ·  ·  ·  ·
town only       ·  ·  ·  ·  ·  ·  ·  ·  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ▂  ▄  ▅  █  ▇  ▁  ·  ·  ·  ·  ·
builder         ·  ·  ·  ·  ·  ·  ·  ·  █  █  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▂  ▁  ▄  █  █  ▁  ·  ·  ·  ·
warlike         ·  ·  ·  ·  ·  ·  ·  ▅  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▆  █  █  ▃  ·  ·  ·  ·  ·
red way         ·  ·  ·  ·  ·  ·  ▁  ▄  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ·  █  ▇  ▃  ·  ·  ·  ·  ·
bloodlust       ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  █  █  ▄  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·
aimless         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ▆  █  ▃  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·
does nothing    ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ▁  █  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## What people die of

Losses per game and their most frequent causes.

| Style | per game | Causes |
| --- | --- | --- |
| careful | 3.6 | slain 42%, stayed behind 16%, the Wyrm 13%, frozen 7%, walked away 5% |
| newcomer | 7.4 | stayed behind 51%, slain 26%, the Wyrm 7%, frozen 5%, fever 3% |
| greedy | 5.8 | slain 23%, starved 21%, stayed behind 18%, frozen 16%, fever 7% |
| racer | 7.0 | slain 48%, frozen 21%, starved 12%, stayed behind 10%, the Wyrm 3% |
| town only | 10.3 | stayed behind 34%, slain 33%, frozen 14%, walked away 6%, shot 5% |
| builder | 7.8 | slain 38%, stayed behind 33%, frozen 11%, the Wyrm 5%, shot 4% |
| warlike | 4.0 | slain 33%, starved 33%, shot 7%, stayed behind 5%, fever 5% |
| red way | 7.5 | given to the altar 55%, slain 20%, stayed behind 6%, devoured 5%, the Wyrm 3% |
| bloodlust | 4.8 | given to the altar 90%, slain 6%, frozen 2%, devoured 1%, went alone 1% |
| aimless | 6.0 | starved 73%, stayed behind 8%, frozen 7%, walked away 4%, slain 3% |
| does nothing | 2.5 | stayed behind 38%, slain 26%, fell 17%, starved 12%, walked away 4% |

## Single decisions

The careful player with exactly one habit changed, in the same 100 worlds.

| This player … | Arrived | Minutes | People | Dead | Health | Shakes |
| --- | --- | --- | --- | --- | --- | --- |
| changes nothing | 88% | 25.3 | 11.9 | 3.5 | 81% | 0.1 |
| never rests | 87% | 24.9 | 11.8 | 3.4 | 64% | 0.2 |
| never feeds | 0% | 14.7 | 11.9 | 1.1 | 0% | 0.2 |
| always hurries | 11% | 22.9 | 6.9 | 4.9 | 12% | 0.3 |
| ignores the balance | 54% | 25.7 | 10.0 | 4.4 | 48% | 0.4 |
| builds no defense | 72% | 24.9 | 7.7 | 8.1 | 83% | 0.2 |
| goes without a pitch kettle | 83% | 25.0 | 11.1 | 3.5 | 80% | 0.2 |
| never calls anybody back | 87% | 25.3 | 12.1 | 3.6 | 80% | 0.1 |
| walks through every night | 81% | 25.0 | 11.3 | 3.8 | 77% | 0.1 |
| ignores the weather | 88% | 25.0 | 11.5 | 3.6 | 82% | 0.1 |
| ignores the heat | 79% | 25.5 | 11.3 | 3.3 | 72% | 0.2 |
| holds nobody at the edge of the wood | 83% | 24.4 | 8.5 | 7.9 | 88% | 0.1 |
| goes heavy into every deep | 89% | 25.3 | 11.9 | 3.5 | 82% | 0.1 |
| always takes the short way | 92% | 24.2 | 11.1 | 3.2 | 83% | 0.1 |
| does nothing about the fever | 85% | 25.2 | 10.9 | 5.3 | 84% | 0.2 |
| gives one life at the Blood Altar | 85% | 24.5 | 9.3 | 4.5 | 83% | 0.1 |

## Lands

The careful player with one fixed rule for every fork, in the same worlds.

| This player takes the way … | Games | Arrived | Minutes | People | Dead | Health | Points |
| --- | --- | --- | --- | --- | --- | --- | --- |
| as it fits | 100 | 88% | 25.1 | 11.9 | 3.5 | 81% | 1499 |
| always Meadowlands | 100 | 88% | 25.2 | 11.9 | 3.6 | 80% | 1494 |
| always High Fells | 100 | 90% | 24.6 | 11.9 | 3.2 | 80% | 1508 |
| always Fallen City | 100 | 87% | 25.2 | 12.0 | 3.3 | 81% | 1484 |
| always Dune Sea | 100 | 89% | 25.2 | 11.8 | 3.6 | 81% | 1516 |
| always Sporewood | 100 | 87% | 25.5 | 11.7 | 3.7 | 82% | 1484 |
| always Shallow Sea | 100 | 91% | 25.4 | 11.2 | 2.8 | 86% | 1474 |
| never Meadowlands | 100 | 91% | 24.4 | 10.7 | 3.1 | 85% | 1463 |
| never High Fells | 100 | 89% | 26.4 | 11.7 | 3.5 | 86% | 1510 |
| never Fallen City | 100 | 87% | 26.5 | 10.8 | 3.6 | 80% | 1437 |
| never Dune Sea | 100 | 90% | 25.5 | 12.7 | 2.4 | 79% | 1494 |
| never Sporewood | 100 | 93% | 25.2 | 11.6 | 2.7 | 86% | 1531 |
| never Shallow Sea | 100 | 89% | 25.1 | 12.0 | 3.4 | 82% | 1514 |
| many lands | 100 | 95% | 25.3 | 11.3 | 3.1 | 87% | 1520 |

Always through the Fallen City, as often as possible: quiet means walking, standing and listening, late means standing still only once they are among us, loud means walking on and fighting until nobody is left to wake.

| Style | Games | Arrived | Minutes | People | Dead | Health | Points |
| --- | --- | --- | --- | --- | --- | --- | --- |
| careful, quiet | 100 | 87% | 25.2 | 12.0 | 3.3 | 81% | 1484 |
| careful, late | 100 | 90% | 25.2 | 12.4 | 2.9 | 81% | 1545 |
| careful, loud | 100 | 66% | 23.8 | 8.1 | 6.5 | 82% | 1176 |
| warlike, quiet | 100 | 54% | 24.1 | 10.3 | 3.4 | 47% | 1124 |
| warlike, late | 100 | 46% | 24.0 | 9.0 | 4.3 | 40% | 1024 |
| warlike, loud | 100 | 62% | 24.0 | 8.8 | 4.6 | 56% | 1128 |
| unarmed, quiet | 100 | 75% | 24.6 | 8.3 | 7.8 | 79% | 1223 |
| unarmed, late | 100 | 74% | 24.3 | 8.7 | 7.4 | 82% | 1283 |
| unarmed, loud | 100 | 19% | 19.1 | 1.5 | 12.9 | 86% | 492 |

And for each stretch there: minutes, share of the time standing, lead in seconds, dead, how often somebody broke down badly wounded, the mean spirit, how many sleepwalkers came and how many of them were woken, how often a group got up, how many groups came then on average, and how often the city was empty in the end.

| Style | Minutes | stands | Lead | Dead | badly wounded | Spirit | Sleepwalkers | woken | got up | Groups | empty |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| careful, quiet | 3.1 | 19% | -39 | 0.1 | 0.1 | 78% | 0.7 | 14% | 1% | 2.0 | 0% |
| careful, late | 3.0 | 26% | -42 | 0.2 | 0.1 | 77% | 1.8 | 87% | 50% | 1.1 | 0% |
| careful, loud | 2.5 | 19% | -15 | 1.4 | 5.1 | 74% | 0.5 | 90% | 96% | 2.6 | 71% |
| warlike, quiet | 3.2 | 22% | -45 | 0.6 | 0.1 | 73% | 0.8 | 8% | 2% | 2.0 | 0% |
| warlike, late | 3.2 | 27% | -50 | 0.4 | 0.1 | 73% | 2.0 | 74% | 49% | 1.2 | 0% |
| warlike, loud | 2.7 | 19% | -20 | 0.7 | 2.1 | 71% | 0.6 | 85% | 100% | 2.7 | 89% |
| unarmed, quiet | 3.2 | 20% | -44 | 0.3 | 0.2 | 74% | 0.9 | 16% | 1% | 2.0 | 0% |
| unarmed, late | 3.1 | 28% | -47 | 0.2 | 0.1 | 75% | 2.2 | 85% | 68% | 1.3 | 0% |
| unarmed, loud | 2.3 | 15% | -7 | 4.8 | 8.6 | 67% | 0.6 | 88% | 99% | 2.6 | 35% |

The same from stretch to stretch: the dead, and in brackets the badly wounded.

| Style | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| careful, quiet | 0.0 (0.0) | 0.0 (0.0) | 0.0 (0.0) | 0.0 (0.2) | 0.2 (0.2) | 0.2 (0.1) | 0.0 (0.1) |
| careful, late | 0.0 (0.0) | 0.0 (0.0) | 0.0 (0.0) | 0.4 (0.1) | 0.2 (0.1) | 0.1 (0.0) | 0.1 (0.0) |
| careful, loud | 0.0 (5.6) | 0.0 (4.8) | 0.1 (4.0) | 0.7 (3.6) | 2.7 (7.4) | 3.5 (7.0) | 5.1 (10.2) |
| warlike, quiet | 0.0 (0.0) | 0.0 (0.0) | 0.0 (0.0) | 0.7 (0.1) | 1.2 (0.1) | 0.4 (0.1) | 0.4 (0.0) |
| warlike, late | 0.0 (0.0) | 0.0 (0.0) | 0.0 (0.0) | 0.5 (0.2) | 0.9 (0.0) | 0.1 (0.2) | 1.0 (0.4) |
| warlike, loud | 0.0 (0.5) | 0.0 (0.8) | 0.0 (0.5) | 0.8 (1.3) | 0.9 (3.4) | 1.5 (4.8) | 1.6 (6.2) |
| unarmed, quiet | 0.0 (0.0) | 0.0 (0.0) | 0.0 (0.0) | 0.3 (0.3) | 0.3 (0.3) | 0.1 (0.0) | 0.4 (0.0) |
| unarmed, late | 0.0 (0.0) | 0.0 (0.0) | 0.0 (0.0) | 0.0 (0.1) | 0.7 (0.1) | 0.2 (0.0) | 0.3 (0.1) |
| unarmed, loud | 0.0 (5.8) | 0.0 (8.9) | 1.9 (5.9) | 5.3 (8.2) | 6.7 (9.8) | 7.9 (9.8) | 8.3 (11.7) |

Always through the Dune Sea, as often as possible: in haste means running from shade to shade and never stopping as long as the beast can run, calm means resting in every shade, also beside the mounds, at night means waiting for the evening in an empty shade and then walking through.

| Style | Games | Arrived | Minutes | People | Dead | Health | Points |
| --- | --- | --- | --- | --- | --- | --- | --- |
| careful, in haste | 100 | 88% | 24.8 | 11.4 | 3.2 | 83% | 1493 |
| careful, calm | 100 | 87% | 25.5 | 11.7 | 3.3 | 81% | 1493 |
| careful, at night | 100 | 88% | 25.3 | 11.8 | 3.6 | 79% | 1496 |
| warlike, in haste | 100 | 68% | 24.1 | 8.7 | 4.8 | 61% | 1175 |
| warlike, calm | 100 | 64% | 24.4 | 9.4 | 4.2 | 57% | 1187 |
| warlike, at night | 100 | 72% | 24.3 | 10.0 | 3.1 | 63% | 1265 |
| unarmed, in haste | 100 | 67% | 23.5 | 6.7 | 8.8 | 85% | 1100 |
| unarmed, calm | 100 | 57% | 23.7 | 6.2 | 9.7 | 81% | 1009 |
| unarmed, at night | 100 | 66% | 24.2 | 8.0 | 8.1 | 78% | 1164 |

And for each stretch there: minutes, share of the time standing, lead in seconds, how food and strength changed, the greatest heat, how many fainted, how often the beast lay down, how many of the Dry got up, what they drank, dead, and how often somebody broke down badly wounded.

| Style | Minutes | stands | Lead | Food | Strength | Heat | fainted | lay down | got up | drunk | Dead | badly wounded |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| careful, in haste | 3.2 | 24% | +9 | -10 | -13 | 54% | 0.3 | 0.0 | 14.7 | 1.8 | 0.9 | 1.0 |
| careful, calm | 3.8 | 31% | -25 | -2 | +6 | 43% | 0.1 | 0.0 | 12.9 | 1.7 | 0.8 | 0.9 |
| careful, at night | 3.6 | 28% | -12 | -7 | +4 | 47% | 0.2 | 0.0 | 15.7 | 1.3 | 0.9 | 0.9 |
| warlike, in haste | 3.1 | 21% | +15 | -8 | -9 | 50% | 0.2 | 0.0 | 14.2 | 0.4 | 0.7 | 0.7 |
| warlike, calm | 3.7 | 30% | -22 | -8 | +5 | 41% | 0.0 | 0.0 | 12.1 | 0.3 | 0.7 | 0.5 |
| warlike, at night | 3.4 | 26% | -3 | -9 | +4 | 43% | 0.0 | 0.0 | 15.1 | 0.1 | 0.5 | 0.6 |
| unarmed, in haste | 3.0 | 20% | +17 | -16 | -19 | 58% | 0.5 | 0.1 | 14.2 | 1.9 | 1.4 | 1.7 |
| unarmed, calm | 3.5 | 29% | -18 | -13 | +0 | 41% | 0.0 | 0.0 | 12.6 | 5.3 | 2.4 | 2.8 |
| unarmed, at night | 3.3 | 23% | -1 | -14 | -7 | 49% | 0.2 | 0.0 | 14.7 | 3.0 | 1.5 | 1.9 |

The same from stretch to stretch: the dead, and in brackets the badly wounded.

| Style | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| careful, in haste | 0.0 (0.0) | 0.0 (0.5) | 1.1 (0.7) | 0.7 (0.3) | 1.5 (1.4) | 1.9 (1.9) | 0.4 (0.8) |
| careful, calm | 0.0 (0.0) | 0.1 (0.7) | 0.8 (0.3) | 0.6 (0.6) | 1.4 (1.2) | 1.6 (1.4) | 1.6 (2.3) |
| careful, at night | 0.0 (0.0) | 0.0 (0.7) | 0.8 (0.3) | 0.4 (0.6) | 1.6 (1.3) | 1.5 (1.4) | 1.1 (1.2) |
| warlike, in haste | 0.0 (0.0) | 0.0 (0.5) | 0.7 (0.4) | 0.3 (0.1) | 1.5 (0.9) | 1.2 (0.9) | 3.1 (3.1) |
| warlike, calm | 0.0 (0.0) | 0.0 (0.4) | 0.7 (0.2) | 0.1 (0.1) | 1.6 (0.8) | 1.0 (0.7) | 1.3 (1.3) |
| warlike, at night | 0.0 (0.0) | 0.0 (0.6) | 0.7 (0.5) | 0.6 (0.0) | 0.7 (0.4) | 1.0 (1.0) | 1.2 (1.1) |
| unarmed, in haste | 0.0 (0.0) | 0.3 (0.9) | 0.8 (0.7) | 3.1 (3.9) | 2.5 (2.7) | 2.3 (2.2) | 5.0 (4.6) |
| unarmed, calm | 0.0 (0.0) | 0.2 (1.4) | 0.8 (1.0) | 7.0 (7.2) | 3.5 (3.4) | 5.5 (5.5) | 4.0 (3.5) |
| unarmed, at night | 0.0 (0.0) | 0.1 (0.8) | 0.8 (0.9) | 4.2 (3.9) | 2.0 (2.2) | 3.6 (4.0) | 3.3 (3.6) |

Means per stretch, only stretches 3 to 7. “Stands” is the share of the time in which the beast rests or lies. For the goods: what was gathered, and in brackets how the stores changed. Strength, health and mean anger in percentage points, the lead in seconds.

| Style | Land | Share | Minutes | stands | Wood | Stone | Food | Herbs | Strength | Health | Lead | People | Dead | Fights | Anger | Shakes | ends here |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| careful | Meadowlands | 24% | 4.2 | 23% | 41 (+7) | 2 (-2) | 95 (+7) | 1 (-1) | -2 | -1 | -45 | 1.0 | 0.6 | 1.3 | 3.8 | 0.0 | 1% |
| careful | High Fells | 16% | 2.7 | 20% | 8 (-4) | 5 (+4) | 38 (-12) | 1 (+0) | -11 | -4 | -29 | 0.4 | 0.3 | 0.9 | 4.5 | 0.0 | 1% |
| careful | Fallen City | 19% | 3.0 | 20% | 18 (+3) | 9 (+6) | 51 (+3) | 0 (+5) | +21 | -1 | -36 | 1.0 | 0.1 | 0.4 | 3.5 | 0.0 | 0% |
| careful | Dune Sea | 24% | 3.4 | 26% | 6 (-4) | 5 (+4) | 65 (-4) | 0 (+0) | 0 | -2 | -1 | -0.6 | 1.0 | 2.6 | 2.8 | 0.0 | 2% |
| careful | Sporewood | 16% | 3.2 | 13% | 26 (+3) | 3 (-1) | 97 (+16) | 4 (-5) | -36 | -1 | -15 | 0.1 | 0.8 | 0.8 | 1.7 | 0.0 | 0% |
| careful | Shallow Sea | 1% | 3.7 | 18% | 8 (-12) | 0 (-4) | 92 (+2) | 1 (-2) | -6 | 0 | -18 | 0.5 | 0.0 | 1.5 | 0.0 | 0.0 | 0% |
| newcomer | Meadowlands | 14% | 4.3 | 22% | 29 (+3) | 2 (-2) | 70 (-6) | 1 (+0) | +7 | -4 | -47 | 0.7 | 1.1 | 1.0 | 6.5 | 0.1 | 3% |
| newcomer | High Fells | 15% | 2.8 | 19% | 6 (-3) | 5 (+3) | 32 (-17) | 1 (+1) | -15 | -12 | -41 | 0.2 | 0.5 | 0.9 | 9.8 | 0.3 | 6% |
| newcomer | Fallen City | 16% | 3.2 | 23% | 15 (+2) | 6 (+5) | 44 (-1) | 0 (+4) | +25 | -4 | -49 | 1.0 | 0.2 | 0.8 | 6.4 | 0.1 | 4% |
| newcomer | Dune Sea | 19% | 3.4 | 25% | 2 (-2) | 4 (+4) | 36 (-22) | 1 (+1) | -16 | -7 | -11 | -0.7 | 1.1 | 2.4 | 6.5 | 0.1 | 6% |
| newcomer | Sporewood | 16% | 3.3 | 17% | 18 (+1) | 1 (0) | 71 (+9) | 3 (+2) | -9 | -3 | -25 | -3.0 | 3.6 | 0.7 | 6.3 | 0.1 | 6% |
| newcomer | Shallow Sea | 21% | 3.6 | 17% | 9 (-7) | 0 (-5) | 69 (-15) | 2 (-5) | -8 | -5 | -23 | 0.2 | 0.2 | 1.1 | 4.6 | 0.1 | 8% |

Commands per minute on the same stretches. Blows are Stomp, Horn Toss, Roar and Shake them off.

| Style | Land | Rest | Haste | Feeding | Scratching | Blows | Holding on | Tokens | Horn | Building | Road fires | Caps |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| careful | Meadowlands | 0.67 | 0.03 | 0.83 | 1.85 | 0.59 | 0.19 | 2.34 | 0.05 | 0.36 | 0.03 | 0.00 |
| careful | High Fells | 0.56 | 0.03 | 0.77 | 1.99 | 0.85 | 0.11 | 1.36 | 0.07 | 0.17 | 0.03 | 0.00 |
| careful | Fallen City | 0.71 | 0.00 | 0.76 | 1.75 | 0.31 | 0.35 | 1.46 | 0.00 | 0.26 | 0.01 | 0.00 |
| careful | Dune Sea | 1.37 | 0.59 | 1.21 | 1.97 | 1.52 | 0.18 | 1.74 | 0.24 | 0.22 | 0.01 | 0.00 |
| careful | Sporewood | 0.87 | 0.00 | 1.33 | 1.85 | 0.90 | 1.59 | 1.70 | 0.07 | 0.35 | 0.03 | 2.03 |
| careful | Shallow Sea | 0.94 | 0.00 | 1.01 | 1.48 | 0.67 | 0.13 | 2.89 | 0.07 | 0.34 | 0.00 | 0.00 |
| newcomer | Meadowlands | 0.45 | 0.01 | 0.61 | 1.38 | 0.60 | 0.19 | 2.17 | 0.06 | 0.26 | 0.01 | 0.00 |
| newcomer | High Fells | 0.34 | 0.01 | 0.75 | 1.80 | 0.82 | 0.23 | 1.99 | 0.07 | 0.13 | 0.01 | 0.00 |
| newcomer | Fallen City | 0.49 | 0.01 | 0.64 | 1.15 | 0.29 | 0.12 | 1.72 | 0.10 | 0.23 | 0.01 | 0.00 |
| newcomer | Dune Sea | 0.52 | 0.04 | 0.85 | 1.63 | 1.10 | 0.14 | 1.63 | 0.20 | 0.08 | 0.01 | 0.00 |
| newcomer | Sporewood | 0.31 | 0.00 | 0.88 | 1.31 | 0.69 | 0.30 | 1.31 | 0.09 | 0.23 | 0.02 | 0.00 |
| newcomer | Shallow Sea | 0.40 | 0.02 | 0.95 | 1.05 | 0.79 | 0.21 | 3.15 | 0.02 | 0.16 | 0.02 | 0.00 |

- **Meadowlands and High Fells**: 2 of 11 values differ by at least half: Tokens, Building.
- **Meadowlands and Fallen City**: 3 of 11 values differ by at least half: Blows, Holding on, Tokens.
- **Meadowlands and Dune Sea**: 5 of 11 values differ by at least half: Rest, Haste, Blows, Horn, Building.
- **Meadowlands and Sporewood**: 4 of 11 values differ by at least half: Feeding, Blows, Holding on, Caps.
- **Meadowlands and Shallow Sea**: 0 of 11 values differ by at least half.
- **High Fells and Fallen City**: 2 of 11 values differ by at least half: Blows, Holding on.
- **High Fells and Dune Sea**: 5 of 11 values differ by at least half: Rest, Haste, Feeding, Blows, Horn.
- **High Fells and Sporewood**: 5 of 11 values differ by at least half: Rest, Feeding, Holding on, Building, Caps.
- **High Fells and Shallow Sea**: 3 of 11 values differ by at least half: Rest, Tokens, Building.
- **Fallen City and Dune Sea**: 6 of 11 values differ by at least half: Rest, Haste, Feeding, Blows, Holding on, Horn.
- **Fallen City and Sporewood**: 4 of 11 values differ by at least half: Feeding, Blows, Holding on, Caps.
- **Fallen City and Shallow Sea**: 3 of 11 values differ by at least half: Blows, Holding on, Tokens.
- **Dune Sea and Sporewood**: 7 of 11 values differ by at least half: Rest, Haste, Blows, Holding on, Horn, Building, Caps.
- **Dune Sea and Shallow Sea**: 5 of 11 values differ by at least half: Haste, Blows, Tokens, Horn, Building.
- **Sporewood and Shallow Sea**: 3 of 11 values differ by at least half: Holding on, Tokens, Caps.

The fork experiment: the careful player travels, and at every fork the same moment is played to its end 4 times with each way. “Points” and “Arrived” (of 100) say how much more the first way brought on average, “chosen well” how often the player took the better one.

| Between | Forks | better: the first | the second | Points | Arrived | chosen well |
| --- | --- | --- | --- | --- | --- | --- |
| **Meadowlands or High Fells** | 16 | 75% | 25% | +32 | +2 | 50% |
| **Meadowlands or Fallen City** | 9 | 11% | 89% | -110 | -6 | 33% |
| **Meadowlands or Dune Sea** | 13 | 69% | 31% | +81 | +2 | 77% |
| **Meadowlands or Sporewood** | 23 | 48% | 48% | -46 | -1 | 50% |
| **Meadowlands or Shallow Sea** | 23 | 57% | 43% | -56 | -15 | 57% |
| **High Fells or Fallen City** | 29 | 41% | 59% | -18 | -3 | 48% |
| **High Fells or Dune Sea** | 22 | 36% | 64% | -48 | -1 | 55% |
| **High Fells or Sporewood** | 25 | 60% | 40% | +54 | +4 | 56% |
| **High Fells or Shallow Sea** | 33 | 67% | 33% | +45 | +2 | 67% |
| **Fallen City or Dune Sea** | 10 | 50% | 50% | +23 | 0 | 40% |
| **Fallen City or Sporewood** | 41 | 59% | 41% | +8 | -1 | 49% |
| **Fallen City or Shallow Sea** | 25 | 60% | 40% | +1 | -8 | 64% |
| **Dune Sea or Sporewood** | 16 | 56% | 44% | +81 | +3 | 56% |
| **Dune Sea or Shallow Sea** | 28 | 54% | 46% | -22 | -3 | 54% |
| **Sporewood or Shallow Sea** | 37 | 54% | 43% | -77 | -12 | 53% |

## Tension

- **Idle time** of the careful player and the newcomer: 1.2 times in ten minutes nothing happens for longer than 40 seconds that one would have to decide or look at. The longest gap of a game lasts 60 seconds in the median. Sites, which come every 15 seconds, are not counted.
- **The first three minutes:** In 0 of 1001 games somebody is lost there, not counting lives given at the Blood Altar.
- **Blows of the beast:** Stomp 6.7 per game (81% hit), Horn Toss 4.0 per game (90% hit), Roar 1.8 per game (73% hit), Shake them off 1.1 per game (74% hit).
- **The pitch kettle:** In 236 attacks somebody climbs up while a manned kettle stands there. In 72% of them it is poured, and it hits 2.2 climbers on average.
- **The burning road**, fires per game: careful 0.9, newcomer 0.6, greedy 2.9, racer 1.6, builder 1.3, warlike 0.7, red way 0.7, bloodlust 0.4, aimless 0.6.
- **The Red Way:** In the median the beast is Stained on stretch 2 (91 of 91), Crimson on stretch 4 (89 of 91), and the Red Colossus on stretch 6 (67 of 91).
- **The Wyrm** comes in 549 of 1001 games, and on 97 of 100 journeys that reach the valley.

## The second journey

Whoever has arrived travels on with the same town. So many make it again: careful 46 of 81, newcomer 16 of 41, greedy 2 of 19, racer 0 of 10, town only 4 of 10, builder 6 of 40, warlike 6 of 60, red way 9 of 73.

## What came up

28 of 29 commands (never: LetGrow), all 15 buildings, 6 of 7 improvements (never: Lodge), all 14 attackers, all 23 ways to die, all 34 encounters, 100 of 102 answers (never: (BellRope, 0), (NobodyDiesHere, 0)), 113 of 115 endings (never: BellRung, BedsTreated).
