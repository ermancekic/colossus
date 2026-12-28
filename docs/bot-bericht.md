# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: sorgfältig 86, roter Weg 76, kriegerisch 74, Baumeister 45, Neuling 42, Raser 23, gierig 16, nur die Stadt 12, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 83 auf bis zu 2 (»füttert nie«). Am ehesten verzeiht das Spiel »opfert ein Mal am Blutaltar«: 91 kommen an, mit 4,1 statt 3,5 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 94 % nach Minute 12 und nach im Mittel 17 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Ausbau | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 86 | 0 | 10 | 4 | 25,5 | 12 (12) | 2 (3) | 96 % | 16 | 1,1 | 7 | 0,1 + 0,7 |
| Neuling | 91 | 42 | 0 | 30 | 29 | 25,4 | 9 (6) | 7 (8) | 83 % | 12 | 0,6 | 6 | 1,2 + 1,3 |
| gierig | 91 | 16 | 0 | 82 | 1 | 24,8 | 15 (13) | 4 (5) | 90 % | 16 | 1,0 | 7 | 1,4 + 1,2 |
| Raser | 91 | 23 | 0 | 42 | 35 | 23,7 | 8 (5) | 2 (6) | 89 % | 15 | 0,1 | 7 | 0,5 + 0,6 |
| nur die Stadt | 91 | 12 | 0 | 52 | 36 | 23,4 | 9 (2) | 5 (10) | 88 % | 3 | 0,9 | 5 | 3,3 + 2,4 |
| Baumeister | 91 | 45 | 0 | 42 | 13 | 27,1 | 11 (10) | 6 (7) | 85 % | 17 | 2,5 | 6 | 0,5 + 0,8 |
| kriegerisch | 91 | 74 | 0 | 18 | 9 | 24,7 | 10 (9) | 2 (3) | 92 % | 15 | 0,8 | 9 | 0,5 + 0,7 |
| roter Weg | 91 | 76 | 54 | 13 | 11 | 25,0 | 8 (7) | 7 (7) | 48 % | 13 | 1,5 | 8 | 1,0 + 1,5 |
| Blutrausch | 91 | 0 | 0 | 98 | 2 | 9,7 | – (7) | – (4) | – | 10 | 0,0 | 1 | 4,6 + 3,8 |
| planlos | 91 | 0 | 0 | 7 | 93 | 9,8 | – (0) | – (6) | – | 2 | 0,5 | 1 | 0,7 + 0,5 |
| tut nichts | 91 | 0 | 0 | 76 | 24 | 10,2 | – (5) | – (1) | – | 3 | 0,0 | 1 | 5,1 + 3,5 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ▁  ▄  █  ▃  ·  ·  ·  ·  ·
                ·  ·  ·  ▂  ·  ▄  ▂  ▄  █  ▆  ·  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ▁  ▂  █  █  ·  ·  ·  ·  ·
                ·  ▁  ·  ▁  ·  ▂  ▃  █  █  ▄  ▁  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ▁  █  ▅  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▄  ▆  █  █  ▆  ·  ·  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ▁  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ▁  ▅  ▆  █  ▇  ▃  ▁  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ▅  █  ·  ·  ·  ·  ·  ·
                ·  ▁  ·  ▁  ▁  ▃  ▄  ▆  █  ▂  ·  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  ▆  █  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▁  ▃  ▃  █  █  ▂  ·  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ·  ▄  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▂  ▅  ▇  █  ▂  ·  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ·  ▃  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▂  ▄  ▃  █  ▃  ▁  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  █  █  ▄  ▂  ▁  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  █  ▇  ▄  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  ▁  █  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 3,4 | erschlagen 32 %, geblieben 19 %, verhungert 15 %, fortgegangen 9 %, Fieber 7 % |
