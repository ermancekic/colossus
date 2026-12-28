# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: sorgfältig 92, roter Weg 87, kriegerisch 71, Neuling 59, Baumeister 49, gierig 29, nur die Stadt 24, Raser 22, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 92 auf bis zu 1 (»füttert nie«). Am ehesten verzeiht das Spiel »nimmt immer den kurzen Weg«: 95 kommen an, mit 2,9 statt 3,5 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 98 % nach Minute 12 und nach im Mittel 17 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Ausbau | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 92 | 0 | 3 | 4 | 25,0 | 13 (13) | 2 (3) | 96 % | 15 | 2,0 | 8 | 0,0 + 0,7 |
| Neuling | 91 | 59 | 0 | 25 | 15 | 25,3 | 8 (6) | 7 (8) | 83 % | 13 | 0,4 | 7 | 0,8 + 1,3 |
| gierig | 91 | 29 | 0 | 64 | 8 | 25,1 | 13 (13) | 3 (5) | 94 % | 16 | 1,0 | 7 | 1,1 + 1,0 |
| Raser | 91 | 22 | 0 | 44 | 34 | 23,2 | 7 (6) | 4 (6) | 90 % | 13 | 0,3 | 6 | 0,4 + 0,5 |
| nur die Stadt | 91 | 24 | 0 | 48 | 27 | 21,8 | 8 (4) | 8 (9) | 89 % | 4 | 0,7 | 5 | 3,5 + 2,6 |
| Baumeister | 91 | 49 | 0 | 35 | 15 | 26,9 | 12 (11) | 6 (7) | 88 % | 18 | 2,5 | 6 | 0,4 + 0,6 |
| kriegerisch | 91 | 71 | 0 | 19 | 10 | 24,1 | 11 (10) | 2 (3) | 91 % | 16 | 1,1 | 9 | 0,4 + 0,7 |
| roter Weg | 91 | 87 | 62 | 5 | 8 | 24,9 | 8 (8) | 7 (7) | 46 % | 14 | 1,5 | 8 | 1,1 + 1,7 |
| Blutrausch | 91 | 0 | 0 | 97 | 3 | 9,7 | – (7) | – (4) | – | 10 | 0,0 | 1 | 4,7 + 4,0 |
| planlos | 91 | 0 | 0 | 8 | 92 | 10,1 | – (0) | – (6) | – | 2 | 0,5 | 1 | 0,7 + 0,5 |
| tut nichts | 91 | 0 | 0 | 85 | 15 | 10,5 | – (5) | – (1) | – | 2 | 0,0 | 1 | 5,3 + 3,6 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ▁  ▅  █  ▃  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▃  █  █  ·  ·  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ·  ▂  █  ▃  ·  ·  ·  ·  ·
                ·  ▁  ·  ·  ·  ▂  ▅  █  █  ▆  ·  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ▁  █  ▅  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▂  ▆  █  ▇  ▅  ·  ·  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ▃  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ▄  ▄  ▄  █  █  ▂  ·  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ▃  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▃  ▅  █  █  ▄  ▂  ·  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  ▇  █  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▂  ·  ▃  █  ▆  ▁  ·  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ▁  ▆  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▄  ▅  █  ▆  ▃  ·  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ·  ▄  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▂  ▂  ▄  ▂  █  ▆  ·  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▂  █  █  ▅  ▃  ▁  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  █  █  ▄  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ▁  █  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 3,5 | erschlagen 49 %, geblieben 17 %, Wurm 13 %, Fieber 8 %, fortgegangen 5 % |
