# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: sorgfältig 93, roter Weg 92, kriegerisch 71, Neuling 64, Baumeister 46, gierig 33, nur die Stadt 15, Raser 11, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 92 auf bis zu 0 (»füttert nie«). Am ehesten verzeiht das Spiel »ruft nie jemanden zurück«: 94 kommen an, mit 3,1 statt 3,3 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 97 % nach Minute 12 und nach im Mittel 14 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Ausbau | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 93 | 0 | 4 | 2 | 25,3 | 12 (12) | 3 (3) | 97 % | 16 | 2,0 | 8 | 0,1 + 0,7 |
| Neuling | 91 | 64 | 0 | 23 | 13 | 25,1 | 8 (7) | 6 (6) | 85 % | 13 | 0,4 | 7 | 0,8 + 1,3 |
| gierig | 91 | 33 | 0 | 65 | 2 | 25,4 | 14 (14) | 5 (5) | 90 % | 16 | 1,2 | 7 | 1,1 + 1,2 |
| Raser | 91 | 11 | 0 | 49 | 40 | 23,0 | 8 (5) | 5 (6) | 87 % | 13 | 0,3 | 6 | 0,5 + 0,5 |
| nur die Stadt | 91 | 15 | 0 | 38 | 46 | 23,1 | 7 (3) | 7 (11) | 91 % | 5 | 0,5 | 6 | 3,1 + 2,2 |
| Baumeister | 91 | 46 | 0 | 36 | 18 | 26,7 | 10 (10) | 6 (7) | 92 % | 18 | 2,7 | 6 | 0,4 + 0,8 |
| kriegerisch | 91 | 71 | 0 | 22 | 7 | 24,5 | 10 (10) | 2 (3) | 91 % | 16 | 1,0 | 9 | 0,4 + 0,7 |
| roter Weg | 91 | 92 | 74 | 3 | 4 | 24,7 | 8 (8) | 7 (8) | 48 % | 14 | 1,9 | 8 | 0,9 + 1,7 |
| Blutrausch | 91 | 0 | 0 | 97 | 3 | 10,0 | – (7) | – (4) | – | 10 | 0,0 | 1 | 4,7 + 4,0 |
| planlos | 91 | 0 | 0 | 5 | 95 | 10,2 | – (0) | – (6) | – | 2 | 0,4 | 1 | 0,7 + 0,5 |
| tut nichts | 91 | 0 | 0 | 81 | 19 | 10,4 | – (4) | – (2) | – | 2 | 0,0 | 1 | 5,3 + 3,5 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ·  ▄  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▃  ·  ▃  ·  █  ▃  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ·  ▂  █  ▅  ·  ·  ·  ·  ·
                ·  ▁  ·  ·  ▁  ▂  ▅  ▅  █  ▁  ·  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ▁  █  ▆  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▁  ▄  █  █  ▅  ·  ·  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ▃  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ▂  ▂  ▅  █  ▅  ▂  ·  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ▁  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ▂  ▅  ▇  █  ▇  ▂  ·  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  █  ▇  ▂  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▂  ▁  ▃  █  █  ▁  ·  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ·  ▆  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  █  ▇  ▇  ▂  ·  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ▁  ▅  █  ▁  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ·  █  ▂  ▂  ·  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  █  █  ▄  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ▇  █  ▃  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ▁  █  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 3,3 | erschlagen 47 %, geblieben 16 %, Wurm 14 %, fortgegangen 5 %, Fieber 5 % |