| Neuling | 8,0 | geblieben 44 %, erschlagen 24 %, verhungert 9 %, Fieber 8 %, Wurm 6 % |
| gierig | 5,1 | erschlagen 29 %, verhungert 20 %, geblieben 19 %, erfroren 10 %, Fieber 10 % |
| Raser | 6,6 | erschlagen 49 %, geblieben 15 %, verhungert 12 %, erfroren 9 %, Fieber 4 % |
| nur die Stadt | 10,2 | geblieben 36 %, erschlagen 31 %, erfroren 16 %, erschossen 5 %, fortgegangen 4 % |
| Baumeister | 7,5 | erschlagen 38 %, geblieben 36 %, erfroren 8 %, Wurm 6 %, erschossen 4 % |
| kriegerisch | 4,0 | erschlagen 42 %, verhungert 36 %, geblieben 4 %, fortgegangen 3 %, Wurm 3 % |
| roter Weg | 7,5 | geopfert 53 %, erschlagen 18 %, geblieben 8 %, verschlungen 5 %, erschossen 3 % |
| Blutrausch | 4,8 | geopfert 86 %, erschlagen 4 %, verhungert 2 %, geblieben 2 %, allein gegangen 2 % |
| planlos | 6,1 | verhungert 72 %, erfroren 7 %, geblieben 6 %, erschlagen 5 %, fortgegangen 4 % |
| tut nichts | 2,5 | geblieben 46 %, erschlagen 24 %, gestürzt 14 %, verhungert 9 %, fortgegangen 3 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 83 % | 25,3 | 10,8 | 3,5 | 80 % | 0,2 |
| rastet nie | 74 % | 24,4 | 10,2 | 3,3 | 61 % | 0,5 |
| füttert nie | 2 % | 14,2 | 12,1 | 0,8 | 2 % | 0,4 |
| eilt immer | 36 % | 25,5 | 7,3 | 4,2 | 37 % | 0,4 |
| achtet nicht auf die Balance | 33 % | 25,9 | 8,8 | 5,2 | 33 % | 0,9 |
| baut keine Verteidigung | 66 % | 25,0 | 6,9 | 8,8 | 77 % | 0,2 |
| verzichtet auf den Pechkessel | 84 % | 25,3 | 10,8 | 3,4 | 80 % | 0,2 |
| ruft nie jemanden zurück | 84 % | 24,9 | 10,6 | 3,8 | 85 % | 0,1 |
| geht durch jede Nacht | 82 % | 25,2 | 10,4 | 3,5 | 80 % | 0,2 |
| achtet nicht aufs Wetter | 85 % | 25,2 | 10,7 | 3,5 | 79 % | 0,2 |
| achtet nicht auf die Hitze | 72 % | 25,5 | 9,8 | 4,1 | 72 % | 0,3 |
| hält am Waldrand niemanden fest | 78 % | 24,7 | 7,4 | 7,4 | 86 % | 0,1 |
| geht schwer in jede Tiefe | 83 % | 25,3 | 10,6 | 3,5 | 81 % | 0,2 |
| nimmt immer den kurzen Weg | 89 % | 23,9 | 10,3 | 2,8 | 82 % | 0,2 |
| tut nichts gegen das Fieber | 78 % | 25,5 | 10,4 | 4,6 | 77 % | 0,2 |
| opfert ein Mal am Blutaltar | 91 % | 24,9 | 9,5 | 4,1 | 85 % | 0,1 |

## Landschaften

Der sorgfältige Spieler mit einer festen Regel für jede Gabelung, in denselben Welten.

| Er wählt den Weg … | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nach Lage | 100 | 83 % | 24,9 | 10,8 | 3,5 | 80 % | 1395 |
| immer Weideland | 100 | 83 % | 25,1 | 10,8 | 3,4 | 81 % | 1404 |
| immer Felsenhöhen | 100 | 85 % | 24,5 | 10,7 | 3,2 | 79 % | 1399 |
| immer Ruinen | 100 | 82 % | 25,1 | 10,8 | 3,4 | 77 % | 1369 |
| immer Wüste | 100 | 87 % | 25,1 | 10,6 | 3,5 | 80 % | 1424 |
| immer Pilzwald | 100 | 78 % | 25,7 | 10,8 | 3,6 | 75 % | 1374 |
| immer Meer | 100 | 91 % | 25,5 | 10,5 | 2,4 | 86 % | 1428 |
| nie Weideland | 100 | 94 % | 24,1 | 9,7 | 3,4 | 84 % | 1417 |
| nie Felsenhöhen | 100 | 94 % | 26,6 | 11,4 | 3,1 | 88 % | 1511 |
| nie Ruinen | 100 | 85 % | 26,1 | 10,1 | 3,5 | 83 % | 1365 |
| nie Wüste | 100 | 87 % | 25,2 | 10,7 | 3,0 | 81 % | 1372 |
| nie Pilzwald | 100 | 86 % | 25,1 | 10,5 | 3,0 | 83 % | 1387 |
| nie Meer | 100 | 82 % | 24,8 | 10,7 | 3,5 | 80 % | 1389 |
| viele Landschaften | 100 | 95 % | 25,1 | 11,2 | 2,6 | 86 % | 1499 |

