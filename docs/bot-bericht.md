# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: roter Weg 93, sorgfältig 89, kriegerisch 68, Raser 58, Neuling 42, gierig 29, nur die Stadt 26, Baumeister 9, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 90 auf bis zu 2 (»füttert nie«). Am ehesten verzeiht das Spiel »geht durch jede Nacht«: 94 kommen an, mit 2,7 statt 3,2 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 98 % nach Minute 12 und nach im Mittel 17 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Ausbau | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 89 | 0 | 4 | 7 | 24,9 | 12 (12) | 2 (2) | 96 % | 17 | 1,1 | 8 | 0,2 + 0,7 |
| Neuling | 91 | 42 | 0 | 37 | 21 | 25,2 | 10 (8) | 5 (6) | 85 % | 13 | 0,7 | 7 | 1,2 + 1,4 |
| gierig | 91 | 29 | 0 | 66 | 5 | 25,1 | 13 (13) | 4 (5) | 86 % | 16 | 1,2 | 7 | 1,3 + 1,2 |
| Raser | 91 | 58 | 0 | 11 | 31 | 24,8 | 9 (6) | 3 (6) | 87 % | 15 | 0,2 | 7 | 0,4 + 0,7 |
| nur die Stadt | 91 | 26 | 0 | 46 | 27 | 24,4 | 10 (5) | 3 (8) | 82 % | 3 | 0,9 | 7 | 3,5 + 2,6 |
| Baumeister | 91 | 9 | 0 | 76 | 15 | 24,6 | 12 (12) | 5 (5) | 90 % | 18 | 3,2 | 6 | 0,9 + 0,9 |
| kriegerisch | 91 | 68 | 0 | 16 | 15 | 23,9 | 11 (10) | 2 (3) | 86 % | 15 | 0,7 | 9 | 0,4 + 0,5 |
| roter Weg | 91 | 93 | 68 | 2 | 4 | 24,8 | 9 (8) | 6 (7) | 47 % | 14 | 1,5 | 9 | 0,8 + 1,6 |
| Blutrausch | 91 | 0 | 0 | 87 | 13 | 10,9 | – (7) | – (5) | – | 10 | 0,0 | 2 | 5,1 + 3,9 |
| planlos | 91 | 0 | 0 | 4 | 96 | 10,3 | – (0) | – (6) | – | 1 | 0,5 | 1 | 0,8 + 0,6 |
| tut nichts | 91 | 0 | 0 | 73 | 27 | 10,4 | – (3) | – (3) | – | 3 | 0,0 | 2 | 5,1 + 3,5 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ·  ▄  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▆  ▆  █  ▃  ▆  ·  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ·  ▂  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ▁  ·  ▁  ▁  ▃  ▄  █  ▄  ▁  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ▂  █  █  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▃  ▇  █  █  ▆  ·  ·  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ▃  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ▂  ▄  ▅  █  █  ▅  ▄  ▁  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ▃  █  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ▁  ▂  ▅  ▅  █  ▂  ·  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  █  ▅  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ·  ▂  ▂  ▇  █  ▄  ·  ·  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ·  ▇  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▂  ▄  ▃  █  ▅  ▁  ·  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ·  ▄  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▃  █  ▃  ▃  ·  ·  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  ▇  █  ▆  ▄  ▁  ▁  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ▆  █  ▄  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ▁  █  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 3,3 | erschlagen 31 %, verhungert 31 %, fortgegangen 7 %, Verrat 7 %, Wurm 6 % |
| Neuling | 7,7 | geblieben 50 %, erschlagen 25 %, Fieber 5 %, verhungert 5 %, Wurm 5 % |
| gierig | 6,1 | verhungert 35 %, erschlagen 28 %, erfroren 10 %, Fieber 6 %, fortgegangen 6 % |
| Raser | 6,1 | erschlagen 57 %, verhungert 16 %, Fieber 5 %, Wurm 4 %, geblieben 4 % |
| nur die Stadt | 7,7 | erschlagen 42 %, geblieben 20 %, erfroren 19 %, erschossen 6 %, fortgegangen 5 % |
| Baumeister | 7,0 | erschlagen 46 %, geblieben 23 %, erfroren 18 %, Wurm 5 %, verhungert 2 % |
| kriegerisch | 4,3 | verhungert 45 %, erschlagen 34 %, fortgegangen 4 %, Wurm 3 %, Verrat 3 % |
| roter Weg | 6,3 | geopfert 61 %, erschlagen 18 %, verschlungen 5 %, Wurm 4 %, fortgegangen 2 % |
| Blutrausch | 5,6 | geopfert 76 %, erschlagen 18 %, verschlungen 1 %, verhungert 1 %, fortgegangen 1 % |
| planlos | 6,1 | verhungert 70 %, erschlagen 10 %, geblieben 6 %, erfroren 5 %, fortgegangen 4 % |
| tut nichts | 3,1 | geblieben 50 %, erschlagen 19 %, gestürzt 15 %, verhungert 12 %, fortgegangen 4 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 90 % | 24,9 | 11,1 | 3,2 | 86 % | 0,2 |
| rastet nie | 77 % | 24,4 | 11,0 | 2,7 | 64 % | 0,5 |
| füttert nie | 2 % | 15,0 | 12,2 | 0,8 | 1 % | 0,5 |
| eilt immer | 68 % | 25,8 | 7,9 | 3,7 | 62 % | 0,3 |
| achtet nicht auf die Balance | 49 % | 25,7 | 9,6 | 3,8 | 49 % | 0,7 |
| baut keine Verteidigung | 67 % | 24,7 | 7,9 | 7,2 | 84 % | 0,1 |
| verzichtet auf den Pechkessel | 90 % | 24,9 | 11,3 | 3,0 | 86 % | 0,2 |
| ruft nie jemanden zurück | 94 % | 25,0 | 11,6 | 2,7 | 87 % | 0,1 |
| geht durch jede Nacht | 94 % | 24,9 | 11,3 | 2,7 | 89 % | 0,1 |
| achtet nicht aufs Wetter | 91 % | 25,1 | 11,0 | 3,2 | 87 % | 0,1 |
| achtet nicht auf die Hitze | 87 % | 25,5 | 10,9 | 2,9 | 82 % | 0,2 |
| hält am Waldrand niemanden fest | 91 % | 24,7 | 10,7 | 4,3 | 88 % | 0,1 |
| nimmt immer den kurzen Weg | 88 % | 23,4 | 10,6 | 2,8 | 78 % | 0,2 |
| tut nichts gegen das Fieber | 91 % | 24,9 | 10,6 | 4,0 | 87 % | 0,1 |
| opfert ein Mal am Blutaltar | 86 % | 24,4 | 8,9 | 4,4 | 85 % | 0,1 |