| Neuling | 8,0 | geblieben 51 %, erschlagen 25 %, Wurm 7 %, Fieber 5 %, verhungert 5 % |
| gierig | 5,9 | verhungert 30 %, erschlagen 26 %, geblieben 15 %, Fieber 7 %, erfroren 7 % |
| Raser | 6,7 | erschlagen 54 %, erfroren 13 %, verhungert 10 %, geblieben 9 %, Wurm 5 % |
| nur die Stadt | 9,0 | erschlagen 35 %, geblieben 31 %, erfroren 11 %, fortgegangen 7 %, erschossen 5 % |
| Baumeister | 7,1 | geblieben 41 %, erschlagen 37 %, erfroren 9 %, Wurm 4 %, Fieber 3 % |
| kriegerisch | 4,0 | erschlagen 46 %, verhungert 27 %, geblieben 6 %, erfroren 4 %, fortgegangen 4 % |
| roter Weg | 7,7 | geopfert 51 %, erschlagen 18 %, geblieben 13 %, verschlungen 5 %, Wurm 4 % |
| Blutrausch | 4,7 | geopfert 84 %, erschlagen 8 %, allein gegangen 2 %, geblieben 2 %, verhungert 2 % |
| planlos | 6,0 | verhungert 72 %, erschlagen 7 %, geblieben 7 %, erfroren 6 %, fortgegangen 3 % |
| tut nichts | 2,4 | geblieben 38 %, erschlagen 28 %, gestürzt 14 %, verhungert 11 %, fortgegangen 6 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 92 % | 24,9 | 12,0 | 3,5 | 88 % | 0,1 |
| rastet nie | 87 % | 24,8 | 11,9 | 3,0 | 68 % | 0,2 |
| füttert nie | 1 % | 14,3 | 11,9 | 1,1 | 1 % | 0,2 |
| eilt immer | 17 % | 23,4 | 7,0 | 4,7 | 22 % | 0,4 |
| achtet nicht auf die Balance | 59 % | 25,9 | 10,9 | 3,8 | 56 % | 0,4 |
| baut keine Verteidigung | 72 % | 24,7 | 8,3 | 7,2 | 87 % | 0,2 |
| verzichtet auf den Pechkessel | 89 % | 24,8 | 11,4 | 3,4 | 84 % | 0,1 |
| ruft nie jemanden zurück | 95 % | 24,9 | 12,8 | 3,1 | 90 % | 0,1 |
| geht durch jede Nacht | 85 % | 25,1 | 11,9 | 3,2 | 81 % | 0,1 |
| achtet nicht aufs Wetter | 94 % | 25,1 | 12,1 | 3,5 | 89 % | 0,0 |
| achtet nicht auf die Hitze | 84 % | 25,7 | 11,8 | 3,5 | 77 % | 0,2 |
| hält am Waldrand niemanden fest | 81 % | 24,4 | 8,1 | 8,1 | 91 % | 0,0 |
| geht schwer in jede Tiefe | 92 % | 24,9 | 11,9 | 3,6 | 87 % | 0,1 |
| nimmt immer den kurzen Weg | 95 % | 23,8 | 11,2 | 2,9 | 88 % | 0,1 |
| tut nichts gegen das Fieber | 86 % | 24,8 | 11,7 | 4,5 | 85 % | 0,1 |
| opfert ein Mal am Blutaltar | 89 % | 24,6 | 9,6 | 4,4 | 89 % | 0,1 |

## Landschaften

Der sorgfältige Spieler mit einer festen Regel für jede Gabelung, in denselben Welten.

| Er wählt den Weg … | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nach Lage | 100 | 92 % | 24,9 | 12,0 | 3,5 | 88 % | 1539 |
| immer Weideland | 100 | 91 % | 25,2 | 11,9 | 3,6 | 86 % | 1520 |
| immer Felsenhöhen | 100 | 91 % | 24,6 | 11,7 | 3,4 | 84 % | 1517 |
| immer Ruinen | 100 | 93 % | 25,2 | 12,3 | 3,0 | 88 % | 1548 |
| immer Wüste | 100 | 92 % | 24,9 | 11,8 | 3,5 | 87 % | 1525 |
| immer Pilzwald | 100 | 92 % | 25,3 | 11,5 | 3,6 | 89 % | 1523 |
| immer Meer | 100 | 96 % | 25,6 | 11,3 | 2,8 | 89 % | 1496 |
| nie Weideland | 100 | 91 % | 23,8 | 11,4 | 2,8 | 90 % | 1489 |
| nie Felsenhöhen | 100 | 96 % | 26,3 | 11,9 | 3,5 | 90 % | 1565 |
| nie Ruinen | 100 | 93 % | 26,3 | 10,5 | 3,6 | 86 % | 1464 |
| nie Wüste | 100 | 90 % | 25,5 | 12,9 | 2,7 | 83 % | 1513 |
| nie Pilzwald | 100 | 94 % | 25,1 | 11,3 | 2,8 | 88 % | 1519 |
| nie Meer | 100 | 91 % | 24,9 | 11,8 | 3,6 | 88 % | 1524 |
| viele Landschaften | 100 | 94 % | 24,8 | 11,6 | 2,6 | 92 % | 1522 |

