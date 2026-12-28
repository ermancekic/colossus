# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: sorgfältig 89, roter Weg 80, kriegerisch 66, Neuling 45, Baumeister 44, gierig 21, Raser 11, nur die Stadt 11, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 88 auf bis zu 0 (»füttert nie«). Am ehesten verzeiht das Spiel »nimmt immer den kurzen Weg«: 92 kommen an, mit 3,2 statt 3,5 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 98 % nach Minute 12 und nach im Mittel 15 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Ausbau | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 89 | 0 | 9 | 2 | 25,3 | 12 (12) | 3 (3) | 92 % | 15 | 2,0 | 8 | 0,1 + 0,8 |
| Neuling | 91 | 45 | 0 | 31 | 24 | 25,0 | 8 (6) | 6 (7) | 85 % | 13 | 0,4 | 7 | 0,9 + 1,2 |
| gierig | 91 | 21 | 0 | 78 | 1 | 25,3 | 14 (14) | 4 (5) | 90 % | 16 | 1,2 | 7 | 1,2 + 1,1 |
| Raser | 91 | 11 | 0 | 55 | 34 | 22,1 | 8 (5) | 4 (6) | 87 % | 14 | 0,3 | 6 | 0,5 + 0,5 |
| nur die Stadt | 91 | 11 | 0 | 43 | 46 | 23,3 | 7 (2) | 7 (10) | 77 % | 4 | 0,5 | 5 | 3,3 + 2,3 |
| Baumeister | 91 | 44 | 0 | 38 | 18 | 26,6 | 11 (10) | 5 (7) | 92 % | 18 | 2,7 | 6 | 0,4 + 0,7 |
| kriegerisch | 91 | 66 | 0 | 27 | 7 | 24,9 | 10 (10) | 2 (3) | 89 % | 15 | 1,0 | 9 | 0,4 + 0,7 |
| roter Weg | 91 | 80 | 58 | 12 | 8 | 24,8 | 8 (8) | 7 (7) | 48 % | 14 | 1,8 | 8 | 0,9 + 1,7 |
| Blutrausch | 91 | 0 | 0 | 98 | 2 | 10,1 | – (7) | – (4) | – | 10 | 0,0 | 1 | 4,7 + 4,0 |
| planlos | 91 | 0 | 0 | 9 | 91 | 10,0 | – (0) | – (6) | – | 2 | 0,4 | 1 | 0,7 + 0,5 |
| tut nichts | 91 | 0 | 0 | 81 | 19 | 10,4 | – (4) | – (2) | – | 2 | 0,0 | 1 | 5,3 + 3,5 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ·  ▄  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▂  ·  ▄  █  ▆  ·  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ·  ▂  █  ▂  ·  ·  ·  ·  ·
                ·  ▁  ·  ·  ▁  ▂  ▄  ▆  █  ▅  ·  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ▁  █  ▄  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▁  ▄  ▄  █  ▄  ▁  ·  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ▂  █  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ▂  ▂  ▆  █  ▅  ▁  ·  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ·  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ▂  ▄  ▅  █  ▇  ▁  ·  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  █  █  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▂  ▁  ▄  █  █  ▁  ·  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ·  ▅  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▆  █  █  ▃  ·  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ▁  ▄  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ·  █  ▇  ▃  ·  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  █  █  ▄  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ▆  █  ▃  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ▁  █  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 3,6 | erschlagen 42 %, geblieben 16 %, Wurm 13 %, erfroren 7 %, fortgegangen 5 % |