## Landschaften

Der sorgfältige Spieler mit einer festen Regel für jede Gabelung, in denselben Welten.

| Er wählt den Weg … | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nach Lage | 100 | 90 % | 24,9 | 11,1 | 3,2 | 86 % | 1481 |
| immer Weideland | 100 | 87 % | 25,0 | 11,1 | 3,3 | 85 % | 1452 |
| immer Felsenhöhen | 100 | 86 % | 24,5 | 10,4 | 3,4 | 79 % | 1386 |
| immer Ruinen | 100 | 91 % | 25,0 | 11,5 | 2,8 | 83 % | 1496 |
| immer Wüste | 100 | 85 % | 25,0 | 11,1 | 3,2 | 83 % | 1456 |
| immer Pilzwald | 100 | 95 % | 25,6 | 12,0 | 2,6 | 90 % | 1587 |
| nie Weideland | 100 | 90 % | 23,2 | 10,9 | 2,3 | 80 % | 1477 |
| nie Felsenhöhen | 100 | 93 % | 26,0 | 12,3 | 2,7 | 90 % | 1600 |
| nie Ruinen | 100 | 86 % | 26,1 | 10,7 | 3,4 | 82 % | 1447 |
| nie Wüste | 100 | 87 % | 25,0 | 12,7 | 1,9 | 81 % | 1492 |
| nie Pilzwald | 100 | 89 % | 24,8 | 10,6 | 3,1 | 82 % | 1425 |
| viele Landschaften | 100 | 91 % | 24,4 | 11,3 | 2,9 | 90 % | 1512 |

