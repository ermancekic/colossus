# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: sorgfältig 91, roter Weg 79, kriegerisch 74, Neuling 64, Baumeister 49, Raser 35, gierig 27, nur die Stadt 14, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 91 auf bis zu 2 (»füttert nie«). Am ehesten verzeiht das Spiel »opfert ein Mal am Blutaltar«: 95 kommen an, mit 3,5 statt 3,1 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 95 % nach Minute 12 und nach im Mittel 16 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Ausbau | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 91 | 0 | 2 | 7 | 25,2 | 12 (12) | 2 (2) | 97 % | 16 | 0,8 | 8 | 0,0 + 0,6 |
| Neuling | 91 | 64 | 0 | 27 | 9 | 25,6 | 9 (8) | 5 (6) | 76 % | 14 | 0,5 | 7 | 1,1 + 1,3 |
| gierig | 91 | 27 | 0 | 66 | 7 | 25,3 | 13 (13) | 6 (5) | 85 % | 16 | 0,9 | 7 | 1,3 + 1,1 |
| Raser | 91 | 35 | 0 | 35 | 30 | 24,5 | 10 (6) | 3 (6) | 88 % | 15 | 0,3 | 7 | 0,4 + 0,5 |
| nur die Stadt | 91 | 14 | 0 | 57 | 29 | 23,9 | 10 (4) | 5 (9) | 83 % | 5 | 1,0 | 6 | 3,3 + 2,2 |
| Baumeister | 91 | 49 | 0 | 44 | 7 | 27,3 | 11 (11) | 4 (5) | 90 % | 17 | 2,7 | 6 | 0,5 + 0,7 |
| kriegerisch | 91 | 74 | 0 | 14 | 12 | 24,7 | 10 (10) | 2 (2) | 90 % | 15 | 1,0 | 9 | 0,4 + 0,7 |
| roter Weg | 91 | 79 | 55 | 12 | 9 | 25,3 | 8 (7) | 6 (7) | 49 % | 13 | 1,7 | 8 | 0,9 + 1,6 |
| Blutrausch | 91 | 0 | 0 | 95 | 5 | 9,8 | – (7) | – (4) | – | 10 | 0,0 | 1 | 4,8 + 3,9 |
| planlos | 91 | 0 | 0 | 5 | 95 | 10,1 | – (0) | – (6) | – | 2 | 0,5 | 1 | 0,8 + 0,6 |
| tut nichts | 91 | 0 | 0 | 73 | 27 | 10,4 | – (4) | – (2) | – | 2 | 0,0 | 1 | 5,1 + 3,6 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ·  ▃  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▂  █  ▄  ·  ▂  ·  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ·  ▁  █  ▄  ·  ·  ·  ·  ·
                ·  ▂  ·  ·  ·  ▂  ▁  ▅  █  ▄  ▁  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ▁  █  ▄  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▃  ▆  ▇  █  ▅  ▁  ·  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ▂  █  ▃  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ▁  ▅  ▅  ▇  █  ▄  ·  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ▁  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▂  ▃  █  █  ▂  ·  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  ▇  █  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ·  ▃  ▃  ▅  █  ▂  ·  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ▁  ▃  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▃  ▇  ▃  █  ▃  ·  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ▁  ▃  █  ▃  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ▂  ▃  ▆  ▄  █  ▄  ·  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  █  █  ▃  ▂  ▁  ·  ▁  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ▇  █  ▅  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ▁  █  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 3,0 | erschlagen 48 %, geblieben 9 %, Fieber 8 %, verhungert 7 %, erschossen 7 % |