| Neuling | 6,7 | geblieben 55 %, erschlagen 24 %, Wurm 8 %, Fieber 4 %, verhungert 2 % |
| gierig | 5,5 | erschlagen 26 %, verhungert 24 %, geblieben 21 %, erfroren 10 %, Fieber 7 % |
| Raser | 7,1 | erschlagen 55 %, verhungert 11 %, geblieben 11 %, erfroren 11 %, Wurm 3 % |
| nur die Stadt | 9,9 | geblieben 34 %, erschlagen 33 %, erfroren 13 %, fortgegangen 7 %, erschossen 4 % |
| Baumeister | 7,8 | erschlagen 42 %, geblieben 33 %, erfroren 10 %, Wurm 5 %, erschossen 4 % |
| kriegerisch | 3,8 | verhungert 41 %, erschlagen 32 %, Wurm 5 %, geblieben 5 %, erschossen 4 % |
| roter Weg | 7,6 | geopfert 58 %, erschlagen 17 %, geblieben 7 %, verschlungen 5 %, Wurm 3 % |
| Blutrausch | 4,8 | geopfert 88 %, erschlagen 4 %, geblieben 2 %, fortgegangen 2 %, erfroren 1 % |
| planlos | 6,0 | verhungert 74 %, geblieben 8 %, erfroren 6 %, fortgegangen 4 %, erschlagen 3 % |
| tut nichts | 2,5 | geblieben 38 %, erschlagen 28 %, gestürzt 17 %, verhungert 12 %, fortgegangen 3 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 92 % | 25,2 | 12,0 | 3,3 | 87 % | 0,1 |
| rastet nie | 89 % | 25,2 | 11,9 | 3,1 | 67 % | 0,2 |
| füttert nie | 0 % | 14,6 | 11,9 | 1,1 | 0 % | 0,2 |
| eilt immer | 20 % | 24,3 | 7,2 | 4,4 | 21 % | 0,4 |
| achtet nicht auf die Balance | 64 % | 25,9 | 10,8 | 3,8 | 58 % | 0,4 |
| baut keine Verteidigung | 68 % | 24,3 | 7,4 | 8,2 | 87 % | 0,1 |
| verzichtet auf den Pechkessel | 87 % | 24,9 | 11,7 | 3,0 | 82 % | 0,1 |
| ruft nie jemanden zurück | 94 % | 25,4 | 12,7 | 3,1 | 87 % | 0,1 |
| geht durch jede Nacht | 84 % | 24,9 | 11,7 | 3,5 | 82 % | 0,1 |
| achtet nicht aufs Wetter | 91 % | 24,8 | 12,1 | 3,2 | 88 % | 0,1 |
| achtet nicht auf die Hitze | 84 % | 25,3 | 11,7 | 3,4 | 80 % | 0,2 |
| hält am Waldrand niemanden fest | 85 % | 24,3 | 8,6 | 7,8 | 91 % | 0,1 |
| geht schwer in jede Tiefe | 92 % | 25,0 | 12,0 | 3,4 | 87 % | 0,1 |
| nimmt immer den kurzen Weg | 92 % | 23,9 | 11,3 | 2,9 | 86 % | 0,1 |
| tut nichts gegen das Fieber | 91 % | 25,2 | 10,9 | 5,2 | 88 % | 0,1 |
| opfert ein Mal am Blutaltar | 87 % | 24,1 | 9,3 | 4,7 | 87 % | 0,1 |

## Landschaften

Der sorgfältige Spieler mit einer festen Regel für jede Gabelung, in denselben Welten.

| Er wählt den Weg … | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nach Lage | 100 | 92 % | 25,0 | 12,0 | 3,3 | 87 % | 1543 |
| immer Weideland | 100 | 91 % | 25,2 | 12,0 | 3,3 | 87 % | 1533 |
| immer Felsenhöhen | 100 | 91 % | 24,4 | 11,9 | 3,0 | 85 % | 1529 |
| immer Ruinen | 100 | 91 % | 25,3 | 12,1 | 3,1 | 86 % | 1528 |
| immer Wüste | 100 | 93 % | 25,1 | 11,9 | 3,4 | 87 % | 1549 |
| immer Pilzwald | 100 | 91 % | 25,3 | 11,7 | 3,6 | 86 % | 1520 |
| immer Meer | 100 | 94 % | 25,3 | 11,5 | 2,5 | 89 % | 1503 |
| nie Weideland | 100 | 96 % | 24,2 | 11,0 | 2,8 | 89 % | 1507 |
| nie Felsenhöhen | 100 | 92 % | 26,4 | 11,5 | 3,6 | 90 % | 1525 |
| nie Ruinen | 100 | 92 % | 26,4 | 11,2 | 3,4 | 84 % | 1489 |
| nie Wüste | 100 | 94 % | 25,5 | 13,3 | 2,0 | 84 % | 1555 |
| nie Pilzwald | 100 | 94 % | 25,1 | 11,7 | 2,6 | 88 % | 1536 |
| nie Meer | 100 | 92 % | 25,0 | 12,1 | 3,2 | 87 % | 1547 |
| viele Landschaften | 100 | 98 % | 25,1 | 11,7 | 2,7 | 91 % | 1567 |