Immer durch die Ruinen, sooft es geht: Leise heißt gehen, stehen und lauschen, spät erst dann stillstehen, wenn sie zwischen uns sind, laut heißt weitergehen und kämpfen, bis niemand mehr zu wecken ist.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 100 | 91 % | 25,0 | 11,5 | 2,8 | 83 % | 1496 |
| sorgfältig, spät | 100 | 86 % | 24,6 | 10,9 | 3,2 | 81 % | 1460 |
| sorgfältig, laut | 100 | 79 % | 24,0 | 8,4 | 5,5 | 86 % | 1304 |
| kriegerisch, leise | 100 | 75 % | 24,4 | 9,9 | 3,2 | 62 % | 1258 |
| kriegerisch, spät | 100 | 67 % | 23,8 | 8,8 | 4,0 | 57 % | 1157 |
| kriegerisch, laut | 100 | 68 % | 23,4 | 8,8 | 4,0 | 63 % | 1179 |
| wehrlos, leise | 100 | 79 % | 24,4 | 8,7 | 6,6 | 85 % | 1294 |
| wehrlos, spät | 100 | 81 % | 24,7 | 8,9 | 6,3 | 78 % | 1343 |
| wehrlos, laut | 100 | 31 % | 20,0 | 2,2 | 11,7 | 90 % | 639 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, Tote, wie oft jemand schwer verwundet zusammenbrach, der Mut im Mittel, dazu wie viele Schlafwandler kamen und wie viele davon geweckt wurden, wie oft eine Gruppe aufstand, wie viele Gruppen dann im Mittel kamen und wie oft die Stadt am Ende leer war.

| Spielweise | Minuten | steht | Vorsprung | Tote | schwer verwundet | Mut | Schlafwandler | geweckt | aufgewacht | Gruppen | leer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 3,1 | 18 % | -33 | 0,2 | 0,1 | 77 % | 0,8 | 7 % | 1 % | 2,0 | 0 % |
| sorgfältig, spät | 3,0 | 25 % | -39 | 0,3 | 0,1 | 75 % | 2,0 | 84 % | 57 % | 1,2 | 0 % |
| sorgfältig, laut | 2,6 | 17 % | -13 | 0,8 | 2,5 | 73 % | 0,5 | 95 % | 98 % | 2,3 | 87 % |
| kriegerisch, leise | 3,2 | 20 % | -42 | 0,6 | 0,1 | 73 % | 0,8 | 11 % | 2 % | 1,0 | 0 % |
| kriegerisch, spät | 3,1 | 27 % | -46 | 0,7 | 0,0 | 72 % | 2,0 | 80 % | 42 % | 1,2 | 0 % |
| kriegerisch, laut | 2,7 | 19 % | -20 | 0,8 | 1,1 | 70 % | 0,6 | 87 % | 97 % | 2,3 | 89 % |
| wehrlos, leise | 3,1 | 19 % | -38 | 0,4 | 0,1 | 75 % | 0,9 | 11 % | 1 % | 2,0 | 0 % |
| wehrlos, spät | 3,1 | 29 % | -47 | 0,3 | 0,1 | 75 % | 2,4 | 86 % | 64 % | 1,4 | 0 % |
| wehrlos, laut | 2,3 | 15 % | -6 | 3,6 | 7,6 | 66 % | 0,6 | 93 % | 99 % | 2,2 | 46 % |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,1) | 0,1 (0,1) | 0,1 (0,2) | 0,2 (0,1) |
| sorgfältig, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,4 (0,1) | 0,4 (0,2) | 0,1 (0,1) | 0,1 (0,0) |
| sorgfältig, laut | 0,0 (2,5) | 0,0 (1,7) | 0,0 (1,0) | 0,5 (1,6) | 0,9 (2,9) | 4,1 (7,9) | 4,0 (8,4) |
| kriegerisch, leise | 0,0 (0,0) | 0,0 (0,0) | 1,0 (0,0) | 0,8 (0,1) | 0,8 (0,1) | 0,7 (0,1) | 0,3 (0,0) |
| kriegerisch, spät | 0,0 (0,0) | 0,0 (0,0) | 1,0 (0,0) | 1,0 (0,0) | 0,8 (0,0) | 0,9 (0,4) | 0,0 (0,0) |
| kriegerisch, laut | 0,0 (0,6) | 0,0 (0,7) | 0,8 (0,4) | 0,8 (0,9) | 1,1 (1,6) | 2,2 (2,8) | 1,9 (5,4) |
| wehrlos, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,6 (0,2) | 0,6 (0,2) | 0,3 (0,1) | 0,3 (0,3) |
| wehrlos, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,5 (0,0) | 0,1 (0,3) | 0,5 (0,2) | 0,1 (0,1) |
| wehrlos, laut | 0,0 (5,1) | 0,0 (8,0) | 3,8 (7,6) | 3,7 (7,3) | 5,9 (8,3) | 3,7 (4,7) | 5,4 (7,1) |