| Neuling | 6,2 | geblieben 53 %, erschlagen 22 %, Fieber 7 %, Wurm 5 %, erschossen 4 % |
| gierig | 5,7 | erschlagen 32 %, verhungert 23 %, erfroren 16 %, geblieben 10 %, Fieber 8 % |
| Raser | 6,4 | erschlagen 50 %, verhungert 15 %, erfroren 12 %, geblieben 9 %, Wurm 4 % |
| nur die Stadt | 9,0 | geblieben 31 %, erschlagen 25 %, erfroren 23 %, erschossen 6 %, fortgegangen 4 % |
| Baumeister | 6,3 | erschlagen 43 %, geblieben 21 %, erfroren 16 %, Wurm 6 %, erschossen 5 % |
| kriegerisch | 3,6 | erschlagen 44 %, verhungert 27 %, fortgegangen 5 %, erschossen 5 %, Fieber 5 % |
| roter Weg | 7,0 | geopfert 57 %, erschlagen 23 %, verschlungen 3 %, geblieben 3 %, Wurm 3 % |
| Blutrausch | 5,5 | geopfert 76 %, erschlagen 15 %, verhungert 3 %, geblieben 1 %, Felsbrocken 1 % |
| planlos | 6,1 | verhungert 70 %, erschlagen 8 %, erfroren 6 %, geblieben 5 %, fortgegangen 4 % |
| tut nichts | 2,8 | geblieben 50 %, erschlagen 20 %, verhungert 13 %, gestürzt 11 %, fortgegangen 5 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 91 % | 25,2 | 11,1 | 3,1 | 88 % | 0,1 |
| rastet nie | 86 % | 24,8 | 11,4 | 2,8 | 70 % | 0,3 |
| füttert nie | 2 % | 14,3 | 12,4 | 0,5 | 1 % | 0,4 |
| eilt immer | 50 % | 25,6 | 8,0 | 3,5 | 49 % | 0,4 |
| achtet nicht auf die Balance | 43 % | 26,2 | 8,8 | 5,0 | 39 % | 0,8 |
| baut keine Verteidigung | 68 % | 25,0 | 7,7 | 7,4 | 82 % | 0,1 |
| verzichtet auf den Pechkessel | 90 % | 25,2 | 11,0 | 3,2 | 87 % | 0,1 |
| ruft nie jemanden zurück | 90 % | 25,2 | 11,4 | 2,7 | 82 % | 0,2 |
| geht durch jede Nacht | 82 % | 25,1 | 11,2 | 3,0 | 79 % | 0,1 |
| achtet nicht aufs Wetter | 90 % | 25,2 | 11,0 | 3,1 | 87 % | 0,1 |
| achtet nicht auf die Hitze | 80 % | 25,7 | 11,1 | 3,1 | 80 % | 0,2 |
| hält am Waldrand niemanden fest | 86 % | 24,7 | 8,8 | 6,2 | 91 % | 0,0 |
| geht schwer in jede Tiefe | 90 % | 25,1 | 11,0 | 3,2 | 88 % | 0,1 |
| nimmt immer den kurzen Weg | 94 % | 23,9 | 10,9 | 2,6 | 84 % | 0,1 |
| tut nichts gegen das Fieber | 83 % | 25,1 | 10,7 | 3,8 | 86 % | 0,1 |
| opfert ein Mal am Blutaltar | 95 % | 24,7 | 9,6 | 3,5 | 92 % | 0,1 |

## Landschaften

Der sorgfältige Spieler mit einer festen Regel für jede Gabelung, in denselben Welten.

| Er wählt den Weg … | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nach Lage | 100 | 91 % | 25,1 | 11,1 | 3,1 | 88 % | 1480 |
| immer Weideland | 100 | 86 % | 25,3 | 10,8 | 3,3 | 85 % | 1433 |
| immer Felsenhöhen | 100 | 85 % | 24,8 | 11,2 | 2,9 | 82 % | 1434 |
| immer Ruinen | 100 | 88 % | 25,3 | 10,9 | 3,3 | 84 % | 1445 |
| immer Wüste | 100 | 89 % | 24,9 | 10,7 | 3,3 | 88 % | 1454 |
| immer Pilzwald | 100 | 93 % | 25,7 | 11,6 | 3,1 | 86 % | 1534 |
| immer Meer | 100 | 95 % | 25,9 | 11,2 | 2,3 | 89 % | 1518 |
| nie Weideland | 100 | 89 % | 24,0 | 10,2 | 2,9 | 82 % | 1419 |
| nie Felsenhöhen | 100 | 94 % | 26,3 | 12,0 | 2,4 | 90 % | 1560 |
| nie Ruinen | 100 | 86 % | 26,2 | 11,0 | 3,0 | 85 % | 1445 |
| nie Wüste | 100 | 90 % | 25,4 | 12,3 | 2,2 | 82 % | 1480 |
| nie Pilzwald | 100 | 88 % | 25,2 | 10,4 | 3,3 | 86 % | 1426 |
| nie Meer | 100 | 91 % | 25,2 | 11,4 | 3,1 | 86 % | 1488 |
| viele Landschaften | 100 | 94 % | 25,0 | 11,0 | 2,4 | 90 % | 1506 |