Immer durch die Ruinen, sooft es geht: Leise heißt gehen, stehen und lauschen, spät erst dann stillstehen, wenn sie zwischen uns sind, laut heißt weitergehen und kämpfen, bis niemand mehr zu wecken ist.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 100 | 82 % | 25,1 | 10,8 | 3,4 | 77 % | 1369 |
| sorgfältig, spät | 100 | 80 % | 25,0 | 10,1 | 4,0 | 76 % | 1363 |
| sorgfältig, laut | 100 | 77 % | 24,4 | 7,6 | 6,1 | 82 % | 1229 |
| kriegerisch, leise | 100 | 67 % | 24,5 | 10,0 | 3,0 | 59 % | 1210 |
| kriegerisch, spät | 100 | 59 % | 24,4 | 9,6 | 3,6 | 50 % | 1141 |
| kriegerisch, laut | 100 | 69 % | 24,1 | 8,4 | 4,4 | 61 % | 1163 |
| wehrlos, leise | 100 | 62 % | 24,1 | 7,4 | 8,0 | 78 % | 1079 |
| wehrlos, spät | 100 | 69 % | 24,1 | 7,8 | 7,6 | 79 % | 1172 |
| wehrlos, laut | 100 | 23 % | 19,0 | 1,8 | 12,3 | 91 % | 526 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, Tote, wie oft jemand schwer verwundet zusammenbrach, der Mut im Mittel, dazu wie viele Schlafwandler kamen und wie viele davon geweckt wurden, wie oft eine Gruppe aufstand, wie viele Gruppen dann im Mittel kamen und wie oft die Stadt am Ende leer war.

| Spielweise | Minuten | steht | Vorsprung | Tote | schwer verwundet | Mut | Schlafwandler | geweckt | aufgewacht | Gruppen | leer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 3,2 | 19 % | -38 | 0,4 | 0,2 | 75 % | 0,7 | 13 % | 1 % | 2,0 | 0 % |
| sorgfältig, spät | 3,0 | 27 % | -43 | 0,3 | 0,1 | 74 % | 2,1 | 80 % | 53 % | 1,1 | 0 % |
| sorgfältig, laut | 2,6 | 19 % | -18 | 1,1 | 3,7 | 72 % | 0,5 | 88 % | 98 % | 2,7 | 83 % |
| kriegerisch, leise | 3,2 | 20 % | -42 | 0,4 | 0,2 | 75 % | 0,7 | 15 % | 0 % | 0,0 | 0 % |
| kriegerisch, spät | 3,1 | 28 % | -49 | 0,5 | 0,0 | 73 % | 2,1 | 80 % | 49 % | 1,2 | 0 % |
| kriegerisch, laut | 2,6 | 19 % | -20 | 0,5 | 1,8 | 72 % | 0,6 | 87 % | 95 % | 2,7 | 81 % |
| wehrlos, leise | 3,3 | 22 % | -46 | 0,4 | 0,2 | 75 % | 0,8 | 12 % | 0 % | 0,0 | 0 % |
| wehrlos, spät | 3,1 | 28 % | -47 | 0,2 | 0,1 | 74 % | 2,2 | 83 % | 70 % | 1,2 | 0 % |
| wehrlos, laut | 2,2 | 15 % | -6 | 5,2 | 8,2 | 67 % | 0,6 | 93 % | 98 % | 2,5 | 25 % |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 0,0 (0,0) | 0,0 (0,0) | 0,4 (0,0) | 0,2 (0,2) | 0,6 (0,4) | 0,7 (0,0) | 0,7 (0,3) |
| sorgfältig, spät | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,0) | 0,2 (0,0) | 0,1 (0,1) | 1,1 (0,2) | 1,0 (0,5) |
| sorgfältig, laut | 0,0 (2,7) | 0,0 (1,5) | 0,3 (1,0) | 0,7 (2,9) | 1,2 (5,0) | 3,5 (8,2) | 4,9 (10,6) |
| kriegerisch, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,6 (0,2) | 0,5 (0,2) | 0,0 (0,2) | 0,4 (0,0) |
| kriegerisch, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,0) | 1,2 (0,0) | 0,9 (0,2) | 0,5 (0,3) |
| kriegerisch, laut | 0,0 (0,5) | 0,0 (0,4) | 0,0 (0,3) | 0,3 (0,8) | 1,2 (4,2) | 1,3 (4,1) | 2,3 (6,7) |
| wehrlos, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,4 (0,2) | 0,7 (0,5) | 0,4 (0,1) | 0,3 (0,0) |
| wehrlos, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,2) | 0,3 (0,0) | 0,4 (0,2) | 0,1 (0,0) |
| wehrlos, laut | 0,0 (5,4) | 0,0 (8,3) | 0,0 (5,4) | 5,8 (7,9) | 8,1 (9,8) | 7,4 (8,4) | 7,1 (11,7) |