Immer durch die Wüste, sooft es geht: Eilig heißt nie halten und von Schatten zu Schatten laufen, ruhig in jedem Schatten rasten, auch neben den Hügeln, nachts im freien Schatten auf den Abend warten und durchgehen.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 100 | 84 % | 24,2 | 11,1 | 3,0 | 79 % | 1427 |
| sorgfältig, ruhig | 100 | 88 % | 25,2 | 11,4 | 2,9 | 86 % | 1500 |
| sorgfältig, nachts | 100 | 83 % | 24,9 | 10,8 | 3,1 | 83 % | 1430 |
| kriegerisch, eilig | 100 | 63 % | 23,2 | 7,7 | 4,5 | 60 % | 1103 |
| kriegerisch, ruhig | 100 | 71 % | 23,9 | 9,3 | 3,4 | 65 % | 1226 |
| kriegerisch, nachts | 100 | 70 % | 24,0 | 8,8 | 3,9 | 61 % | 1198 |
| wehrlos, eilig | 100 | 68 % | 23,8 | 8,3 | 6,5 | 80 % | 1189 |
| wehrlos, ruhig | 100 | 73 % | 24,8 | 8,3 | 7,4 | 83 % | 1236 |
| wehrlos, nachts | 100 | 75 % | 24,5 | 9,0 | 6,6 | 80 % | 1280 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, wie sich Nahrung und Kraft verändert haben, die größte Hitze, wie viele umfielen, wie oft sich das Tier hinlegte, wie viele Dry aufstanden, was sie tranken, Tote und wie oft jemand schwer verwundet zusammenbrach.