Immer durch die Ruinen, sooft es geht: Leise heißt gehen, stehen und lauschen, spät erst dann stillstehen, wenn sie zwischen uns sind, laut heißt weitergehen und kämpfen, bis niemand mehr zu wecken ist.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 100 | 88 % | 25,3 | 10,9 | 3,3 | 84 % | 1445 |
| sorgfältig, spät | 100 | 94 % | 25,2 | 11,2 | 3,1 | 85 % | 1524 |
| sorgfältig, laut | 100 | 84 % | 24,4 | 9,3 | 5,1 | 87 % | 1381 |
| kriegerisch, leise | 100 | 67 % | 24,9 | 9,9 | 2,8 | 56 % | 1211 |
| kriegerisch, spät | 100 | 61 % | 24,3 | 8,7 | 3,8 | 58 % | 1128 |
| kriegerisch, laut | 100 | 64 % | 24,2 | 8,2 | 4,4 | 62 % | 1142 |
| wehrlos, leise | 100 | 75 % | 24,7 | 8,6 | 6,8 | 81 % | 1243 |
| wehrlos, spät | 100 | 71 % | 24,5 | 8,1 | 7,1 | 79 % | 1233 |
| wehrlos, laut | 100 | 23 % | 20,1 | 1,7 | 12,4 | 90 % | 553 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, Tote, wie oft jemand schwer verwundet zusammenbrach, der Mut im Mittel, dazu wie viele Schlafwandler kamen und wie viele davon geweckt wurden, wie oft eine Gruppe aufstand, wie viele Gruppen dann im Mittel kamen und wie oft die Stadt am Ende leer war.

| Spielweise | Minuten | steht | Vorsprung | Tote | schwer verwundet | Mut | Schlafwandler | geweckt | aufgewacht | Gruppen | leer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 3,2 | 20 % | -40 | 0,3 | 0,1 | 76 % | 0,7 | 17 % | 0 % | 0,0 | 0 % |
| sorgfältig, spät | 3,0 | 26 % | -41 | 0,1 | 0,0 | 76 % | 1,9 | 82 % | 61 % | 1,2 | 0 % |
| sorgfältig, laut | 2,6 | 19 % | -16 | 1,1 | 3,8 | 72 % | 0,5 | 87 % | 98 % | 2,8 | 78 % |
| kriegerisch, leise | 3,3 | 21 % | -47 | 0,5 | 0,1 | 74 % | 0,7 | 8 % | 0 % | 0,0 | 0 % |
| kriegerisch, spät | 3,2 | 27 % | -48 | 0,4 | 0,0 | 73 % | 2,0 | 77 % | 44 % | 1,1 | 0 % |
| kriegerisch, laut | 2,6 | 19 % | -20 | 0,6 | 1,7 | 72 % | 0,6 | 95 % | 98 % | 2,7 | 89 % |
| wehrlos, leise | 3,3 | 22 % | -45 | 0,2 | 0,1 | 77 % | 0,8 | 8 % | 0 % | 0,0 | 0 % |
| wehrlos, spät | 3,1 | 29 % | -50 | 0,2 | 0,0 | 76 % | 2,2 | 85 % | 75 % | 1,3 | 0 % |
| wehrlos, laut | 2,2 | 13 % | -3 | 4,9 | 8,6 | 67 % | 0,6 | 91 % | 100 % | 2,5 | 30 % |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,0) | 0,3 (0,1) | 0,2 (0,2) | 0,7 (0,3) | 0,3 (0,0) |
| sorgfältig, spät | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,0) | 0,1 (0,1) | 0,0 (0,0) | 0,0 (0,0) | 0,1 (0,0) |
| sorgfältig, laut | 0,0 (2,8) | 0,0 (1,7) | 0,5 (0,8) | 0,7 (2,6) | 1,7 (4,8) | 2,9 (8,4) | 3,8 (9,9) |
| kriegerisch, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,5 (0,1) | 1,1 (0,2) | 0,3 (0,1) | 0,4 (0,0) |
| kriegerisch, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,6 (0,0) | 0,7 (0,0) | 0,1 (0,1) | 0,1 (0,0) |
| kriegerisch, laut | 0,0 (0,3) | 0,0 (0,4) | 0,0 (0,6) | 0,4 (0,7) | 1,4 (3,9) | 0,6 (3,2) | 3,0 (6,5) |
| wehrlos, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,2) | 0,4 (0,3) | 0,3 (0,0) | 0,4 (0,0) |
| wehrlos, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,1 (0,0) | 0,6 (0,0) | 0,3 (0,0) | 0,7 (0,7) |
| wehrlos, laut | 0,0 (5,9) | 0,0 (8,0) | 1,3 (6,3) | 5,0 (8,1) | 8,2 (10,2) | 7,7 (10,5) | 8,0 (9,6) |