Immer durch die Ruinen, sooft es geht: Leise heißt gehen, stehen und lauschen, spät erst dann stillstehen, wenn sie zwischen uns sind, laut heißt weitergehen und kämpfen, bis niemand mehr zu wecken ist.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 100 | 93 % | 25,2 | 12,3 | 3,0 | 88 % | 1548 |
| sorgfältig, spät | 100 | 93 % | 25,1 | 12,6 | 2,7 | 87 % | 1570 |
| sorgfältig, laut | 100 | 76 % | 23,6 | 7,4 | 7,4 | 91 % | 1226 |
| kriegerisch, leise | 100 | 69 % | 24,1 | 10,5 | 2,8 | 59 % | 1214 |
| kriegerisch, spät | 100 | 62 % | 23,6 | 9,8 | 3,4 | 57 % | 1153 |
| kriegerisch, laut | 100 | 68 % | 23,8 | 9,5 | 4,2 | 61 % | 1195 |
| wehrlos, leise | 100 | 73 % | 24,0 | 8,8 | 6,9 | 87 % | 1231 |
| wehrlos, spät | 100 | 66 % | 24,1 | 8,1 | 7,6 | 80 % | 1172 |
| wehrlos, laut | 100 | 27 % | 19,5 | 2,0 | 12,9 | 92 % | 574 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, Tote, wie oft jemand schwer verwundet zusammenbrach, der Mut im Mittel, dazu wie viele Schlafwandler kamen und wie viele davon geweckt wurden, wie oft eine Gruppe aufstand, wie viele Gruppen dann im Mittel kamen und wie oft die Stadt am Ende leer war.

| Spielweise | Minuten | steht | Vorsprung | Tote | schwer verwundet | Mut | Schlafwandler | geweckt | aufgewacht | Gruppen | leer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 3,2 | 18 % | -36 | 0,2 | 0,2 | 78 % | 0,8 | 12 % | 3 % | 2,0 | 0 % |
| sorgfältig, spät | 2,9 | 26 % | -38 | 0,0 | 0,1 | 77 % | 1,9 | 81 % | 49 % | 1,1 | 0 % |
| sorgfältig, laut | 2,5 | 18 % | -15 | 1,9 | 5,5 | 73 % | 0,6 | 81 % | 100 % | 2,7 | 68 % |
| kriegerisch, leise | 3,2 | 19 % | -42 | 0,5 | 0,1 | 75 % | 0,8 | 18 % | 0 % | 0,0 | 0 % |
| kriegerisch, spät | 3,2 | 27 % | -50 | 0,5 | 0,0 | 73 % | 2,0 | 77 % | 48 % | 1,1 | 0 % |
| kriegerisch, laut | 2,6 | 21 % | -24 | 0,5 | 1,3 | 70 % | 0,6 | 86 % | 98 % | 2,7 | 83 % |
| wehrlos, leise | 3,2 | 19 % | -40 | 0,3 | 0,3 | 75 % | 0,9 | 11 % | 1 % | 2,0 | 0 % |
| wehrlos, spät | 3,2 | 29 % | -51 | 0,2 | 0,1 | 75 % | 2,3 | 84 % | 73 % | 1,3 | 0 % |
| wehrlos, laut | 2,2 | 15 % | -5 | 5,2 | 9,3 | 68 % | 0,6 | 96 % | 100 % | 2,6 | 29 % |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,2) | 0,5 (0,2) | 0,2 (0,1) | 0,6 (0,6) |
| sorgfältig, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,1 (0,0) | 0,1 (0,6) | 0,0 (0,1) |
| sorgfältig, laut | 0,0 (4,7) | 0,0 (3,8) | 0,9 (4,3) | 1,1 (4,2) | 2,7 (6,6) | 5,9 (11,1) | 5,6 (11,3) |
| kriegerisch, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,1) | 1,1 (0,2) | 0,7 (0,1) | 0,4 (0,0) |
| kriegerisch, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,9 (0,1) | 0,4 (0,0) | 0,0 (0,1) | 0,3 (0,0) |
| kriegerisch, laut | 0,0 (0,5) | 0,0 (0,6) | 0,0 (0,8) | 0,6 (1,1) | 1,0 (1,8) | 0,2 (2,4) | 2,2 (8,1) |
| wehrlos, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,4 (0,4) | 0,5 (0,4) | 0,2 (0,3) | 0,4 (0,1) |
| wehrlos, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,1) | 0,1 (0,1) | 0,0 (0,3) | 0,3 (0,2) |
| wehrlos, laut | 0,0 (5,9) | 0,0 (8,6) | 2,6 (6,4) | 5,2 (8,7) | 6,5 (9,9) | 10,2 (12,9) | 7,4 (9,5) |