| Spielweise | Minuten | steht | Vorsprung | Nahrung | Kraft | Hitze | umgefallen | hingelegt | aufgestanden | getrunken | Tote | schwer verwundet |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 2,7 | 21 % | +38 | -14 | -28 | 57 % | 0,2 | 0,1 | 11,8 | 0,2 | 0,6 | 0,5 |
| sorgfältig, ruhig | 3,6 | 26 % | -15 | -7 | +0 | 41 % | 0,0 | 0,0 | 12,9 | 0,4 | 0,5 | 0,7 |
| sorgfältig, nachts | 3,3 | 25 % | +4 | -11 | -4 | 42 % | 0,0 | 0,0 | 14,3 | 0,5 | 0,7 | 0,8 |
| kriegerisch, eilig | 2,7 | 21 % | +36 | -12 | -27 | 59 % | 0,4 | 0,2 | 11,1 | 0,1 | 0,7 | 0,5 |
| kriegerisch, ruhig | 3,6 | 26 % | -15 | -5 | +4 | 42 % | 0,0 | 0,0 | 11,9 | 0,0 | 0,7 | 0,6 |
| kriegerisch, nachts | 3,2 | 25 % | +5 | -10 | +1 | 43 % | 0,0 | 0,0 | 13,0 | 0,3 | 0,6 | 0,6 |
| wehrlos, eilig | 2,7 | 22 % | +33 | -19 | -32 | 59 % | 0,4 | 0,2 | 12,4 | 1,3 | 1,4 | 1,4 |
| wehrlos, ruhig | 3,5 | 26 % | -13 | -11 | -4 | 42 % | 0,0 | 0,0 | 11,5 | 3,2 | 1,4 | 2,0 |
| wehrlos, nachts | 3,3 | 25 % | -1 | -13 | -6 | 46 % | 0,1 | 0,0 | 14,1 | 0,7 | 1,2 | 1,4 |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 0,0 (0,0) | 0,0 (0,2) | 0,2 (0,0) | 0,9 (0,2) | 0,5 (0,1) | 2,0 (1,8) | 0,5 (0,5) |
| sorgfältig, ruhig | 0,0 (0,0) | 0,0 (0,7) | 0,5 (0,2) | 0,4 (0,2) | 0,5 (0,6) | 1,7 (1,2) | 1,0 (1,1) |
| sorgfältig, nachts | 0,0 (0,0) | 0,1 (0,6) | 0,5 (0,2) | 0,6 (0,1) | 1,0 (0,7) | 1,9 (1,7) | 0,8 (0,6) |
| kriegerisch, eilig | 0,0 (0,0) | 0,0 (0,4) | 0,4 (0,1) | 1,0 (0,3) | 1,6 (0,6) | 1,5 (0,7) | 1,8 (1,1) |
| kriegerisch, ruhig | 0,0 (0,0) | 0,0 (0,5) | 0,5 (0,2) | 0,8 (0,5) | 1,0 (0,5) | 1,8 (1,4) | 1,4 (0,8) |
| kriegerisch, nachts | 0,0 (0,0) | 0,0 (0,7) | 0,5 (0,2) | 0,5 (0,3) | 1,0 (0,4) | 1,3 (0,9) | 1,8 (1,4) |
| wehrlos, eilig | 0,0 (0,0) | 0,1 (0,4) | 0,3 (0,4) | 2,3 (2,1) | 2,6 (2,4) | 3,3 (2,9) | 1,9 (2,5) |
| wehrlos, ruhig | 0,0 (0,0) | 0,1 (1,4) | 1,1 (1,0) | 1,7 (1,1) | 2,0 (2,4) | 3,3 (3,4) | 3,0 (3,1) |
| wehrlos, nachts | 0,0 (0,0) | 0,1 (0,9) | 0,7 (0,4) | 1,6 (1,7) | 2,0 (2,2) | 2,6 (1,9) | 2,1 (2,6) |

Mittel je Wegstück, nur die Wegstücke 3 bis 7. »Steht« ist der Anteil der Zeit, in der das Tier rastet oder liegt. Bei den Vorräten steht, was gesammelt wurde, und in Klammern, wie sich das Lager verändert hat. Kraft, Gesundheit und Zorn (im Mittel) in Prozentpunkten, Vorsprung in Sekunden.