Immer durch die Wüste, sooft es geht: Eilig heißt nie halten und von Schatten zu Schatten laufen, ruhig in jedem Schatten rasten, auch neben den Hügeln, nachts im freien Schatten auf den Abend warten und durchgehen.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 100 | 85 % | 25,1 | 10,0 | 3,6 | 77 % | 1388 |
| sorgfältig, ruhig | 100 | 82 % | 25,4 | 11,4 | 2,9 | 81 % | 1448 |
| sorgfältig, nachts | 100 | 95 % | 25,4 | 10,9 | 2,9 | 85 % | 1510 |
| kriegerisch, eilig | 100 | 52 % | 22,9 | 6,7 | 5,1 | 55 % | 969 |
| kriegerisch, ruhig | 100 | 67 % | 24,5 | 9,2 | 3,9 | 61 % | 1205 |
| kriegerisch, nachts | 100 | 70 % | 24,3 | 8,5 | 3,9 | 59 % | 1169 |
| wehrlos, eilig | 100 | 57 % | 23,8 | 6,5 | 8,4 | 77 % | 1034 |
| wehrlos, ruhig | 100 | 61 % | 24,2 | 7,3 | 8,1 | 82 % | 1107 |
| wehrlos, nachts | 100 | 59 % | 23,5 | 6,8 | 8,0 | 82 % | 1051 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, wie sich Nahrung und Kraft verändert haben, die größte Hitze, wie viele umfielen, wie oft sich das Tier hinlegte, wie viele Dry aufstanden, was sie tranken, Tote und wie oft jemand schwer verwundet zusammenbrach.

| Spielweise | Minuten | steht | Vorsprung | Nahrung | Kraft | Hitze | umgefallen | hingelegt | aufgestanden | getrunken | Tote | schwer verwundet |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 2,9 | 24 % | +25 | -14 | -24 | 58 % | 0,4 | 0,1 | 14,3 | 0,6 | 0,7 | 0,6 |
| sorgfältig, ruhig | 3,7 | 29 % | -22 | -7 | +3 | 43 % | 0,0 | 0,0 | 13,8 | 0,8 | 0,6 | 0,7 |
| sorgfältig, nachts | 3,4 | 27 % | -4 | -11 | +0 | 45 % | 0,0 | 0,0 | 15,4 | 1,0 | 0,6 | 0,8 |
| kriegerisch, eilig | 2,8 | 23 % | +29 | -13 | -23 | 57 % | 0,4 | 0,2 | 11,9 | 0,1 | 0,5 | 0,5 |
| kriegerisch, ruhig | 3,6 | 27 % | -18 | -9 | +5 | 43 % | 0,0 | 0,0 | 12,9 | 0,1 | 0,6 | 0,5 |
| kriegerisch, nachts | 3,3 | 26 % | +2 | -12 | +1 | 44 % | 0,0 | 0,0 | 15,0 | 0,0 | 0,8 | 0,7 |
| wehrlos, eilig | 2,9 | 24 % | +24 | -22 | -33 | 61 % | 0,6 | 0,3 | 14,2 | 1,7 | 1,5 | 1,5 |
| wehrlos, ruhig | 3,6 | 28 % | -20 | -14 | +0 | 43 % | 0,0 | 0,0 | 13,3 | 2,8 | 1,6 | 2,1 |
| wehrlos, nachts | 3,2 | 25 % | +2 | -15 | -8 | 46 % | 0,1 | 0,0 | 14,2 | 2,3 | 2,0 | 2,0 |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 0,0 (0,0) | 0,0 (0,2) | 0,5 (0,2) | 0,7 (0,5) | 1,1 (0,8) | 1,9 (1,7) | 1,6 (1,8) |
| sorgfältig, ruhig | 0,0 (0,0) | 0,1 (0,9) | 0,6 (0,3) | 0,5 (0,7) | 0,9 (0,5) | 1,4 (0,9) | 2,5 (2,0) |
| sorgfältig, nachts | 0,0 (0,0) | 0,0 (0,5) | 0,4 (0,3) | 0,7 (0,3) | 0,9 (0,9) | 1,6 (1,5) | 0,6 (0,6) |
| kriegerisch, eilig | 0,0 (0,0) | 0,0 (0,2) | 0,6 (0,3) | 0,1 (0,4) | 1,0 (0,8) | 1,3 (0,9) | 0,6 (0,3) |
| kriegerisch, ruhig | 0,0 (0,0) | 0,0 (0,5) | 0,5 (0,2) | 0,1 (0,4) | 1,5 (0,9) | 0,5 (0,4) | 1,0 (0,9) |
| kriegerisch, nachts | 0,0 (0,0) | 0,0 (0,8) | 0,7 (0,3) | 0,9 (0,9) | 1,6 (0,8) | 1,2 (0,5) | 1,2 (0,9) |
| wehrlos, eilig | 0,0 (0,0) | 0,2 (0,8) | 1,4 (1,5) | 2,3 (1,7) | 1,7 (1,2) | 3,9 (4,0) | 3,4 (3,1) |
| wehrlos, ruhig | 0,0 (0,0) | 0,2 (1,4) | 0,6 (1,0) | 3,5 (3,2) | 2,5 (2,7) | 3,6 (3,4) | 5,0 (4,3) |
| wehrlos, nachts | 0,0 (0,0) | 0,3 (1,2) | 1,2 (1,3) | 4,0 (3,2) | 3,0 (2,6) | 4,5 (3,5) | 2,8 (2,2) |