Immer durch die Wüste, sooft es geht: Eilig heißt von Schatten zu Schatten laufen und nie halten, solange das Tier rennen kann, ruhig in jedem Schatten rasten, auch neben den Hügeln, nachts im freien Schatten auf den Abend warten und durchgehen.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 100 | 91 % | 24,9 | 11,8 | 3,2 | 86 % | 1521 |
| sorgfältig, ruhig | 100 | 92 % | 25,2 | 11,9 | 3,6 | 87 % | 1535 |
| sorgfältig, nachts | 100 | 95 % | 24,8 | 12,3 | 3,2 | 88 % | 1572 |
| kriegerisch, eilig | 100 | 71 % | 23,8 | 8,2 | 4,7 | 58 % | 1161 |
| kriegerisch, ruhig | 100 | 73 % | 24,3 | 9,1 | 4,0 | 64 % | 1224 |
| kriegerisch, nachts | 100 | 67 % | 23,5 | 8,6 | 4,5 | 63 % | 1164 |
| wehrlos, eilig | 100 | 69 % | 23,4 | 7,5 | 8,0 | 88 % | 1150 |
| wehrlos, ruhig | 100 | 65 % | 23,7 | 7,4 | 8,0 | 83 % | 1131 |
| wehrlos, nachts | 100 | 65 % | 23,7 | 7,7 | 7,8 | 85 % | 1156 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, wie sich Nahrung und Kraft verändert haben, die größte Hitze, wie viele umfielen, wie oft sich das Tier hinlegte, wie viele Dry aufstanden, was sie tranken, Tote und wie oft jemand schwer verwundet zusammenbrach.

| Spielweise | Minuten | steht | Vorsprung | Nahrung | Kraft | Hitze | umgefallen | hingelegt | aufgestanden | getrunken | Tote | schwer verwundet |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 3,3 | 24 % | +7 | -9 | -13 | 55 % | 0,3 | 0,1 | 16,1 | 1,0 | 0,8 | 0,9 |
| sorgfältig, ruhig | 3,7 | 30 % | -22 | -4 | +4 | 41 % | 0,0 | 0,0 | 12,6 | 2,7 | 0,9 | 1,1 |
| sorgfältig, nachts | 3,5 | 27 % | -7 | -8 | +2 | 45 % | 0,1 | 0,0 | 15,9 | 2,2 | 0,9 | 1,0 |
| kriegerisch, eilig | 3,1 | 22 % | +15 | -10 | -13 | 54 % | 0,4 | 0,1 | 14,7 | 0,3 | 0,6 | 0,7 |
| kriegerisch, ruhig | 3,7 | 29 % | -21 | -7 | +7 | 42 % | 0,0 | 0,0 | 12,7 | 0,1 | 0,5 | 0,5 |
| kriegerisch, nachts | 3,4 | 25 % | -5 | -8 | +4 | 45 % | 0,1 | 0,0 | 15,7 | 0,6 | 0,8 | 0,7 |
| wehrlos, eilig | 3,0 | 21 % | +18 | -16 | -18 | 57 % | 0,5 | 0,1 | 14,3 | 2,0 | 1,6 | 2,0 |
| wehrlos, ruhig | 3,4 | 29 % | -15 | -12 | -2 | 42 % | 0,0 | 0,0 | 12,6 | 3,7 | 1,7 | 2,2 |
| wehrlos, nachts | 3,3 | 24 % | +1 | -15 | -5 | 47 % | 0,2 | 0,0 | 14,9 | 2,5 | 1,6 | 2,0 |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 0,0 (0,0) | 0,0 (0,6) | 0,3 (0,4) | 0,6 (0,6) | 1,5 (1,2) | 1,9 (1,7) | 1,8 (2,2) |
| sorgfältig, ruhig | 0,0 (0,0) | 0,1 (0,8) | 0,7 (0,5) | 0,0 (0,3) | 1,7 (1,7) | 1,9 (1,4) | 1,3 (1,4) |
| sorgfältig, nachts | 0,0 (0,0) | 0,1 (0,9) | 0,5 (0,2) | 0,4 (0,3) | 1,6 (1,3) | 1,8 (1,8) | 1,0 (1,5) |
| kriegerisch, eilig | 0,0 (0,0) | 0,0 (0,7) | 0,5 (0,3) | 1,5 (1,0) | 1,0 (0,7) | 1,4 (1,4) | 2,0 (1,1) |
| kriegerisch, ruhig | 0,0 (0,0) | 0,0 (0,5) | 0,2 (0,2) | 0,0 (0,2) | 1,2 (0,7) | 1,0 (0,4) | 0,7 (0,7) |
| kriegerisch, nachts | 0,0 (0,0) | 0,0 (0,6) | 0,4 (0,3) | 0,5 (0,0) | 1,6 (1,1) | 1,7 (1,1) | 1,7 (1,6) |
| wehrlos, eilig | 0,0 (0,0) | 0,2 (1,0) | 1,5 (1,6) | 2,2 (1,9) | 2,5 (2,6) | 3,8 (4,3) | 4,1 (5,3) |
| wehrlos, ruhig | 0,0 (0,0) | 0,2 (1,5) | 0,9 (1,0) | 2,0 (2,2) | 3,0 (3,0) | 3,7 (3,9) | 5,0 (5,4) |
| wehrlos, nachts | 0,0 (0,0) | 0,4 (1,2) | 1,0 (1,5) | 2,2 (2,8) | 2,2 (2,3) | 3,7 (3,5) | 3,5 (3,9) |