| Neuling | 7,4 | geblieben 51 %, erschlagen 26 %, Wurm 7 %, erfroren 5 %, Fieber 3 % |
| gierig | 5,8 | erschlagen 23 %, verhungert 21 %, geblieben 18 %, erfroren 16 %, Fieber 7 % |
| Raser | 7,0 | erschlagen 48 %, erfroren 21 %, verhungert 12 %, geblieben 10 %, Wurm 3 % |
| nur die Stadt | 10,3 | geblieben 34 %, erschlagen 33 %, erfroren 14 %, fortgegangen 6 %, erschossen 5 % |
| Baumeister | 7,8 | erschlagen 38 %, geblieben 33 %, erfroren 11 %, Wurm 5 %, erschossen 4 % |
| kriegerisch | 4,0 | erschlagen 33 %, verhungert 33 %, erschossen 7 %, geblieben 5 %, Fieber 5 % |
| roter Weg | 7,5 | geopfert 55 %, erschlagen 20 %, geblieben 6 %, verschlungen 5 %, Wurm 3 % |
| Blutrausch | 4,8 | geopfert 90 %, erschlagen 6 %, erfroren 2 %, verschlungen 1 %, allein gegangen 1 % |
| planlos | 6,0 | verhungert 73 %, geblieben 8 %, erfroren 7 %, fortgegangen 4 %, erschlagen 3 % |
| tut nichts | 2,5 | geblieben 38 %, erschlagen 26 %, gestürzt 17 %, verhungert 12 %, fortgegangen 4 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 88 % | 25,3 | 11,9 | 3,5 | 81 % | 0,1 |
| rastet nie | 87 % | 24,9 | 11,8 | 3,4 | 64 % | 0,2 |
| füttert nie | 0 % | 14,7 | 11,9 | 1,1 | 0 % | 0,2 |
| eilt immer | 11 % | 22,9 | 6,9 | 4,9 | 12 % | 0,3 |
| achtet nicht auf die Balance | 54 % | 25,7 | 10,0 | 4,4 | 48 % | 0,4 |
| baut keine Verteidigung | 72 % | 24,9 | 7,7 | 8,1 | 83 % | 0,2 |
| verzichtet auf den Pechkessel | 83 % | 25,0 | 11,1 | 3,5 | 80 % | 0,2 |
| ruft nie jemanden zurück | 87 % | 25,3 | 12,1 | 3,6 | 80 % | 0,1 |
| geht durch jede Nacht | 81 % | 25,0 | 11,3 | 3,8 | 77 % | 0,1 |
| achtet nicht aufs Wetter | 88 % | 25,0 | 11,5 | 3,6 | 82 % | 0,1 |
| achtet nicht auf die Hitze | 79 % | 25,5 | 11,3 | 3,3 | 72 % | 0,2 |
| hält am Waldrand niemanden fest | 83 % | 24,4 | 8,5 | 7,9 | 88 % | 0,1 |
| geht schwer in jede Tiefe | 89 % | 25,3 | 11,9 | 3,5 | 82 % | 0,1 |
| nimmt immer den kurzen Weg | 92 % | 24,2 | 11,1 | 3,2 | 83 % | 0,1 |
| tut nichts gegen das Fieber | 85 % | 25,2 | 10,9 | 5,3 | 84 % | 0,2 |
| opfert ein Mal am Blutaltar | 85 % | 24,5 | 9,3 | 4,5 | 83 % | 0,1 |

## Landschaften

Der sorgfältige Spieler mit einer festen Regel für jede Gabelung, in denselben Welten.

| Er wählt den Weg … | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nach Lage | 100 | 88 % | 25,1 | 11,9 | 3,5 | 81 % | 1499 |
| immer Weideland | 100 | 88 % | 25,2 | 11,9 | 3,6 | 80 % | 1494 |
| immer Felsenhöhen | 100 | 90 % | 24,6 | 11,9 | 3,2 | 80 % | 1508 |
| immer Ruinen | 100 | 87 % | 25,2 | 12,0 | 3,3 | 81 % | 1484 |
| immer Wüste | 100 | 89 % | 25,2 | 11,8 | 3,6 | 81 % | 1516 |
| immer Pilzwald | 100 | 87 % | 25,5 | 11,7 | 3,7 | 82 % | 1484 |
| immer Meer | 100 | 91 % | 25,4 | 11,2 | 2,8 | 86 % | 1474 |
| nie Weideland | 100 | 91 % | 24,4 | 10,7 | 3,1 | 85 % | 1463 |
| nie Felsenhöhen | 100 | 89 % | 26,4 | 11,7 | 3,5 | 86 % | 1510 |
| nie Ruinen | 100 | 87 % | 26,5 | 10,8 | 3,6 | 80 % | 1437 |
| nie Wüste | 100 | 90 % | 25,5 | 12,7 | 2,4 | 79 % | 1494 |
| nie Pilzwald | 100 | 93 % | 25,2 | 11,6 | 2,7 | 86 % | 1531 |
| nie Meer | 100 | 89 % | 25,1 | 12,0 | 3,4 | 82 % | 1514 |
| viele Landschaften | 100 | 95 % | 25,3 | 11,3 | 3,1 | 87 % | 1520 |