Immer durch die Ruinen, sooft es geht: Leise heißt gehen, stehen und lauschen, spät erst dann stillstehen, wenn sie zwischen uns sind, laut heißt weitergehen und kämpfen, bis niemand mehr zu wecken ist.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 100 | 91 % | 25,3 | 12,1 | 3,1 | 86 % | 1528 |
| sorgfältig, spät | 100 | 92 % | 25,0 | 12,2 | 3,1 | 86 % | 1554 |
| sorgfältig, laut | 100 | 71 % | 23,6 | 8,2 | 6,5 | 87 % | 1219 |
| kriegerisch, leise | 100 | 59 % | 24,2 | 10,7 | 2,9 | 52 % | 1171 |
| kriegerisch, spät | 100 | 49 % | 23,9 | 9,0 | 4,3 | 41 % | 1029 |
| kriegerisch, laut | 100 | 66 % | 23,9 | 8,5 | 4,8 | 61 % | 1136 |
| wehrlos, leise | 100 | 70 % | 23,8 | 8,3 | 7,8 | 86 % | 1202 |
| wehrlos, spät | 100 | 74 % | 23,7 | 8,9 | 7,1 | 84 % | 1282 |
| wehrlos, laut | 100 | 21 % | 18,9 | 1,6 | 12,6 | 90 % | 500 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, Tote, wie oft jemand schwer verwundet zusammenbrach, der Mut im Mittel, dazu wie viele Schlafwandler kamen und wie viele davon geweckt wurden, wie oft eine Gruppe aufstand, wie viele Gruppen dann im Mittel kamen und wie oft die Stadt am Ende leer war.

| Spielweise | Minuten | steht | Vorsprung | Tote | schwer verwundet | Mut | Schlafwandler | geweckt | aufgewacht | Gruppen | leer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 3,1 | 19 % | -39 | 0,1 | 0,1 | 78 % | 0,7 | 18 % | 1 % | 2,0 | 0 % |
| sorgfältig, spät | 3,0 | 26 % | -41 | 0,2 | 0,1 | 77 % | 1,9 | 85 % | 47 % | 1,1 | 0 % |
| sorgfältig, laut | 2,5 | 19 % | -17 | 1,4 | 5,2 | 74 % | 0,5 | 92 % | 96 % | 2,6 | 69 % |
| kriegerisch, leise | 3,2 | 21 % | -43 | 0,5 | 0,1 | 74 % | 0,8 | 6 % | 1 % | 2,0 | 0 % |
| kriegerisch, spät | 3,2 | 28 % | -49 | 0,4 | 0,1 | 73 % | 1,9 | 77 % | 48 % | 1,3 | 0 % |
| kriegerisch, laut | 2,6 | 19 % | -20 | 0,7 | 2,1 | 71 % | 0,6 | 87 % | 100 % | 2,7 | 88 % |
| wehrlos, leise | 3,2 | 21 % | -46 | 0,3 | 0,2 | 72 % | 0,9 | 15 % | 2 % | 2,0 | 0 % |
| wehrlos, spät | 3,1 | 29 % | -49 | 0,2 | 0,1 | 74 % | 2,2 | 86 % | 74 % | 1,3 | 0 % |
| wehrlos, laut | 2,3 | 16 % | -9 | 4,9 | 8,6 | 66 % | 0,7 | 87 % | 99 % | 2,6 | 33 % |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,2) | 0,2 (0,2) | 0,1 (0,0) | 0,2 (0,1) |
| sorgfältig, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,4 (0,1) | 0,1 (0,1) | 0,1 (0,1) | 0,0 (0,0) |
| sorgfältig, laut | 0,0 (5,6) | 0,0 (5,1) | 0,0 (5,0) | 0,6 (3,6) | 3,0 (7,3) | 3,8 (7,8) | 5,4 (10,9) |
| kriegerisch, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,7 (0,1) | 0,6 (0,0) | 0,5 (0,0) | 0,5 (0,6) |
| kriegerisch, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,4 (0,1) | 0,7 (0,0) | 0,1 (0,1) | 0,7 (0,0) |
| kriegerisch, laut | 0,0 (0,5) | 0,0 (0,9) | 0,0 (0,7) | 0,9 (1,3) | 0,9 (3,5) | 0,8 (4,5) | 2,6 (8,4) |
| wehrlos, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,2) | 0,6 (0,3) | 0,0 (0,0) | 0,1 (0,0) |
| wehrlos, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,1 (0,1) | 0,8 (0,1) | 0,2 (0,0) | 0,2 (0,1) |
| wehrlos, laut | 0,0 (5,8) | 0,0 (8,8) | 1,4 (5,4) | 5,3 (8,5) | 6,7 (9,1) | 7,8 (9,7) | 9,0 (12,3) |