Mittel je Wegstück, nur die Wegstücke 3 bis 7. »Steht« ist der Anteil der Zeit, in der das Tier rastet oder liegt. Bei den Vorräten steht, was gesammelt wurde, und in Klammern, wie sich das Lager verändert hat. Kraft, Gesundheit und Zorn (im Mittel) in Prozentpunkten, Vorsprung in Sekunden.

| Spielweise | Landschaft | Anteil | Minuten | steht | Holz | Stein | Nahrung | Kräuter | Kraft | Gesundheit | Vorsprung | Leute | Tote | Kämpfe | Zorn | Schütteln | endet hier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 24 % | 4,2 | 22 % | 42 (+6) | 2 (-2) | 95 (+7) | 2 (+1) | -4 | -2 | -42 | 0,9 | 0,6 | 1,3 | 5,3 | 0,0 | 1 % |
| sorgfältig | Felsenhöhen | 17 % | 2,8 | 21 % | 8 (-3) | 6 (+4) | 37 (-13) | 1 (+1) | -11 | -4 | -33 | 0,7 | 0,3 | 0,9 | 6,7 | 0,0 | 1 % |
| sorgfältig | Ruinen | 19 % | 3,0 | 19 % | 19 (+3) | 8 (+4) | 54 (+5) | 0 (+4) | +18 | -1 | -34 | 0,7 | 0,2 | 0,3 | 2,5 | 0,0 | 1 % |
| sorgfältig | Wüste | 24 % | 3,4 | 26 % | 8 (-4) | 7 (+5) | 65 (-8) | 0 (+0) | -1 | -2 | -1 | -0,6 | 0,9 | 2,5 | 1,7 | 0,0 | 1 % |
| sorgfältig | Pilzwald | 15 % | 3,2 | 13 % | 27 (+3) | 3 (-1) | 101 (+20) | 3 (-7) | -28 | -2 | -13 | 0,3 | 0,8 | 0,8 | 1,9 | 0,0 | 0 % |
| sorgfältig | Meer | 1 % | 3,6 | 15 % | 13 (-11) | 0 (-10) | 135 (+10) | 1 (-14) | -10 | -1 | -12 | 0,8 | 0,0 | 1,0 | 0,0 | 0,0 | 0 % |
| Neuling | Weideland | 16 % | 4,2 | 23 % | 26 (+1) | 1 (-1) | 66 (-6) | 0 (0) | -1 | -7 | -54 | 0,3 | 1,2 | 1,3 | 11,6 | 0,1 | 9 % |
| Neuling | Felsenhöhen | 16 % | 2,7 | 18 % | 7 (-2) | 5 (+3) | 30 (-19) | 2 (+1) | -17 | -10 | -34 | 0,2 | 0,6 | 0,9 | 9,8 | 0,2 | 6 % |
| Neuling | Ruinen | 18 % | 3,1 | 20 % | 15 (+0) | 5 (+4) | 38 (+1) | 0 (+4) | +17 | -6 | -45 | 1,2 | 0,3 | 0,8 | 7,5 | 0,1 | 4 % |
| Neuling | Wüste | 18 % | 3,4 | 25 % | 4 (-2) | 4 (+3) | 35 (-19) | 0 (+1) | -8 | -3 | -4 | -0,7 | 1,0 | 2,5 | 4,8 | 0,1 | 4 % |
| Neuling | Pilzwald | 15 % | 3,6 | 16 % | 19 (+1) | 2 (+1) | 70 (+5) | 2 (+1) | -6 | -6 | -33 | -3,0 | 3,6 | 0,9 | 8,4 | 0,1 | 0 % |
| Neuling | Meer | 18 % | 3,7 | 17 % | 9 (-6) | 0 (-6) | 68 (-14) | 2 (-5) | -7 | -4 | -28 | 0,1 | 0,3 | 1,1 | 4,1 | 0,0 | 5 % |