Immer durch die Ruinen, sooft es geht: Leise heißt gehen, stehen und lauschen, spät erst dann stillstehen, wenn sie zwischen uns sind, laut heißt weitergehen und kämpfen, bis niemand mehr zu wecken ist.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 100 | 87 % | 25,2 | 12,0 | 3,3 | 81 % | 1484 |
| sorgfältig, spät | 100 | 90 % | 25,2 | 12,4 | 2,9 | 81 % | 1545 |
| sorgfältig, laut | 100 | 66 % | 23,8 | 8,1 | 6,5 | 82 % | 1176 |
| kriegerisch, leise | 100 | 54 % | 24,1 | 10,3 | 3,4 | 47 % | 1124 |
| kriegerisch, spät | 100 | 46 % | 24,0 | 9,0 | 4,3 | 40 % | 1024 |
| kriegerisch, laut | 100 | 62 % | 24,0 | 8,8 | 4,6 | 56 % | 1128 |
| wehrlos, leise | 100 | 75 % | 24,6 | 8,3 | 7,8 | 79 % | 1223 |
| wehrlos, spät | 100 | 74 % | 24,3 | 8,7 | 7,4 | 82 % | 1283 |
| wehrlos, laut | 100 | 19 % | 19,1 | 1,5 | 12,9 | 86 % | 492 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, Tote, wie oft jemand schwer verwundet zusammenbrach, der Mut im Mittel, dazu wie viele Schlafwandler kamen und wie viele davon geweckt wurden, wie oft eine Gruppe aufstand, wie viele Gruppen dann im Mittel kamen und wie oft die Stadt am Ende leer war.

| Spielweise | Minuten | steht | Vorsprung | Tote | schwer verwundet | Mut | Schlafwandler | geweckt | aufgewacht | Gruppen | leer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 3,1 | 19 % | -39 | 0,1 | 0,1 | 78 % | 0,7 | 14 % | 1 % | 2,0 | 0 % |
| sorgfältig, spät | 3,0 | 26 % | -42 | 0,2 | 0,1 | 77 % | 1,8 | 87 % | 50 % | 1,1 | 0 % |
| sorgfältig, laut | 2,5 | 19 % | -15 | 1,4 | 5,1 | 74 % | 0,5 | 90 % | 96 % | 2,6 | 71 % |
| kriegerisch, leise | 3,2 | 22 % | -45 | 0,6 | 0,1 | 73 % | 0,8 | 8 % | 2 % | 2,0 | 0 % |
| kriegerisch, spät | 3,2 | 27 % | -50 | 0,4 | 0,1 | 73 % | 2,0 | 74 % | 49 % | 1,2 | 0 % |
| kriegerisch, laut | 2,7 | 19 % | -20 | 0,7 | 2,1 | 71 % | 0,6 | 85 % | 100 % | 2,7 | 89 % |
| wehrlos, leise | 3,2 | 20 % | -44 | 0,3 | 0,2 | 74 % | 0,9 | 16 % | 1 % | 2,0 | 0 % |
| wehrlos, spät | 3,1 | 28 % | -47 | 0,2 | 0,1 | 75 % | 2,2 | 85 % | 68 % | 1,3 | 0 % |
| wehrlos, laut | 2,3 | 15 % | -7 | 4,8 | 8,6 | 67 % | 0,6 | 88 % | 99 % | 2,6 | 35 % |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,2) | 0,2 (0,2) | 0,2 (0,1) | 0,0 (0,1) |
| sorgfältig, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,4 (0,1) | 0,2 (0,1) | 0,1 (0,0) | 0,1 (0,0) |
| sorgfältig, laut | 0,0 (5,6) | 0,0 (4,8) | 0,1 (4,0) | 0,7 (3,6) | 2,7 (7,4) | 3,5 (7,0) | 5,1 (10,2) |
| kriegerisch, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,7 (0,1) | 1,2 (0,1) | 0,4 (0,1) | 0,4 (0,0) |
| kriegerisch, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,5 (0,2) | 0,9 (0,0) | 0,1 (0,2) | 1,0 (0,4) |
| kriegerisch, laut | 0,0 (0,5) | 0,0 (0,8) | 0,0 (0,5) | 0,8 (1,3) | 0,9 (3,4) | 1,5 (4,8) | 1,6 (6,2) |
| wehrlos, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,3) | 0,3 (0,3) | 0,1 (0,0) | 0,4 (0,0) |
| wehrlos, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,1) | 0,7 (0,1) | 0,2 (0,0) | 0,3 (0,1) |
| wehrlos, laut | 0,0 (5,8) | 0,0 (8,9) | 1,9 (5,9) | 5,3 (8,2) | 6,7 (9,8) | 7,9 (9,8) | 8,3 (11,7) |