Immer durch die Wüste, sooft es geht: Eilig heißt von Schatten zu Schatten laufen und nie halten, solange das Tier rennen kann, ruhig in jedem Schatten rasten, auch neben den Hügeln, nachts im freien Schatten auf den Abend warten und durchgehen.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 100 | 80 % | 24,8 | 9,7 | 4,2 | 79 % | 1334 |
| sorgfältig, ruhig | 100 | 83 % | 25,6 | 10,9 | 3,0 | 79 % | 1401 |
| sorgfältig, nachts | 100 | 83 % | 25,0 | 9,8 | 4,1 | 81 % | 1363 |
| kriegerisch, eilig | 100 | 71 % | 23,7 | 7,9 | 4,6 | 65 % | 1158 |
| kriegerisch, ruhig | 100 | 71 % | 24,5 | 9,0 | 3,7 | 65 % | 1228 |
| kriegerisch, nachts | 100 | 68 % | 23,9 | 8,3 | 4,3 | 60 % | 1149 |
| wehrlos, eilig | 100 | 65 % | 24,2 | 7,1 | 8,0 | 73 % | 1092 |
| wehrlos, ruhig | 100 | 60 % | 24,2 | 6,4 | 8,8 | 79 % | 1043 |
| wehrlos, nachts | 100 | 64 % | 24,1 | 7,2 | 7,9 | 78 % | 1118 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, wie sich Nahrung und Kraft verändert haben, die größte Hitze, wie viele umfielen, wie oft sich das Tier hinlegte, wie viele Dry aufstanden, was sie tranken, Tote und wie oft jemand schwer verwundet zusammenbrach.

| Spielweise | Minuten | steht | Vorsprung | Nahrung | Kraft | Hitze | umgefallen | hingelegt | aufgestanden | getrunken | Tote | schwer verwundet |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 3,1 | 22 % | +15 | -15 | -18 | 55 % | 0,4 | 0,1 | 14,3 | 0,6 | 0,7 | 0,8 |
| sorgfältig, ruhig | 3,7 | 30 % | -21 | -9 | +1 | 41 % | 0,0 | 0,0 | 13,1 | 0,4 | 0,5 | 0,6 |
| sorgfältig, nachts | 3,4 | 26 % | -4 | -14 | -2 | 44 % | 0,1 | 0,0 | 15,0 | 1,3 | 0,7 | 0,7 |
| kriegerisch, eilig | 3,1 | 22 % | +16 | -13 | -11 | 53 % | 0,3 | 0,0 | 14,7 | 0,7 | 0,8 | 0,6 |
| kriegerisch, ruhig | 3,7 | 30 % | -21 | -8 | +8 | 41 % | 0,0 | 0,0 | 13,1 | 0,1 | 0,5 | 0,5 |
| kriegerisch, nachts | 3,4 | 25 % | -2 | -12 | +0 | 44 % | 0,1 | 0,0 | 15,4 | 0,8 | 0,6 | 0,6 |
| wehrlos, eilig | 3,2 | 23 % | +9 | -19 | -19 | 56 % | 0,5 | 0,1 | 14,0 | 2,4 | 1,4 | 1,6 |
| wehrlos, ruhig | 3,6 | 31 % | -22 | -15 | 0 | 42 % | 0,0 | 0,0 | 12,4 | 3,4 | 1,9 | 2,4 |
| wehrlos, nachts | 3,4 | 27 % | -8 | -17 | -5 | 49 % | 0,3 | 0,0 | 14,5 | 3,1 | 1,3 | 1,7 |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 0,0 (0,0) | 0,1 (0,6) | 0,1 (0,1) | 0,5 (0,2) | 1,1 (1,2) | 1,8 (1,5) | 1,0 (0,9) |
| sorgfältig, ruhig | 0,0 (0,0) | 0,1 (0,6) | 0,2 (0,0) | 0,5 (0,4) | 0,9 (0,8) | 1,2 (1,0) | 2,1 (2,1) |
| sorgfältig, nachts | 0,0 (0,0) | 0,1 (0,5) | 0,2 (0,2) | 0,2 (0,6) | 1,4 (1,0) | 1,3 (1,1) | 1,8 (1,5) |
| kriegerisch, eilig | 0,0 (0,0) | 0,0 (0,5) | 0,5 (0,5) | 0,3 (0,1) | 1,4 (0,9) | 1,7 (0,9) | 1,4 (1,3) |
| kriegerisch, ruhig | 0,0 (0,0) | 0,0 (0,5) | 0,4 (0,3) | 1,0 (0,7) | 0,8 (0,6) | 1,3 (0,7) | 1,0 (0,9) |
| kriegerisch, nachts | 0,0 (0,0) | 0,0 (0,6) | 0,5 (0,4) | 0,9 (0,1) | 1,0 (0,6) | 1,0 (0,8) | 1,0 (1,9) |
| wehrlos, eilig | 0,0 (0,0) | 0,4 (1,0) | 0,7 (0,8) | 2,3 (3,0) | 2,0 (2,0) | 3,0 (2,7) | 2,8 (2,5) |
| wehrlos, ruhig | 0,0 (0,0) | 0,3 (1,6) | 0,6 (0,6) | 3,4 (3,6) | 3,4 (3,6) | 4,2 (3,6) | 3,3 (2,4) |
| wehrlos, nachts | 0,0 (0,0) | 0,2 (1,0) | 0,6 (0,8) | 1,4 (2,3) | 2,7 (2,9) | 2,2 (2,2) | 4,4 (4,9) |