Befehle je Minute auf denselben Wegstücken. Schläge sind Stomp, Horn Toss, Roar und Shake them off.

| Spielweise | Landschaft | Rast | Eile | Füttern | Kraulen | Schläge | Festhalten | Marken | Horn | Bauen | Straßenfeuer | Kappen |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 0,66 | 0,02 | 0,85 | 2,06 | 0,62 | 0,24 | 2,34 | 0,04 | 0,38 | 0,03 | 0,00 |
| sorgfältig | Felsenhöhen | 0,52 | 0,04 | 0,85 | 2,14 | 0,91 | 0,22 | 1,47 | 0,09 | 0,16 | 0,04 | 0,00 |
| sorgfältig | Ruinen | 0,77 | 0,01 | 0,80 | 1,70 | 0,30 | 0,37 | 1,47 | 0,00 | 0,27 | 0,03 | 0,00 |
| sorgfältig | Wüste | 1,51 | 0,61 | 1,19 | 1,96 | 1,44 | 0,16 | 1,67 | 0,22 | 0,21 | 0,00 | 0,00 |
| sorgfältig | Pilzwald | 0,81 | 0,00 | 1,30 | 1,86 | 0,77 | 1,63 | 1,78 | 0,04 | 0,36 | 0,01 | 1,95 |
| sorgfältig | Meer | 0,76 | 0,00 | 1,58 | 1,44 | 0,55 | 0,21 | 3,85 | 0,00 | 0,28 | 0,00 | 0,00 |
| Neuling | Weideland | 0,51 | 0,01 | 0,58 | 1,43 | 0,79 | 0,20 | 2,16 | 0,07 | 0,30 | 0,02 | 0,00 |
| Neuling | Felsenhöhen | 0,33 | 0,01 | 0,81 | 1,56 | 0,71 | 0,17 | 1,89 | 0,06 | 0,20 | 0,02 | 0,00 |
| Neuling | Ruinen | 0,50 | 0,01 | 0,56 | 1,29 | 0,27 | 0,13 | 1,83 | 0,08 | 0,24 | 0,01 | 0,00 |
| Neuling | Wüste | 0,52 | 0,03 | 0,83 | 1,50 | 1,04 | 0,12 | 1,75 | 0,24 | 0,12 | 0,01 | 0,00 |
| Neuling | Pilzwald | 0,27 | 0,00 | 0,84 | 1,52 | 0,84 | 0,34 | 1,26 | 0,11 | 0,24 | 0,00 | 0,00 |
| Neuling | Meer | 0,39 | 0,01 | 0,92 | 1,09 | 0,76 | 0,23 | 2,92 | 0,02 | 0,11 | 0,01 | 0,00 |