Immer durch die Wüste, sooft es geht: Eilig heißt von Schatten zu Schatten laufen und nie halten, solange das Tier rennen kann, ruhig in jedem Schatten rasten, auch neben den Hügeln, nachts im freien Schatten auf den Abend warten und durchgehen.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 100 | 90 % | 25,0 | 12,1 | 2,9 | 84 % | 1535 |
| sorgfältig, ruhig | 100 | 93 % | 25,5 | 11,8 | 3,2 | 88 % | 1546 |
| sorgfältig, nachts | 100 | 92 % | 25,2 | 11,9 | 3,4 | 87 % | 1545 |
| kriegerisch, eilig | 100 | 73 % | 24,1 | 9,0 | 4,4 | 62 % | 1212 |
| kriegerisch, ruhig | 100 | 75 % | 24,4 | 9,7 | 3,9 | 64 % | 1266 |
| kriegerisch, nachts | 100 | 74 % | 24,3 | 9,8 | 3,2 | 64 % | 1274 |
| wehrlos, eilig | 100 | 68 % | 23,2 | 7,3 | 8,0 | 90 % | 1152 |
| wehrlos, ruhig | 100 | 66 % | 23,6 | 6,6 | 9,3 | 88 % | 1086 |
| wehrlos, nachts | 100 | 69 % | 23,7 | 8,1 | 8,0 | 85 % | 1184 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, wie sich Nahrung und Kraft verändert haben, die größte Hitze, wie viele umfielen, wie oft sich das Tier hinlegte, wie viele Dry aufstanden, was sie tranken, Tote und wie oft jemand schwer verwundet zusammenbrach.