Immer durch die Wüste, sooft es geht: Eilig heißt von Schatten zu Schatten laufen und nie halten, solange das Tier rennen kann, ruhig in jedem Schatten rasten, auch neben den Hügeln, nachts im freien Schatten auf den Abend warten und durchgehen.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 100 | 88 % | 24,8 | 11,4 | 3,2 | 83 % | 1493 |
| sorgfältig, ruhig | 100 | 87 % | 25,5 | 11,7 | 3,3 | 81 % | 1493 |
| sorgfältig, nachts | 100 | 88 % | 25,3 | 11,8 | 3,6 | 79 % | 1496 |
| kriegerisch, eilig | 100 | 68 % | 24,1 | 8,7 | 4,8 | 61 % | 1175 |
| kriegerisch, ruhig | 100 | 64 % | 24,4 | 9,4 | 4,2 | 57 % | 1187 |
| kriegerisch, nachts | 100 | 72 % | 24,3 | 10,0 | 3,1 | 63 % | 1265 |
| wehrlos, eilig | 100 | 67 % | 23,5 | 6,7 | 8,8 | 85 % | 1100 |
| wehrlos, ruhig | 100 | 57 % | 23,7 | 6,2 | 9,7 | 81 % | 1009 |
| wehrlos, nachts | 100 | 66 % | 24,2 | 8,0 | 8,1 | 78 % | 1164 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, wie sich Nahrung und Kraft verändert haben, die größte Hitze, wie viele umfielen, wie oft sich das Tier hinlegte, wie viele Dry aufstanden, was sie tranken, Tote und wie oft jemand schwer verwundet zusammenbrach.

| Spielweise | Minuten | steht | Vorsprung | Nahrung | Kraft | Hitze | umgefallen | hingelegt | aufgestanden | getrunken | Tote | schwer verwundet |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 3,2 | 24 % | +9 | -10 | -13 | 54 % | 0,3 | 0,0 | 14,7 | 1,8 | 0,9 | 1,0 |
| sorgfältig, ruhig | 3,8 | 31 % | -25 | -2 | +6 | 43 % | 0,1 | 0,0 | 12,9 | 1,7 | 0,8 | 0,9 |
| sorgfältig, nachts | 3,6 | 28 % | -12 | -7 | +4 | 47 % | 0,2 | 0,0 | 15,7 | 1,3 | 0,9 | 0,9 |
| kriegerisch, eilig | 3,1 | 21 % | +15 | -8 | -9 | 50 % | 0,2 | 0,0 | 14,2 | 0,4 | 0,7 | 0,7 |
| kriegerisch, ruhig | 3,7 | 30 % | -22 | -8 | +5 | 41 % | 0,0 | 0,0 | 12,1 | 0,3 | 0,7 | 0,5 |
| kriegerisch, nachts | 3,4 | 26 % | -3 | -9 | +4 | 43 % | 0,0 | 0,0 | 15,1 | 0,1 | 0,5 | 0,6 |
| wehrlos, eilig | 3,0 | 20 % | +17 | -16 | -19 | 58 % | 0,5 | 0,1 | 14,2 | 1,9 | 1,4 | 1,7 |
| wehrlos, ruhig | 3,5 | 29 % | -18 | -13 | +0 | 41 % | 0,0 | 0,0 | 12,6 | 5,3 | 2,4 | 2,8 |
| wehrlos, nachts | 3,3 | 23 % | -1 | -14 | -7 | 49 % | 0,2 | 0,0 | 14,7 | 3,0 | 1,5 | 1,9 |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 0,0 (0,0) | 0,0 (0,5) | 1,1 (0,7) | 0,7 (0,3) | 1,5 (1,4) | 1,9 (1,9) | 0,4 (0,8) |
| sorgfältig, ruhig | 0,0 (0,0) | 0,1 (0,7) | 0,8 (0,3) | 0,6 (0,6) | 1,4 (1,2) | 1,6 (1,4) | 1,6 (2,3) |
| sorgfältig, nachts | 0,0 (0,0) | 0,0 (0,7) | 0,8 (0,3) | 0,4 (0,6) | 1,6 (1,3) | 1,5 (1,4) | 1,1 (1,2) |
| kriegerisch, eilig | 0,0 (0,0) | 0,0 (0,5) | 0,7 (0,4) | 0,3 (0,1) | 1,5 (0,9) | 1,2 (0,9) | 3,1 (3,1) |
| kriegerisch, ruhig | 0,0 (0,0) | 0,0 (0,4) | 0,7 (0,2) | 0,1 (0,1) | 1,6 (0,8) | 1,0 (0,7) | 1,3 (1,3) |
| kriegerisch, nachts | 0,0 (0,0) | 0,0 (0,6) | 0,7 (0,5) | 0,6 (0,0) | 0,7 (0,4) | 1,0 (1,0) | 1,2 (1,1) |
| wehrlos, eilig | 0,0 (0,0) | 0,3 (0,9) | 0,8 (0,7) | 3,1 (3,9) | 2,5 (2,7) | 2,3 (2,2) | 5,0 (4,6) |
| wehrlos, ruhig | 0,0 (0,0) | 0,2 (1,4) | 0,8 (1,0) | 7,0 (7,2) | 3,5 (3,4) | 5,5 (5,5) | 4,0 (3,5) |
| wehrlos, nachts | 0,0 (0,0) | 0,1 (0,8) | 0,8 (0,9) | 4,2 (3,9) | 2,0 (2,2) | 3,6 (4,0) | 3,3 (3,6) |