Mittel je Wegstück, nur die Wegstücke 3 bis 7. »Steht« ist der Anteil der Zeit, in der das Tier rastet oder liegt. Bei den Vorräten steht, was gesammelt wurde, und in Klammern, wie sich das Lager verändert hat. Kraft, Gesundheit und Zorn (im Mittel) in Prozentpunkten, Vorsprung in Sekunden.

| Spielweise | Landschaft | Anteil | Minuten | steht | Holz | Stein | Nahrung | Kräuter | Kraft | Gesundheit | Vorsprung | Leute | Tote | Kämpfe | Zorn | Schütteln | endet hier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 24 % | 4,2 | 21 % | 36 (+5) | 1 (-1) | 86 (+9) | 1 (-2) | -3 | -2 | -38 | 0,5 | 0,6 | 1,1 | 4,4 | 0,0 | 1 % |
| sorgfältig | Felsenhöhen | 14 % | 2,7 | 21 % | 6 (-3) | 5 (+4) | 19 (-14) | 1 (0) | -5 | -2 | -34 | 0,3 | 0,3 | 0,9 | 3,3 | 0,0 | 2 % |
| sorgfältig | Ruinen | 19 % | 3,0 | 19 % | 18 (+4) | 8 (+5) | 35 (+2) | 0 (+3) | +15 | +0 | -35 | 0,8 | 0,1 | 0,4 | 2,7 | 0,0 | 0 % |
| sorgfältig | Wüste | 27 % | 3,4 | 27 % | 7 (-3) | 6 (+4) | 53 (-11) | 0 (+0) | -2 | -1 | -5 | -0,4 | 0,8 | 2,6 | 2,5 | 0,0 | 3 % |
| sorgfältig | Pilzwald | 13 % | 3,2 | 13 % | 23 (+2) | 3 (0) | 94 (+11) | 2 (-1) | -31 | -3 | -16 | 0,2 | 0,4 | 1,0 | 2,2 | 0,0 | 0 % |
| sorgfältig | Meer | 4 % | 3,5 | 14 % | 14 (-2) | 0 (-3) | 109 (+9) | 1 (-1) | 0 | 0 | -9 | 0,1 | 0,1 | 0,8 | 0,1 | 0,0 | 0 % |
| Neuling | Weideland | 14 % | 4,3 | 24 % | 31 (+2) | 1 (-2) | 74 (-2) | 1 (+1) | +6 | -7 | -51 | 1,3 | 0,6 | 1,1 | 9,0 | 0,1 | 6 % |
| Neuling | Felsenhöhen | 15 % | 2,8 | 20 % | 5 (-4) | 6 (+5) | 30 (-17) | 1 (+1) | -10 | -7 | -41 | 0,5 | 0,4 | 0,9 | 9,7 | 0,2 | 1 % |
| Neuling | Ruinen | 17 % | 3,2 | 22 % | 19 (+3) | 6 (+4) | 43 (-1) | 0 (+3) | +17 | -7 | -48 | 1,0 | 0,2 | 1,0 | 8,2 | 0,1 | 5 % |
| Neuling | Wüste | 17 % | 3,4 | 24 % | 4 (-2) | 5 (+5) | 39 (-20) | 1 (+2) | -8 | -8 | -10 | -0,4 | 0,9 | 2,5 | 6,1 | 0,1 | 5 % |
| Neuling | Pilzwald | 17 % | 3,5 | 17 % | 23 (-2) | 2 (-2) | 83 (+5) | 2 (+3) | -19 | -7 | -30 | -2,2 | 2,8 | 0,9 | 7,8 | 0,1 | 3 % |
| Neuling | Meer | 19 % | 3,8 | 15 % | 11 (-3) | 0 (-4) | 72 (-13) | 2 (-4) | -4 | -6 | -22 | -0,0 | 0,2 | 0,7 | 4,8 | 0,1 | 4 % |