- **Weideland und Felsenhöhen**: 2 von 11 Werten unterscheiden sich um mindestens die Hälfte: Marken, Bauen.
- **Weideland und Ruinen**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Festhalten, Marken.
- **Weideland und Wüste**: 5 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Schläge, Horn, Bauen.
- **Weideland und Pilzwald**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Festhalten, Kappen.
- **Weideland und Meer**: 2 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Marken.
- **Felsenhöhen und Ruinen**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Festhalten, Bauen.
- **Felsenhöhen und Wüste**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Schläge, Horn.
- **Felsenhöhen und Pilzwald**: 5 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Füttern, Festhalten, Bauen, Kappen.
- **Felsenhöhen und Meer**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Schläge, Marken, Bauen.
- **Ruinen und Wüste**: 5 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Schläge, Festhalten, Horn.
- **Ruinen und Pilzwald**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Schläge, Festhalten, Kappen.
- **Ruinen und Meer**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Schläge, Festhalten, Marken.
- **Wüste und Pilzwald**: 7 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Schläge, Festhalten, Horn, Bauen, Kappen.
- **Wüste und Meer**: 5 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Schläge, Marken, Horn.
- **Pilzwald und Meer**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Festhalten, Marken, Kappen.

Der Gabelungsversuch: Der sorgfältige Spieler reist, und an jeder Gabelung wird derselbe Stand mit jedem Weg 4 Mal zu Ende gespielt. »Punkte« und »Ankunft« (von 100) sagen, was der erste Weg im Mittel mehr brachte, »gut gewählt«, wie oft der Spieler den besseren nahm.

| Lage | Gabelungen | besser: die erste | die zweite | Punkte | Ankunft | gut gewählt |
| --- | --- | --- | --- | --- | --- | --- |
| **Weideland oder Felsenhöhen** | 15 | 73 % | 27 % | +132 | +12 | 60 % |
| **Weideland oder Ruinen** | 10 | 30 % | 70 % | -35 | 0 | 40 % |
| **Weideland oder Wüste** | 12 | 50 % | 50 % | -50 | -10 | 42 % |
| **Weideland oder Pilzwald** | 21 | 52 % | 48 % | -19 | -2 | 52 % |
| **Weideland oder Meer** | 25 | 52 % | 48 % | -32 | -12 | 52 % |
| **Felsenhöhen oder Ruinen** | 30 | 40 % | 60 % | -33 | -1 | 53 % |
| **Felsenhöhen oder Wüste** | 19 | 63 % | 37 % | +53 | +3 | 37 % |
| **Felsenhöhen oder Pilzwald** | 22 | 50 % | 50 % | -8 | -3 | 32 % |
| **Felsenhöhen oder Meer** | 37 | 41 % | 59 % | -34 | -5 | 41 % |
| **Ruinen oder Wüste** | 10 | 50 % | 50 % | +292 | +22 | 50 % |
| **Ruinen oder Pilzwald** | 41 | 59 % | 41 % | +11 | +1 | 51 % |
| **Ruinen oder Meer** | 19 | 53 % | 47 % | -1 | -3 | 53 % |
| **Wüste oder Pilzwald** | 19 | 42 % | 58 % | -16 | +1 | 37 % |
| **Wüste oder Meer** | 28 | 46 % | 54 % | -46 | -4 | 46 % |
| **Pilzwald oder Meer** | 39 | 54 % | 44 % | -44 | -8 | 53 % |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 1,2 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 60 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 6,5 je Partie (80 % treffen), Horn Toss 3,9 je Partie (90 % treffen), Roar 1,8 je Partie (73 % treffen), Shake them off 1,1 je Partie (74 % treffen).
- **Der Pechkessel:** In 247 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 72 % davon wird gegossen und trifft im Mittel 2,2 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 0,9, Neuling 0,6, gierig 2,7, Raser 1,6, Baumeister 1,3, kriegerisch 0,7, roter Weg 0,8, Blutrausch 0,4, planlos 0,6.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (90 von 91), Crimson auf Wegstück 5 (86 von 91), zum Red Colossus auf Wegstück 7 (61 von 91).
- **Der Wurm** kommt in 548 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 53 von 84, Neuling 17 von 54, gierig 0 von 26, Raser 0 von 20, nur die Stadt 4 von 22, Baumeister 9 von 45, kriegerisch 15 von 65, roter Weg 10 von 79.

## Was vorgekommen ist

28 von 29 Befehle (nie: LetGrow), alle 15 Gebäude, 6 von 7 Ausbaustufen (nie: Lodge), alle 14 Angreifer, 21 von 23 Todesarten (nie: Shaken, LeftBehind), alle 34 Begegnungen, 98 von 102 Antworten (nie: (BookLikeOurs, 2), (BellRope, 0), (WeighingHouse, 1), (ItPasses, 2)), 111 von 115 Ausgänge (nie: ChoirSilent, BookPassed, BellRung, ScalesHerbs).