| Spielweise | Minuten | steht | Vorsprung | Nahrung | Kraft | Hitze | umgefallen | hingelegt | aufgestanden | getrunken | Tote | schwer verwundet |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 3,2 | 24 % | +8 | -10 | -13 | 55 % | 0,4 | 0,0 | 14,6 | 1,5 | 0,9 | 0,9 |
| sorgfältig, ruhig | 3,8 | 31 % | -25 | -1 | +6 | 43 % | 0,1 | 0,0 | 12,7 | 1,9 | 0,9 | 0,9 |
| sorgfältig, nachts | 3,5 | 28 % | -11 | -7 | +4 | 46 % | 0,2 | 0,0 | 15,6 | 1,2 | 0,8 | 0,9 |
| kriegerisch, eilig | 3,1 | 21 % | +15 | -8 | -9 | 50 % | 0,2 | 0,0 | 14,4 | 0,4 | 0,7 | 0,6 |
| kriegerisch, ruhig | 3,7 | 29 % | -18 | -8 | +4 | 41 % | 0,0 | 0,0 | 12,5 | 0,2 | 0,7 | 0,5 |
| kriegerisch, nachts | 3,4 | 26 % | -3 | -8 | +4 | 43 % | 0,0 | 0,0 | 15,0 | 0,1 | 0,5 | 0,6 |
| wehrlos, eilig | 3,0 | 21 % | +17 | -15 | -17 | 58 % | 0,5 | 0,1 | 14,2 | 1,9 | 1,3 | 1,5 |
| wehrlos, ruhig | 3,5 | 28 % | -15 | -13 | +2 | 41 % | 0,0 | 0,0 | 12,0 | 5,5 | 2,4 | 2,8 |
| wehrlos, nachts | 3,3 | 24 % | -1 | -14 | -5 | 49 % | 0,2 | 0,0 | 14,6 | 3,1 | 1,6 | 1,9 |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 0,0 (0,0) | 0,0 (0,5) | 1,1 (0,7) | 0,7 (0,3) | 1,5 (1,1) | 1,8 (2,0) | 0,2 (0,5) |
| sorgfältig, ruhig | 0,0 (0,0) | 0,1 (0,6) | 0,9 (0,4) | 0,6 (0,6) | 1,6 (1,3) | 1,7 (1,4) | 1,1 (1,2) |
| sorgfältig, nachts | 0,0 (0,0) | 0,0 (0,7) | 0,8 (0,3) | 0,4 (0,6) | 1,7 (1,5) | 1,3 (1,2) | 1,2 (1,1) |
| kriegerisch, eilig | 0,0 (0,0) | 0,0 (0,5) | 0,8 (0,4) | 0,3 (0,1) | 1,4 (0,8) | 1,3 (0,8) | 3,1 (2,0) |
| kriegerisch, ruhig | 0,0 (0,0) | 0,0 (0,4) | 0,7 (0,2) | 0,1 (0,1) | 1,3 (0,6) | 1,1 (1,0) | 1,4 (1,2) |
| kriegerisch, nachts | 0,0 (0,0) | 0,0 (0,6) | 0,6 (0,5) | 0,6 (0,0) | 0,8 (0,4) | 1,2 (1,1) | 1,4 (1,0) |
| wehrlos, eilig | 0,0 (0,0) | 0,2 (0,8) | 0,8 (0,7) | 3,1 (3,9) | 2,1 (2,2) | 2,0 (1,9) | 2,8 (3,1) |
| wehrlos, ruhig | 0,0 (0,0) | 0,2 (1,4) | 0,8 (1,0) | 7,0 (7,2) | 3,6 (3,4) | 5,4 (5,5) | 4,1 (4,2) |
| wehrlos, nachts | 0,0 (0,0) | 0,1 (0,8) | 0,9 (0,9) | 4,2 (3,9) | 2,6 (2,7) | 3,3 (3,6) | 2,4 (2,7) |

Mittel je Wegstück, nur die Wegstücke 3 bis 7. »Steht« ist der Anteil der Zeit, in der das Tier rastet oder liegt. Bei den Vorräten steht, was gesammelt wurde, und in Klammern, wie sich das Lager verändert hat. Kraft, Gesundheit und Zorn (im Mittel) in Prozentpunkten, Vorsprung in Sekunden.