Mittel je Wegstück, nur die Wegstücke 3 bis 7. »Steht« ist der Anteil der Zeit, in der das Tier rastet oder liegt. Bei den Vorräten steht, was gesammelt wurde, und in Klammern, wie sich das Lager verändert hat. Kraft, Gesundheit und Zorn (im Mittel) in Prozentpunkten, Vorsprung in Sekunden.

| Spielweise | Landschaft | Anteil | Minuten | steht | Holz | Stein | Nahrung | Kräuter | Kraft | Gesundheit | Vorsprung | Leute | Tote | Kämpfe | Zorn | Schütteln | endet hier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 24 % | 4,2 | 23 % | 41 (+7) | 2 (-2) | 95 (+7) | 1 (-1) | -2 | -1 | -45 | 1,0 | 0,6 | 1,3 | 3,8 | 0,0 | 1 % |
| sorgfältig | Felsenhöhen | 16 % | 2,7 | 20 % | 8 (-4) | 5 (+4) | 38 (-12) | 1 (+0) | -11 | -4 | -29 | 0,4 | 0,3 | 0,9 | 4,5 | 0,0 | 1 % |
| sorgfältig | Ruinen | 19 % | 3,0 | 20 % | 18 (+3) | 9 (+6) | 51 (+3) | 0 (+5) | +21 | -1 | -36 | 1,0 | 0,1 | 0,4 | 3,5 | 0,0 | 0 % |
| sorgfältig | Wüste | 24 % | 3,4 | 26 % | 6 (-4) | 5 (+4) | 65 (-4) | 0 (+0) | 0 | -2 | -1 | -0,6 | 1,0 | 2,6 | 2,8 | 0,0 | 2 % |
| sorgfältig | Pilzwald | 16 % | 3,2 | 13 % | 26 (+3) | 3 (-1) | 97 (+16) | 4 (-5) | -36 | -1 | -15 | 0,1 | 0,8 | 0,8 | 1,7 | 0,0 | 0 % |
| sorgfältig | Meer | 1 % | 3,7 | 18 % | 8 (-12) | 0 (-4) | 92 (+2) | 1 (-2) | -6 | 0 | -18 | 0,5 | 0,0 | 1,5 | 0,0 | 0,0 | 0 % |
| Neuling | Weideland | 14 % | 4,3 | 22 % | 29 (+3) | 2 (-2) | 70 (-6) | 1 (+0) | +7 | -4 | -47 | 0,7 | 1,1 | 1,0 | 6,5 | 0,1 | 3 % |
| Neuling | Felsenhöhen | 15 % | 2,8 | 19 % | 6 (-3) | 5 (+3) | 32 (-17) | 1 (+1) | -15 | -12 | -41 | 0,2 | 0,5 | 0,9 | 9,8 | 0,3 | 6 % |
| Neuling | Ruinen | 16 % | 3,2 | 23 % | 15 (+2) | 6 (+5) | 44 (-1) | 0 (+4) | +25 | -4 | -49 | 1,0 | 0,2 | 0,8 | 6,4 | 0,1 | 4 % |
| Neuling | Wüste | 19 % | 3,4 | 25 % | 2 (-2) | 4 (+4) | 36 (-22) | 1 (+1) | -16 | -7 | -11 | -0,7 | 1,1 | 2,4 | 6,5 | 0,1 | 6 % |
| Neuling | Pilzwald | 16 % | 3,3 | 17 % | 18 (+1) | 1 (0) | 71 (+9) | 3 (+2) | -9 | -3 | -25 | -3,0 | 3,6 | 0,7 | 6,3 | 0,1 | 6 % |
| Neuling | Meer | 21 % | 3,6 | 17 % | 9 (-7) | 0 (-5) | 69 (-15) | 2 (-5) | -8 | -5 | -23 | 0,2 | 0,2 | 1,1 | 4,6 | 0,1 | 8 % |