Befehle je Minute auf denselben Wegstücken. Schläge sind Stomp, Horn Toss, Roar und Shake them off.

| Spielweise | Landschaft | Rast | Eile | Füttern | Kraulen | Schläge | Festhalten | Marken | Horn | Bauen | Straßenfeuer | Kappen |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 0,77 | 0,04 | 0,84 | 1,98 | 0,69 | 0,23 | 2,10 | 0,05 | 0,34 | 0,04 | 0,00 |
| sorgfältig | Felsenhöhen | 0,49 | 0,02 | 0,66 | 1,94 | 1,05 | 0,17 | 1,19 | 0,17 | 0,15 | 0,00 | 0,00 |
| sorgfältig | Ruinen | 0,71 | 0,00 | 0,54 | 1,66 | 0,27 | 0,31 | 1,26 | 0,00 | 0,22 | 0,01 | 0,00 |
| sorgfältig | Wüste | 1,35 | 0,53 | 1,09 | 2,07 | 1,48 | 0,17 | 1,73 | 0,15 | 0,17 | 0,01 | 0,00 |
| sorgfältig | Pilzwald | 0,67 | 0,00 | 1,42 | 1,97 | 0,96 | 0,99 | 1,59 | 0,04 | 0,23 | 0,03 | 1,22 |
| sorgfältig | Meer | 0,90 | 0,00 | 1,12 | 1,41 | 0,18 | 0,28 | 3,82 | 0,01 | 0,21 | 0,00 | 0,00 |
| Neuling | Weideland | 0,47 | 0,02 | 0,64 | 1,29 | 0,71 | 0,17 | 2,20 | 0,06 | 0,34 | 0,01 | 0,00 |
| Neuling | Felsenhöhen | 0,38 | 0,00 | 0,69 | 1,72 | 0,83 | 0,14 | 2,01 | 0,08 | 0,13 | 0,00 | 0,00 |
| Neuling | Ruinen | 0,49 | 0,01 | 0,54 | 1,50 | 0,27 | 0,17 | 1,70 | 0,15 | 0,28 | 0,02 | 0,00 |
| Neuling | Wüste | 0,60 | 0,06 | 0,86 | 1,63 | 1,13 | 0,15 | 1,76 | 0,14 | 0,09 | 0,02 | 0,00 |
| Neuling | Pilzwald | 0,28 | 0,02 | 1,05 | 1,42 | 0,79 | 0,34 | 1,44 | 0,06 | 0,39 | 0,02 | 0,00 |
| Neuling | Meer | 0,34 | 0,02 | 0,92 | 1,29 | 0,36 | 0,23 | 3,22 | 0,04 | 0,12 | 0,01 | 0,00 |