| Spielweise | Landschaft | Anteil | Minuten | steht | Holz | Stein | Nahrung | Kräuter | Kraft | Gesundheit | Vorsprung | Leute | Tote | Kämpfe | Zorn | Schütteln | endet hier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 24 % | 4,2 | 22 % | 43 (+8) | 2 (-2) | 95 (+7) | 1 (-1) | -1 | -1 | -44 | 1,0 | 0,5 | 1,2 | 3,9 | 0,0 | 0 % |
| sorgfältig | Felsenhöhen | 16 % | 2,7 | 20 % | 8 (-4) | 5 (+4) | 39 (-11) | 1 (+0) | -9 | -3 | -30 | 0,5 | 0,2 | 0,9 | 4,3 | 0,0 | 0 % |
| sorgfältig | Ruinen | 19 % | 3,0 | 20 % | 18 (+3) | 9 (+6) | 50 (+2) | 0 (+5) | +19 | -1 | -35 | 1,0 | 0,1 | 0,4 | 3,2 | 0,0 | 0 % |
| sorgfältig | Wüste | 24 % | 3,4 | 26 % | 7 (-4) | 5 (+4) | 65 (-3) | 0 (+0) | +1 | -1 | -1 | -0,8 | 1,2 | 2,6 | 2,5 | 0,0 | 1 % |
| sorgfältig | Pilzwald | 16 % | 3,2 | 12 % | 25 (+3) | 3 (-1) | 94 (+16) | 4 (-5) | -35 | -1 | -13 | 0,1 | 0,7 | 0,8 | 2,4 | 0,0 | 0 % |
| sorgfältig | Meer | 1 % | 3,7 | 18 % | 8 (-12) | 0 (-4) | 92 (+2) | 1 (-2) | -6 | 0 | -18 | 0,5 | 0,0 | 1,5 | 0,0 | 0,0 | 0 % |
| Neuling | Weideland | 14 % | 4,3 | 22 % | 29 (+3) | 2 (-1) | 70 (-6) | 1 (+0) | +5 | -3 | -47 | 0,7 | 0,9 | 1,1 | 7,3 | 0,1 | 2 % |
| Neuling | Felsenhöhen | 15 % | 2,8 | 20 % | 5 (-3) | 5 (+4) | 33 (-16) | 1 (+1) | -14 | -10 | -40 | 0,3 | 0,5 | 0,9 | 9,9 | 0,2 | 6 % |
| Neuling | Ruinen | 16 % | 3,3 | 23 % | 15 (+1) | 6 (+4) | 44 (+0) | 0 (+4) | +25 | -5 | -50 | 0,9 | 0,3 | 0,8 | 6,8 | 0,2 | 3 % |
| Neuling | Wüste | 19 % | 3,5 | 24 % | 3 (-2) | 4 (+4) | 37 (-24) | 1 (+0) | -15 | -7 | -10 | -0,6 | 1,1 | 2,4 | 6,4 | 0,1 | 5 % |
| Neuling | Pilzwald | 15 % | 3,4 | 17 % | 20 (+1) | 2 (+0) | 72 (+9) | 3 (+3) | -10 | -3 | -27 | -2,8 | 3,6 | 0,7 | 6,4 | 0,1 | 4 % |
| Neuling | Meer | 20 % | 3,6 | 17 % | 10 (-6) | 0 (-6) | 72 (-12) | 2 (-4) | -8 | -5 | -22 | 0,2 | 0,1 | 1,0 | 5,2 | 0,1 | 8 % |

Befehle je Minute auf denselben Wegstücken. Schläge sind Stomp, Horn Toss, Roar und Shake them off.

| Spielweise | Landschaft | Rast | Eile | Füttern | Kraulen | Schläge | Festhalten | Marken | Horn | Bauen | Straßenfeuer | Kappen |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 0,67 | 0,03 | 0,84 | 1,85 | 0,62 | 0,25 | 2,33 | 0,04 | 0,37 | 0,03 | 0,00 |
| sorgfältig | Felsenhöhen | 0,58 | 0,03 | 0,79 | 1,98 | 0,84 | 0,14 | 1,38 | 0,07 | 0,16 | 0,04 | 0,00 |
| sorgfältig | Ruinen | 0,73 | 0,00 | 0,77 | 1,69 | 0,28 | 0,34 | 1,43 | 0,00 | 0,26 | 0,01 | 0,00 |
| sorgfältig | Wüste | 1,35 | 0,56 | 1,22 | 1,97 | 1,52 | 0,18 | 1,74 | 0,24 | 0,22 | 0,01 | 0,00 |
| sorgfältig | Pilzwald | 0,78 | 0,00 | 1,32 | 1,86 | 0,92 | 1,60 | 1,66 | 0,06 | 0,34 | 0,02 | 1,90 |
| sorgfältig | Meer | 0,94 | 0,00 | 1,01 | 1,48 | 0,67 | 0,13 | 2,89 | 0,07 | 0,34 | 0,00 | 0,00 |
| Neuling | Weideland | 0,43 | 0,00 | 0,66 | 1,41 | 0,57 | 0,17 | 2,17 | 0,06 | 0,26 | 0,01 | 0,00 |
| Neuling | Felsenhöhen | 0,34 | 0,01 | 0,72 | 1,70 | 0,86 | 0,21 | 2,04 | 0,07 | 0,13 | 0,01 | 0,00 |
| Neuling | Ruinen | 0,49 | 0,01 | 0,61 | 1,16 | 0,32 | 0,13 | 1,65 | 0,11 | 0,22 | 0,02 | 0,00 |
| Neuling | Wüste | 0,53 | 0,03 | 0,86 | 1,62 | 1,13 | 0,14 | 1,67 | 0,20 | 0,08 | 0,01 | 0,00 |
| Neuling | Pilzwald | 0,30 | 0,00 | 0,89 | 1,38 | 0,70 | 0,30 | 1,35 | 0,09 | 0,25 | 0,01 | 0,00 |
| Neuling | Meer | 0,40 | 0,03 | 0,96 | 1,08 | 0,76 | 0,23 | 3,17 | 0,02 | 0,17 | 0,02 | 0,00 |