Mittel je Wegstück, nur die Wegstücke 3 bis 7. »Steht« ist der Anteil der Zeit, in der das Tier rastet oder liegt. Bei den Vorräten steht, was gesammelt wurde, und in Klammern, wie sich das Lager verändert hat. Kraft, Gesundheit und Zorn (im Mittel) in Prozentpunkten, Vorsprung in Sekunden.

| Spielweise | Landschaft | Anteil | Minuten | steht | Holz | Stein | Nahrung | Kräuter | Kraft | Gesundheit | Vorsprung | Leute | Tote | Kämpfe | Zorn | Schütteln | endet hier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 25 % | 4,3 | 24 % | 39 (+7) | 1 (-2) | 81 (+8) | 1 (-1) | +3 | -2 | -52 | 0,4 | 0,8 | 1,3 | 4,6 | 0,0 | 3 % |
| sorgfältig | Felsenhöhen | 16 % | 2,6 | 20 % | 7 (-4) | 4 (+3) | 20 (-18) | 2 (+1) | -16 | -4 | -32 | 0,1 | 0,3 | 1,0 | 4,2 | 0,0 | 0 % |
| sorgfältig | Ruinen | 19 % | 3,1 | 19 % | 19 (+2) | 7 (+4) | 35 (+2) | 0 (+5) | +19 | -1 | -35 | 0,7 | 0,1 | 0,4 | 3,6 | 0,0 | 0 % |
| sorgfältig | Wüste | 23 % | 3,3 | 25 % | 7 (+1) | 6 (+4) | 51 (-12) | 1 (-1) | -5 | -1 | +0 | -0,3 | 0,7 | 2,5 | 2,2 | 0,0 | 2 % |
| sorgfältig | Pilzwald | 15 % | 3,2 | 12 % | 22 (+0) | 3 (-1) | 93 (+16) | 2 (-5) | -29 | -1 | -12 | -0,1 | 0,7 | 0,8 | 2,7 | 0,0 | 1 % |
| sorgfältig | Meer | 2 % | 3,8 | 21 % | 15 (0) | 0 (+1) | 112 (+7) | 0 (-6) | +1 | 0 | -27 | 0,3 | 0,0 | 1,3 | 1,2 | 0,0 | 0 % |
| Neuling | Weideland | 15 % | 4,3 | 25 % | 32 (+1) | 1 (-1) | 75 (0) | 1 (+1) | +4 | -6 | -51 | 0,9 | 0,6 | 1,1 | 8,7 | 0,1 | 5 % |
| Neuling | Felsenhöhen | 15 % | 2,8 | 20 % | 6 (-2) | 5 (+4) | 24 (-15) | 1 (+1) | -17 | -11 | -41 | -0,0 | 0,8 | 1,1 | 10,5 | 0,3 | 6 % |
| Neuling | Ruinen | 17 % | 3,2 | 20 % | 15 (+0) | 5 (+3) | 36 (-2) | 0 (+4) | +12 | -8 | -44 | 0,2 | 0,8 | 0,6 | 7,5 | 0,2 | 8 % |
| Neuling | Wüste | 18 % | 3,5 | 27 % | 3 (-1) | 4 (+4) | 32 (-24) | 0 (+1) | -19 | -14 | -18 | -1,1 | 1,5 | 2,6 | 10,6 | 0,3 | 14 % |
| Neuling | Pilzwald | 16 % | 3,4 | 15 % | 23 (+1) | 2 (-1) | 69 (+6) | 1 (0) | -16 | -7 | -25 | -2,6 | 3,3 | 0,8 | 10,0 | 0,1 | 6 % |
| Neuling | Meer | 18 % | 3,9 | 19 % | 9 (-6) | 0 (-6) | 71 (-19) | 3 (-5) | +2 | -3 | -33 | 0,1 | 0,3 | 1,1 | 2,9 | 0,1 | 3 % |