Befehle je Minute auf denselben Wegstücken. Schläge sind Stomp, Horn Toss, Roar und Shake them off.

| Spielweise | Landschaft | Rast | Eile | Füttern | Kraulen | Schläge | Festhalten | Marken | Horn | Bauen | Straßenfeuer | Kappen |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 0,67 | 0,03 | 0,83 | 1,85 | 0,59 | 0,19 | 2,34 | 0,05 | 0,36 | 0,03 | 0,00 |
| sorgfältig | Felsenhöhen | 0,56 | 0,03 | 0,77 | 1,99 | 0,85 | 0,11 | 1,36 | 0,07 | 0,17 | 0,03 | 0,00 |
| sorgfältig | Ruinen | 0,71 | 0,00 | 0,76 | 1,75 | 0,31 | 0,35 | 1,46 | 0,00 | 0,26 | 0,01 | 0,00 |
| sorgfältig | Wüste | 1,37 | 0,59 | 1,21 | 1,97 | 1,52 | 0,18 | 1,74 | 0,24 | 0,22 | 0,01 | 0,00 |
| sorgfältig | Pilzwald | 0,87 | 0,00 | 1,33 | 1,85 | 0,90 | 1,59 | 1,70 | 0,07 | 0,35 | 0,03 | 2,03 |
| sorgfältig | Meer | 0,94 | 0,00 | 1,01 | 1,48 | 0,67 | 0,13 | 2,89 | 0,07 | 0,34 | 0,00 | 0,00 |
| Neuling | Weideland | 0,45 | 0,01 | 0,61 | 1,38 | 0,60 | 0,19 | 2,17 | 0,06 | 0,26 | 0,01 | 0,00 |
| Neuling | Felsenhöhen | 0,34 | 0,01 | 0,75 | 1,80 | 0,82 | 0,23 | 1,99 | 0,07 | 0,13 | 0,01 | 0,00 |
| Neuling | Ruinen | 0,49 | 0,01 | 0,64 | 1,15 | 0,29 | 0,12 | 1,72 | 0,10 | 0,23 | 0,01 | 0,00 |
| Neuling | Wüste | 0,52 | 0,04 | 0,85 | 1,63 | 1,10 | 0,14 | 1,63 | 0,20 | 0,08 | 0,01 | 0,00 |
| Neuling | Pilzwald | 0,31 | 0,00 | 0,88 | 1,31 | 0,69 | 0,30 | 1,31 | 0,09 | 0,23 | 0,02 | 0,00 |
| Neuling | Meer | 0,40 | 0,02 | 0,95 | 1,05 | 0,79 | 0,21 | 3,15 | 0,02 | 0,16 | 0,02 | 0,00 |