- **Weideland und Felsenhöhen**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Festhalten, Marken, Bauen.
- **Weideland und Ruinen**: 2 von 11 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Marken.
- **Weideland und Wüste**: 5 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Schläge, Horn, Bauen.
- **Weideland und Pilzwald**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Festhalten, Kappen.
- **Weideland und Meer**: 1 von 11 Werten unterscheiden sich um mindestens die Hälfte: Festhalten.
- **Felsenhöhen und Ruinen**: 2 von 11 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Festhalten.
- **Felsenhöhen und Wüste**: 5 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Füttern, Schläge, Horn.
- **Felsenhöhen und Pilzwald**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Festhalten, Bauen, Kappen.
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
| **Weideland oder Felsenhöhen** | 15 | 47 % | 53 % | +11 | -2 | 40 % |
| **Weideland oder Ruinen** | 9 | 11 % | 89 % | -94 | -3 | 56 % |
| **Weideland oder Wüste** | 13 | 54 % | 46 % | +6 | -6 | 69 % |
| **Weideland oder Pilzwald** | 22 | 55 % | 45 % | -22 | -2 | 55 % |
| **Weideland oder Meer** | 23 | 83 % | 17 % | +70 | -1 | 83 % |
| **Felsenhöhen oder Ruinen** | 30 | 43 % | 57 % | +49 | +4 | 37 % |
| **Felsenhöhen oder Wüste** | 21 | 52 % | 48 % | -43 | -6 | 71 % |
| **Felsenhöhen oder Pilzwald** | 26 | 50 % | 50 % | +14 | -1 | 38 % |
| **Felsenhöhen oder Meer** | 33 | 64 % | 36 % | +31 | -2 | 64 % |
| **Ruinen oder Wüste** | 10 | 60 % | 40 % | +23 | +5 | 50 % |
| **Ruinen oder Pilzwald** | 41 | 56 % | 44 % | +43 | +4 | 49 % |
| **Ruinen oder Meer** | 24 | 71 % | 29 % | -4 | -8 | 75 % |
| **Wüste oder Pilzwald** | 17 | 47 % | 53 % | -9 | 0 | 59 % |
| **Wüste oder Meer** | 28 | 46 % | 54 % | -36 | -8 | 46 % |
| **Pilzwald oder Meer** | 38 | 55 % | 45 % | -48 | -9 | 53 % |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 1,2 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 60 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 6,6 je Partie (81 % treffen), Horn Toss 4,0 je Partie (90 % treffen), Roar 1,8 je Partie (72 % treffen), Shake them off 1,0 je Partie (74 % treffen).
- **Der Pechkessel:** In 229 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 71 % davon wird gegossen und trifft im Mittel 2,3 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 0,9, Neuling 0,6, gierig 3,1, Raser 2,0, Baumeister 1,3, kriegerisch 0,6, roter Weg 0,7, Blutrausch 0,5, planlos 0,6.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (91 von 91), Crimson auf Wegstück 4 (89 von 91), zum Red Colossus auf Wegstück 6 (71 von 91).
- **Der Wurm** kommt in 556 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 51 von 85, Neuling 19 von 58, gierig 2 von 30, Raser 0 von 10, nur die Stadt 2 von 14, Baumeister 6 von 42, kriegerisch 12 von 65, roter Weg 12 von 84.

## Was vorgekommen ist

28 von 29 Befehle (nie: LetGrow), alle 15 Gebäude, 6 von 7 Ausbaustufen (nie: Lodge), alle 14 Angreifer, alle 23 Todesarten, alle 34 Begegnungen, 101 von 102 Antworten (nie: (BellRope, 0)), 114 von 115 Ausgänge (nie: BellRung).