Befehle je Minute auf denselben Wegstücken. Schläge sind Stomp, Horn Toss, Roar und Shake them off.

| Spielweise | Landschaft | Rast | Eile | Füttern | Kraulen | Schläge | Festhalten | Marken | Horn | Bauen | Straßenfeuer | Kappen |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 0,97 | 0,02 | 0,73 | 1,94 | 0,57 | 0,24 | 2,08 | 0,08 | 0,34 | 0,05 | 0,00 |
| sorgfältig | Felsenhöhen | 0,53 | 0,03 | 0,67 | 2,15 | 0,84 | 0,24 | 1,34 | 0,14 | 0,14 | 0,02 | 0,01 |
| sorgfältig | Ruinen | 0,73 | 0,00 | 0,60 | 1,89 | 0,35 | 0,38 | 1,29 | 0,00 | 0,25 | 0,03 | 0,00 |
| sorgfältig | Wüste | 1,38 | 0,50 | 1,07 | 1,85 | 1,53 | 0,17 | 1,67 | 0,24 | 0,17 | 0,01 | 0,00 |
| sorgfältig | Pilzwald | 0,73 | 0,00 | 1,29 | 1,92 | 0,89 | 1,39 | 1,53 | 0,06 | 0,33 | 0,01 | 2,49 |
| sorgfältig | Meer | 0,87 | 0,00 | 1,09 | 1,39 | 0,71 | 0,23 | 3,20 | 0,00 | 0,23 | 0,00 | 0,00 |
| Neuling | Weideland | 0,49 | 0,02 | 0,57 | 1,22 | 0,61 | 0,13 | 2,26 | 0,03 | 0,33 | 0,03 | 0,00 |
| Neuling | Felsenhöhen | 0,35 | 0,02 | 0,63 | 1,76 | 0,90 | 0,21 | 1,59 | 0,14 | 0,11 | 0,04 | 0,00 |
| Neuling | Ruinen | 0,48 | 0,02 | 0,50 | 1,48 | 0,29 | 0,14 | 1,74 | 0,10 | 0,26 | 0,04 | 0,00 |
| Neuling | Wüste | 0,60 | 0,04 | 0,76 | 2,00 | 1,05 | 0,20 | 1,65 | 0,20 | 0,09 | 0,03 | 0,00 |
| Neuling | Pilzwald | 0,29 | 0,00 | 0,92 | 1,29 | 0,81 | 0,33 | 1,45 | 0,07 | 0,34 | 0,01 | 0,00 |
| Neuling | Meer | 0,45 | 0,00 | 0,96 | 0,96 | 0,69 | 0,26 | 3,01 | 0,04 | 0,11 | 0,01 | 0,00 |