- **Weideland und Felsenhöhen**: 5 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Schläge, Marken, Horn, Bauen.
- **Weideland und Ruinen**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Schläge, Marken, Bauen.
- **Weideland und Wüste**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Schläge, Bauen.
- **Weideland und Pilzwald**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Festhalten, Kappen.
- **Weideland und Meer**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Marken, Bauen.
- **Felsenhöhen und Ruinen**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Festhalten, Horn.
- **Felsenhöhen und Wüste**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Füttern.
- **Felsenhöhen und Pilzwald**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Festhalten, Horn, Kappen.
- **Felsenhöhen und Meer**: 6 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Füttern, Schläge, Festhalten, Marken, Horn.
- **Ruinen und Wüste**: 6 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Füttern, Schläge, Festhalten, Horn.
- **Ruinen und Pilzwald**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Schläge, Festhalten, Kappen.
- **Ruinen und Meer**: 2 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Marken.
- **Wüste und Pilzwald**: 6 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Schläge, Festhalten, Horn, Kappen.
- **Wüste und Meer**: 6 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Schläge, Festhalten, Marken, Horn.
- **Pilzwald und Meer**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Festhalten, Marken, Kappen.

Der Gabelungsversuch: Der sorgfältige Spieler reist, und an jeder Gabelung wird derselbe Stand mit jedem Weg 4 Mal zu Ende gespielt. »Punkte« und »Ankunft« (von 100) sagen, was der erste Weg im Mittel mehr brachte, »gut gewählt«, wie oft der Spieler den besseren nahm.

| Lage | Gabelungen | besser: die erste | die zweite | Punkte | Ankunft | gut gewählt |
| --- | --- | --- | --- | --- | --- | --- |
| **Weideland oder Felsenhöhen** | 18 | 50 % | 44 % | +70 | +1 | 59 % |
| **Weideland oder Ruinen** | 7 | 57 % | 43 % | +30 | +4 | 29 % |
| **Weideland oder Wüste** | 13 | 54 % | 46 % | +132 | +6 | 46 % |
| **Weideland oder Pilzwald** | 20 | 55 % | 45 % | +8 | -2 | 55 % |
| **Weideland oder Meer** | 23 | 70 % | 30 % | -2 | -4 | 70 % |
| **Felsenhöhen oder Ruinen** | 34 | 50 % | 47 % | +16 | +4 | 61 % |
| **Felsenhöhen oder Wüste** | 18 | 22 % | 78 % | -97 | -10 | 89 % |
| **Felsenhöhen oder Pilzwald** | 23 | 30 % | 70 % | -38 | -2 | 43 % |
| **Felsenhöhen oder Meer** | 34 | 35 % | 65 % | -99 | -12 | 35 % |
| **Ruinen oder Wüste** | 9 | 89 % | 11 % | +39 | -3 | 33 % |
| **Ruinen oder Pilzwald** | 41 | 49 % | 51 % | -44 | -4 | 44 % |
| **Ruinen oder Meer** | 22 | 41 % | 59 % | -94 | -12 | 50 % |
| **Wüste oder Pilzwald** | 18 | 44 % | 56 % | +6 | +1 | 44 % |
| **Wüste oder Meer** | 29 | 76 % | 24 % | +52 | +5 | 76 % |
| **Pilzwald oder Meer** | 38 | 50 % | 50 % | -32 | -7 | 42 % |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 1,2 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 61 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 6,7 je Partie (79 % treffen), Horn Toss 4,2 je Partie (91 % treffen), Roar 1,8 je Partie (73 % treffen), Shake them off 1,1 je Partie (74 % treffen).
- **Der Pechkessel:** In 227 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 68 % davon wird gegossen und trifft im Mittel 2,3 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 0,7, Neuling 0,7, gierig 3,0, Raser 1,5, Baumeister 1,6, kriegerisch 0,7, roter Weg 1,0, Blutrausch 0,4, planlos 0,7.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (90 von 91), Crimson auf Wegstück 5 (85 von 91), zum Red Colossus auf Wegstück 7 (59 von 91).
- **Der Wurm** kommt in 586 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 29 von 83, Neuling 9 von 58, gierig 0 von 25, Raser 1 von 32, nur die Stadt 2 von 13, Baumeister 4 von 45, kriegerisch 6 von 67, roter Weg 13 von 72.

## Was vorgekommen ist

28 von 29 Befehle (nie: LetGrow), alle 15 Gebäude, 6 von 7 Ausbaustufen (nie: Lodge), alle 14 Angreifer, 22 von 23 Todesarten (nie: LeftBehind), alle 34 Begegnungen, 100 von 102 Antworten (nie: (WeighingHouse, 1), (KeepsTheLight, 0)), 113 von 115 Ausgänge (nie: ScalesHerbs, LightFed).