| Spielweise | Landschaft | Anteil | Minuten | steht | Holz | Stein | Nahrung | Kräuter | Kraft | Gesundheit | Vorsprung | Leute | Tote | Kämpfe | Zorn | Schütteln | endet hier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 27 % | 4,5 | 25 % | 40 (+6) | 1 (-2) | 86 (+7) | 1 (-1) | +4 | -2 | -59 | 0,4 | 0,9 | 1,1 | 4,8 | 0,0 | 3 % |
| sorgfältig | Felsenhöhen | 16 % | 2,5 | 17 % | 7 (-2) | 4 (+3) | 15 (-12) | 1 (-1) | -18 | -4 | -23 | 0,5 | 0,2 | 1,0 | 4,2 | 0,0 | 1 % |
| sorgfältig | Ruinen | 20 % | 2,9 | 18 % | 19 (+3) | 4 (+1) | 41 (+8) | 0 (+5) | +11 | -2 | -33 | 0,4 | 0,2 | 0,3 | 3,1 | 0,0 | 1 % |
| sorgfältig | Wüste | 30 % | 3,3 | 25 % | 7 (-3) | 7 (+5) | 50 (-11) | 0 (+0) | -5 | -2 | +4 | -0,4 | 0,6 | 2,4 | 2,5 | 0,0 | 1 % |
| sorgfältig | Pilzwald | 7 % | 3,3 | 14 % | 21 (+3) | 2 (0) | 90 (+11) | 1 (-3) | -28 | -6 | -21 | 0,7 | 0,2 | 1,0 | 3,2 | 0,1 | 3 % |
| Neuling | Weideland | 20 % | 4,1 | 23 % | 30 (+1) | 1 (-3) | 74 (-5) | 1 (0) | -6 | -6 | -42 | 1,1 | 0,8 | 1,2 | 8,9 | 0,1 | 8 % |
| Neuling | Felsenhöhen | 20 % | 2,8 | 20 % | 7 (-3) | 5 (+5) | 32 (-16) | 1 (+0) | -11 | -10 | -39 | 0,5 | 0,6 | 0,8 | 10,8 | 0,2 | 3 % |
| Neuling | Ruinen | 19 % | 3,1 | 22 % | 17 (+3) | 5 (+2) | 42 (-4) | 0 (+4) | +15 | -5 | -46 | 0,6 | 0,5 | 0,7 | 8,2 | 0,1 | 3 % |
| Neuling | Wüste | 22 % | 3,4 | 25 % | 3 (-2) | 6 (+5) | 38 (-22) | 0 (+0) | -11 | -6 | -7 | -0,3 | 0,9 | 2,5 | 7,2 | 0,2 | 6 % |
| Neuling | Pilzwald | 18 % | 3,6 | 21 % | 22 (+1) | 2 (-1) | 87 (+6) | 3 (+4) | -7 | -6 | -39 | -2,3 | 3,0 | 0,9 | 7,1 | 0,1 | 5 % |

Befehle je Minute auf denselben Wegstücken. Schläge sind Stomp, Horn Toss, Roar und Shake them off.

| Spielweise | Landschaft | Rast | Eile | Füttern | Kraulen | Schläge | Festhalten | Marken | Horn | Bauen | Straßenfeuer | Kappen |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 1,17 | 0,04 | 0,72 | 1,97 | 0,54 | 0,23 | 1,90 | 0,06 | 0,35 | 0,04 | 0,00 |
| sorgfältig | Felsenhöhen | 0,50 | 0,02 | 0,54 | 2,26 | 0,99 | 0,18 | 1,28 | 0,11 | 0,16 | 0,02 | 0,00 |
| sorgfältig | Ruinen | 0,71 | 0,02 | 0,53 | 1,79 | 0,24 | 0,39 | 1,22 | 0,01 | 0,27 | 0,02 | 0,00 |
| sorgfältig | Wüste | 1,38 | 0,54 | 1,02 | 1,98 | 1,35 | 0,13 | 1,69 | 0,13 | 0,20 | 0,02 | 0,00 |
| sorgfältig | Pilzwald | 0,81 | 0,03 | 1,21 | 2,17 | 1,12 | 1,06 | 1,57 | 0,02 | 0,26 | 0,03 | 1,10 |
| Neuling | Weideland | 0,47 | 0,02 | 0,64 | 1,27 | 0,66 | 0,18 | 2,29 | 0,06 | 0,33 | 0,04 | 0,00 |
| Neuling | Felsenhöhen | 0,35 | 0,02 | 0,70 | 1,63 | 0,74 | 0,16 | 1,69 | 0,10 | 0,16 | 0,02 | 0,00 |
| Neuling | Ruinen | 0,48 | 0,01 | 0,65 | 1,34 | 0,28 | 0,11 | 1,68 | 0,11 | 0,26 | 0,01 | 0,00 |
| Neuling | Wüste | 0,60 | 0,05 | 0,90 | 1,48 | 1,04 | 0,14 | 1,73 | 0,14 | 0,11 | 0,02 | 0,00 |
| Neuling | Pilzwald | 0,39 | 0,02 | 1,10 | 1,31 | 0,79 | 0,27 | 1,31 | 0,07 | 0,31 | 0,03 | 0,00 |