- **Weideland und Felsenhöhen**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Marken, Bauen.
- **Weideland und Ruinen**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Festhalten, Marken.
- **Weideland und Wüste**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Eile, Schläge, Horn, Bauen.
- **Weideland und Pilzwald**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Schläge, Festhalten, Kappen.
- **Weideland und Meer**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Marken, Bauen.
- **Felsenhöhen und Ruinen**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Festhalten, Horn, Bauen.
- **Felsenhöhen und Wüste**: 5 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Füttern, Schläge, Horn.
- **Felsenhöhen und Pilzwald**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Festhalten, Bauen, Kappen.
- **Felsenhöhen und Meer**: 5 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Füttern, Kraulen, Marken, Horn.
- **Ruinen und Wüste**: 6 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Füttern, Schläge, Festhalten, Horn.
- **Ruinen und Pilzwald**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Schläge, Festhalten, Kappen.
- **Ruinen und Meer**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Schläge, Festhalten, Marken.
- **Wüste und Pilzwald**: 7 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Schläge, Festhalten, Horn, Bauen, Kappen.
- **Wüste und Meer**: 5 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Schläge, Marken, Horn.
- **Pilzwald und Meer**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Festhalten, Marken, Kappen.

Der Gabelungsversuch: Der sorgfältige Spieler reist, und an jeder Gabelung wird derselbe Stand mit jedem Weg 4 Mal zu Ende gespielt. »Punkte« und »Ankunft« (von 100) sagen, was der erste Weg im Mittel mehr brachte, »gut gewählt«, wie oft der Spieler den besseren nahm.

| Lage | Gabelungen | besser: die erste | die zweite | Punkte | Ankunft | gut gewählt |
| --- | --- | --- | --- | --- | --- | --- |
| **Weideland oder Felsenhöhen** | 15 | 53 % | 47 % | +60 | +3 | 73 % |
| **Weideland oder Ruinen** | 7 | 71 % | 29 % | +113 | +11 | 71 % |
| **Weideland oder Wüste** | 13 | 62 % | 38 % | +64 | +8 | 54 % |
| **Weideland oder Pilzwald** | 23 | 35 % | 65 % | -85 | -1 | 30 % |
| **Weideland oder Meer** | 21 | 62 % | 38 % | -11 | -7 | 62 % |
| **Felsenhöhen oder Ruinen** | 30 | 47 % | 53 % | +30 | +3 | 57 % |
| **Felsenhöhen oder Wüste** | 17 | 29 % | 71 % | -176 | -7 | 65 % |
| **Felsenhöhen oder Pilzwald** | 27 | 41 % | 59 % | +50 | +9 | 56 % |
| **Felsenhöhen oder Meer** | 32 | 34 % | 66 % | -96 | -9 | 38 % |
| **Ruinen oder Wüste** | 10 | 40 % | 60 % | +36 | 0 | 70 % |
| **Ruinen oder Pilzwald** | 39 | 49 % | 51 % | -55 | -4 | 38 % |
| **Ruinen oder Meer** | 25 | 52 % | 48 % | -18 | -2 | 52 % |
| **Wüste oder Pilzwald** | 19 | 42 % | 58 % | -27 | -1 | 32 % |
| **Wüste oder Meer** | 31 | 39 % | 61 % | -67 | -4 | 39 % |
| **Pilzwald oder Meer** | 39 | 54 % | 46 % | -65 | -7 | 54 % |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 1,3 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 60 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 6,5 je Partie (80 % treffen), Horn Toss 4,0 je Partie (90 % treffen), Roar 1,8 je Partie (72 % treffen), Shake them off 1,1 je Partie (74 % treffen).
- **Der Pechkessel:** In 246 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 67 % davon wird gegossen und trifft im Mittel 2,2 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 1,0, Neuling 0,8, gierig 3,1, Raser 1,8, Baumeister 1,6, kriegerisch 0,6, roter Weg 1,2, Blutrausch 0,6, planlos 0,7.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (90 von 91), Crimson auf Wegstück 4 (82 von 91), zum Red Colossus auf Wegstück 6 (59 von 91).
- **Der Wurm** kommt in 560 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 20 von 78, Neuling 11 von 38, gierig 0 von 15, Raser 1 von 21, nur die Stadt 2 von 11, Baumeister 6 von 41, kriegerisch 11 von 67, roter Weg 5 von 69.

## Was vorgekommen ist

28 von 29 Befehle (nie: LetGrow), alle 15 Gebäude, 6 von 7 Ausbaustufen (nie: Lodge), alle 14 Angreifer, 21 von 23 Todesarten (nie: Shaken, LeftBehind), alle 34 Begegnungen, 100 von 102 Antworten (nie: (EverythingTheyHad, 1), (ItPasses, 2)), 114 von 115 Ausgänge (nie: SunkGiven).