- **Weideland und Felsenhöhen**: 2 von 11 Werten unterscheiden sich um mindestens die Hälfte: Marken, Bauen.
- **Weideland und Ruinen**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Festhalten, Marken.
- **Weideland und Wüste**: 5 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Schläge, Horn, Bauen.
- **Weideland und Pilzwald**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Schläge, Festhalten, Kappen.
- **Weideland und Meer**: 0 von 11 Werten unterscheiden sich um mindestens die Hälfte.
- **Felsenhöhen und Ruinen**: 2 von 11 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Festhalten.
- **Felsenhöhen und Wüste**: 5 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Füttern, Schläge, Horn.
- **Felsenhöhen und Pilzwald**: 5 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Füttern, Festhalten, Bauen, Kappen.
- **Felsenhöhen und Meer**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Marken, Bauen.
- **Ruinen und Wüste**: 6 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Füttern, Schläge, Festhalten, Horn.
- **Ruinen und Pilzwald**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Schläge, Festhalten, Kappen.
- **Ruinen und Meer**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Festhalten, Marken.
- **Wüste und Pilzwald**: 7 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Schläge, Festhalten, Horn, Bauen, Kappen.
- **Wüste und Meer**: 5 von 11 Werten unterscheiden sich um mindestens die Hälfte: Eile, Schläge, Marken, Horn, Bauen.
- **Pilzwald und Meer**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Festhalten, Marken, Kappen.

Der Gabelungsversuch: Der sorgfältige Spieler reist, und an jeder Gabelung wird derselbe Stand mit jedem Weg 4 Mal zu Ende gespielt. »Punkte« und »Ankunft« (von 100) sagen, was der erste Weg im Mittel mehr brachte, »gut gewählt«, wie oft der Spieler den besseren nahm.

| Lage | Gabelungen | besser: die erste | die zweite | Punkte | Ankunft | gut gewählt |
| --- | --- | --- | --- | --- | --- | --- |
| **Weideland oder Felsenhöhen** | 16 | 75 % | 25 % | +32 | +2 | 50 % |
| **Weideland oder Ruinen** | 9 | 11 % | 89 % | -110 | -6 | 33 % |
| **Weideland oder Wüste** | 13 | 69 % | 31 % | +81 | +2 | 77 % |
| **Weideland oder Pilzwald** | 23 | 48 % | 48 % | -46 | -1 | 50 % |
| **Weideland oder Meer** | 23 | 57 % | 43 % | -56 | -15 | 57 % |
| **Felsenhöhen oder Ruinen** | 29 | 41 % | 59 % | -18 | -3 | 48 % |
| **Felsenhöhen oder Wüste** | 22 | 36 % | 64 % | -48 | -1 | 55 % |
| **Felsenhöhen oder Pilzwald** | 25 | 60 % | 40 % | +54 | +4 | 56 % |
| **Felsenhöhen oder Meer** | 33 | 67 % | 33 % | +45 | +2 | 67 % |
| **Ruinen oder Wüste** | 10 | 50 % | 50 % | +23 | 0 | 40 % |
| **Ruinen oder Pilzwald** | 41 | 59 % | 41 % | +8 | -1 | 49 % |
| **Ruinen oder Meer** | 25 | 60 % | 40 % | +1 | -8 | 64 % |
| **Wüste oder Pilzwald** | 16 | 56 % | 44 % | +81 | +3 | 56 % |
| **Wüste oder Meer** | 28 | 54 % | 46 % | -22 | -3 | 54 % |
| **Pilzwald oder Meer** | 37 | 54 % | 43 % | -77 | -12 | 53 % |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 1,2 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 60 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 6,7 je Partie (81 % treffen), Horn Toss 4,0 je Partie (90 % treffen), Roar 1,8 je Partie (73 % treffen), Shake them off 1,1 je Partie (74 % treffen).
- **Der Pechkessel:** In 236 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 72 % davon wird gegossen und trifft im Mittel 2,2 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 0,9, Neuling 0,6, gierig 2,9, Raser 1,6, Baumeister 1,3, kriegerisch 0,7, roter Weg 0,7, Blutrausch 0,4, planlos 0,6.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (91 von 91), Crimson auf Wegstück 4 (89 von 91), zum Red Colossus auf Wegstück 6 (67 von 91).
- **Der Wurm** kommt in 549 von 1001 Partien, und auf 97 von 100 Reisen, die das Tal erreichen.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 46 von 81, Neuling 16 von 41, gierig 2 von 19, Raser 0 von 10, nur die Stadt 4 von 10, Baumeister 6 von 40, kriegerisch 6 von 60, roter Weg 9 von 73.

## Was vorgekommen ist

28 von 29 Befehle (nie: LetGrow), alle 15 Gebäude, 6 von 7 Ausbaustufen (nie: Lodge), alle 14 Angreifer, alle 23 Todesarten, alle 34 Begegnungen, 100 von 102 Antworten (nie: (BellRope, 0), (NobodyDiesHere, 0)), 113 von 115 Ausgänge (nie: BellRung, BedsTreated).