- **Weideland und Felsenhöhen**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Schläge, Bauen.
- **Weideland und Ruinen**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Schläge, Festhalten, Marken.
- **Weideland und Wüste**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Eile, Schläge, Bauen.
- **Weideland und Pilzwald**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Schläge, Festhalten, Kappen.
- **Felsenhöhen und Ruinen**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Festhalten, Horn, Bauen.
- **Felsenhöhen und Wüste**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Füttern.
- **Felsenhöhen und Pilzwald**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Füttern, Festhalten, Kappen.
- **Ruinen und Wüste**: 6 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Füttern, Schläge, Festhalten, Horn.
- **Ruinen und Pilzwald**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Schläge, Festhalten, Kappen.
- **Wüste und Pilzwald**: 5 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Festhalten, Horn, Kappen.

Der Gabelungsversuch: Der sorgfältige Spieler reist, und an jeder Gabelung wird derselbe Stand mit jedem Weg 4 Mal zu Ende gespielt. »Punkte« und »Ankunft« (von 100) sagen, was der erste Weg im Mittel mehr brachte, »gut gewählt«, wie oft der Spieler den besseren nahm.

| Lage | Gabelungen | besser: die erste | die zweite | Punkte | Ankunft | gut gewählt |
| --- | --- | --- | --- | --- | --- | --- |
| **Weideland oder Felsenhöhen** | 17 | 76 % | 24 % | +104 | +1 | 76 % |
| **Weideland oder Ruinen** | 14 | 43 % | 57 % | -56 | -4 | 50 % |
| **Weideland oder Wüste** | 10 | 40 % | 60 % | +53 | +2 | 50 % |
| **Weideland oder Pilzwald** | 43 | 33 % | 67 % | -81 | -3 | 35 % |
| **Felsenhöhen oder Ruinen** | 44 | 36 % | 61 % | -99 | -2 | 51 % |
| **Felsenhöhen oder Wüste** | 30 | 40 % | 60 % | +31 | +4 | 67 % |
| **Felsenhöhen oder Pilzwald** | 63 | 32 % | 68 % | -122 | -4 | 37 % |
| **Ruinen oder Wüste** | 26 | 31 % | 65 % | -143 | -7 | 52 % |
| **Ruinen oder Pilzwald** | 60 | 38 % | 60 % | -78 | -5 | 37 % |
| **Wüste oder Pilzwald** | 38 | 26 % | 74 % | -153 | -7 | 29 % |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 1,3 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 62 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 6,5 je Partie (79 % treffen), Horn Toss 4,1 je Partie (90 % treffen), Roar 1,8 je Partie (74 % treffen), Shake them off 1,1 je Partie (75 % treffen).
- **Der Pechkessel:** In 197 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 69 % davon wird gegossen und trifft im Mittel 2,1 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 0,8, Neuling 1,0, gierig 2,8, Raser 0,5, Baumeister 1,9, kriegerisch 0,5, roter Weg 0,6, Blutrausch 0,5, planlos 0,5.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (89 von 91), Crimson auf Wegstück 5 (84 von 91), zum Red Colossus auf Wegstück 7 (64 von 91).
- **Der Wurm** kommt in 569 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 14 von 81, Neuling 1 von 38, gierig 0 von 26, Raser 11 von 53, nur die Stadt 1 von 24, Baumeister 0 von 8, kriegerisch 1 von 62, roter Weg 4 von 85.

## Was vorgekommen ist

28 von 29 Befehle (nie: LetGrow), alle 15 Gebäude, 5 von 6 Ausbaustufen (nie: Lodge), alle 12 Angreifer, 20 von 21 Todesarten (nie: Shaken), alle 30 Begegnungen, alle 90 Antworten, 100 von 101 Ausgänge (nie: ChoirThawed).
