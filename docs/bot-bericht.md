# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: roter Weg 89, sorgfältig 88, kriegerisch 75, Raser 67, Neuling 42, gierig 35, nur die Stadt 21, Baumeister 2, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 87 auf bis zu 1 (»füttert nie«). Am ehesten verzeiht das Spiel »opfert ein Mal am Blutaltar«: 95 kommen an, mit 3,6 statt 2,7 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 98 % nach Minute 12 und nach im Mittel 14 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 88 | 0 | 9 | 3 | 25,0 | 12 (12) | 1 (2) | 99 % | 17 | 7 | 0,2 + 0,6 |
| Neuling | 91 | 42 | 0 | 51 | 8 | 24,4 | 11 (10) | 2 (3) | 73 % | 12 | 7 | 1,8 + 1,7 |
| gierig | 91 | 35 | 0 | 65 | 0 | 25,4 | 15 (15) | 3 (3) | 82 % | 16 | 8 | 1,2 + 1,3 |
| Raser | 91 | 67 | 0 | 10 | 23 | 24,6 | 8 (6) | 4 (5) | 91 % | 16 | 8 | 0,5 + 0,8 |
| nur die Stadt | 91 | 21 | 0 | 55 | 24 | 24,5 | 10 (6) | 2 (6) | 93 % | 3 | 7 | 3,9 + 2,7 |
| Baumeister | 91 | 2 | 0 | 75 | 23 | 22,5 | 10 (10) | 4 (6) | 74 % | 18 | 6 | 1,6 + 1,4 |
| kriegerisch | 91 | 75 | 0 | 12 | 13 | 24,6 | 10 (9) | 2 (3) | 93 % | 16 | 9 | 0,4 + 0,6 |
| roter Weg | 91 | 89 | 62 | 3 | 8 | 24,7 | 8 (8) | 5 (6) | 49 % | 14 | 9 | 0,9 + 1,6 |
| Blutrausch | 91 | 0 | 0 | 84 | 16 | 10,2 | – (7) | – (5) | – | 10 | 2 | 4,8 + 3,9 |
| planlos | 91 | 0 | 0 | 2 | 98 | 9,2 | – (0) | – (6) | – | 2 | 1 | 0,6 + 0,5 |
| tut nichts | 91 | 0 | 0 | 84 | 16 | 10,9 | – (4) | – (2) | – | 2 | 2 | 5,8 + 3,9 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ·  ▄  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▄  ▂  ▂  █  ▄  ·  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ·  ▃  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ▁  ·  ·  ·  ▃  ▇  █  ▁  ·  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ·  █  ▆  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▅  █  ▄  ▄  ▁  ·  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ▄  █  ▃  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ▃  ▂  ▃  █  ▆  ▃  ·  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ▁  █  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ·  ▃  ▇  █  ▂  ·  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  █  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ·  ▁  ▅  █  ▅  ▂  ·  ·  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ·  ▅  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▂  ▃  ▄  █  ▄  █  ·  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ▁  ▄  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▃  ▆  █  █  ▃  ·  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  █  █  ▅  ▄  ▁  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  █  █  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ·  █  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 2,5 | erschlagen 36 %, verhungert 23 %, fortgegangen 16 %, Verrat 10 %, Wurm 7 % |
| Neuling | 3,9 | erschlagen 60 %, Wurm 12 %, verhungert 9 %, erfroren 6 %, erschossen 5 % |
| gierig | 4,7 | verhungert 41 %, erschlagen 32 %, erfroren 13 %, fortgegangen 7 %, Wurm 3 % |
| Raser | 5,5 | erschlagen 61 %, verhungert 23 %, Wurm 6 %, fortgegangen 3 %, erschossen 2 % |
| nur die Stadt | 6,8 | erschlagen 50 %, erfroren 22 %, fortgegangen 9 %, erschossen 7 %, verhungert 4 % |
| Baumeister | 7,6 | erschlagen 74 %, erfroren 12 %, erschossen 5 %, Wurm 3 %, fortgegangen 3 % |
| kriegerisch | 4,3 | verhungert 49 %, erschlagen 34 %, fortgegangen 7 %, Wurm 3 %, gestürzt 2 % |
| roter Weg | 6,3 | geopfert 63 %, erschlagen 17 %, verschlungen 5 %, Verrat 4 %, Wurm 4 % |
| Blutrausch | 6,0 | geopfert 71 %, erschlagen 26 %, fortgegangen 1 %, verhungert 1 %, erfroren 1 % |
| planlos | 6,0 | verhungert 85 %, erschlagen 6 %, erfroren 3 %, geopfert 2 %, gestürzt 1 % |
| tut nichts | 2,4 | verhungert 61 %, erschlagen 17 %, gestürzt 14 %, fortgegangen 6 %, erschossen 1 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 87 % | 25,1 | 11,5 | 2,7 | 84 % | 0,2 |
| rastet nie | 81 % | 24,7 | 10,9 | 2,7 | 65 % | 0,4 |
| füttert nie | 1 % | 16,0 | 13,1 | 0,3 | 1 % | 0,5 |
| eilt immer | 76 % | 26,6 | 10,0 | 3,1 | 71 % | 0,3 |
| achtet nicht auf die Balance | 65 % | 26,5 | 10,3 | 3,6 | 54 % | 0,7 |
| baut keine Verteidigung | 79 % | 25,1 | 8,8 | 7,1 | 89 % | 0,2 |
| verzichtet auf den Pechkessel | 88 % | 25,1 | 11,6 | 2,7 | 84 % | 0,2 |
| ruft nie jemanden zurück | 93 % | 25,3 | 12,1 | 2,6 | 87 % | 0,2 |
| geht durch jede Nacht | 89 % | 25,2 | 11,6 | 2,5 | 84 % | 0,2 |
| achtet nicht aufs Wetter | 86 % | 24,9 | 11,5 | 2,8 | 86 % | 0,2 |
| achtet nicht auf die Hitze | 82 % | 25,6 | 10,2 | 3,8 | 83 % | 0,2 |
| nimmt immer den kurzen Weg | 80 % | 22,6 | 9,4 | 3,1 | 66 % | 0,4 |
| opfert ein Mal am Blutaltar | 95 % | 24,3 | 10,1 | 3,6 | 92 % | 0,1 |

## Landschaften

Der sorgfältige Spieler mit einer festen Regel für jede Gabelung, in denselben Welten.

| Er wählt den Weg … | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nach Lage | 100 | 87 % | 24,9 | 11,5 | 2,7 | 84 % | 1487 |
| immer Weideland | 100 | 88 % | 25,0 | 11,6 | 2,6 | 86 % | 1492 |
| immer Felsenhöhen | 100 | 88 % | 24,5 | 11,5 | 2,3 | 82 % | 1458 |
| immer Ruinen | 100 | 89 % | 25,4 | 11,4 | 3,0 | 89 % | 1484 |
| immer Wüste | 100 | 88 % | 25,0 | 11,9 | 2,3 | 86 % | 1517 |
| nie Weideland | 100 | 73 % | 21,9 | 9,1 | 3,2 | 62 % | 1234 |
| nie Felsenhöhen | 100 | 91 % | 26,0 | 11,6 | 2,8 | 91 % | 1524 |
| nie Ruinen | 100 | 81 % | 25,3 | 11,1 | 2,7 | 77 % | 1401 |
| nie Wüste | 100 | 81 % | 24,4 | 12,2 | 2,1 | 75 % | 1404 |
| viele Landschaften | 100 | 79 % | 24,4 | 10,3 | 3,6 | 79 % | 1370 |

Immer durch die Ruinen, sooft es geht: Leise heißt gehen, stehen und lauschen, spät erst dann stillstehen, wenn sie zwischen uns sind, laut heißt weitergehen und kämpfen, bis niemand mehr zu wecken ist.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 100 | 89 % | 25,4 | 11,4 | 3,0 | 89 % | 1484 |
| sorgfältig, spät | 100 | 88 % | 25,5 | 11,3 | 3,0 | 88 % | 1500 |
| sorgfältig, laut | 100 | 85 % | 24,8 | 9,2 | 5,0 | 91 % | 1416 |
| kriegerisch, leise | 100 | 66 % | 25,3 | 10,5 | 2,7 | 60 % | 1244 |
| kriegerisch, spät | 100 | 63 % | 24,5 | 8,9 | 3,9 | 62 % | 1162 |
| kriegerisch, laut | 100 | 74 % | 24,7 | 7,9 | 5,0 | 71 % | 1203 |
| wehrlos, leise | 100 | 81 % | 24,8 | 9,9 | 5,9 | 92 % | 1375 |
| wehrlos, spät | 100 | 81 % | 25,1 | 9,7 | 6,0 | 88 % | 1393 |
| wehrlos, laut | 100 | 36 % | 21,4 | 2,4 | 13,1 | 92 % | 699 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, Tote, wie oft jemand schwer verwundet zusammenbrach, der Mut im Mittel, dazu wie viele Schlafwandler kamen und wie viele davon geweckt wurden, wie oft eine Gruppe aufstand, wie viele Gruppen dann im Mittel kamen und wie oft die Stadt am Ende leer war.

| Spielweise | Minuten | steht | Vorsprung | Tote | schwer verwundet | Mut | Schlafwandler | geweckt | aufgewacht | Gruppen | leer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 3,2 | 20 % | -38 | 0,2 | 0,1 | 76 % | 0,8 | 11 % | 0 % | 0,0 | 0 % |
| sorgfältig, spät | 3,0 | 26 % | -44 | 0,2 | 0,0 | 76 % | 2,0 | 82 % | 58 % | 1,2 | 0 % |
| sorgfältig, laut | 2,5 | 17 % | -16 | 0,2 | 1,4 | 74 % | 0,5 | 85 % | 97 % | 2,2 | 96 % |
| kriegerisch, leise | 3,2 | 20 % | -44 | 0,3 | 0,1 | 74 % | 0,7 | 7 % | 2 % | 1,5 | 0 % |
| kriegerisch, spät | 3,0 | 26 % | -44 | 0,6 | 0,1 | 70 % | 1,9 | 81 % | 51 % | 1,1 | 0 % |
| kriegerisch, laut | 2,6 | 19 % | -21 | 0,4 | 0,6 | 70 % | 0,6 | 89 % | 100 % | 2,1 | 95 % |
| wehrlos, leise | 3,2 | 20 % | -44 | 0,4 | 0,3 | 75 % | 0,7 | 9 % | 0 % | 0,0 | 0 % |
| wehrlos, spät | 3,0 | 27 % | -45 | 0,2 | 0,1 | 75 % | 2,1 | 86 % | 68 % | 1,2 | 0 % |
| wehrlos, laut | 2,3 | 16 % | -11 | 4,3 | 8,1 | 65 % | 0,5 | 91 % | 100 % | 2,2 | 48 % |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,1) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,1) |
| sorgfältig, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,1) |
| sorgfältig, laut | 0,0 (3,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (1,4) | 0,0 (0,0) | 0,0 (0,0) | 2,9 (8,6) |
| kriegerisch, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,1) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,1) |
| kriegerisch, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,6 (0,1) | 0,0 (0,0) | 0,0 (0,0) | 0,1 (0,1) |
| kriegerisch, laut | 0,0 (0,6) | 0,0 (0,0) | 0,0 (0,0) | 0,4 (0,6) | 0,0 (0,0) | 0,0 (0,0) | 2,2 (5,7) |
| wehrlos, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,4 (0,3) | 0,0 (0,0) | 0,0 (0,0) | 0,1 (0,1) |
| wehrlos, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,1) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,1) |
| wehrlos, laut | 0,0 (5,5) | 0,0 (0,0) | 0,0 (0,0) | 4,3 (8,1) | 0,0 (0,0) | 0,0 (0,0) | 6,5 (9,3) |

Immer durch die Wüste, sooft es geht: Eilig heißt nie halten und von Schatten zu Schatten laufen, ruhig in jedem Schatten rasten, auch neben den Hügeln, nachts im freien Schatten auf den Abend warten und durchgehen.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 100 | 87 % | 25,0 | 11,4 | 2,5 | 88 % | 1489 |
| sorgfältig, ruhig | 100 | 95 % | 25,9 | 11,9 | 2,5 | 87 % | 1547 |
| sorgfältig, nachts | 100 | 87 % | 25,4 | 11,9 | 2,4 | 85 % | 1502 |
| kriegerisch, eilig | 100 | 78 % | 23,6 | 9,2 | 3,9 | 73 % | 1294 |
| kriegerisch, ruhig | 100 | 70 % | 24,9 | 9,7 | 3,3 | 69 % | 1267 |
| kriegerisch, nachts | 100 | 79 % | 24,5 | 8,9 | 4,3 | 77 % | 1299 |
| wehrlos, eilig | 100 | 73 % | 23,6 | 7,5 | 8,2 | 87 % | 1190 |
| wehrlos, ruhig | 100 | 81 % | 25,2 | 9,4 | 6,7 | 87 % | 1344 |
| wehrlos, nachts | 100 | 86 % | 25,2 | 9,9 | 6,2 | 88 % | 1393 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, wie sich Nahrung und Kraft verändert haben, die größte Hitze, wie viele umfielen, wie oft sich das Tier hinlegte, wie viele Dry aufstanden, was sie tranken, Tote und wie oft jemand schwer verwundet zusammenbrach.

| Spielweise | Minuten | steht | Vorsprung | Nahrung | Kraft | Hitze | umgefallen | hingelegt | aufgestanden | getrunken | Tote | schwer verwundet |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 2,6 | 17 % | +50 | -11 | -38 | 57 % | 0,2 | 0,1 | 11,8 | 0,3 | 0,3 | 0,4 |
| sorgfältig, ruhig | 3,5 | 25 % | -7 | -7 | -9 | 44 % | 0,0 | 0,0 | 12,3 | 0,5 | 0,6 | 0,7 |
| sorgfältig, nachts | 3,2 | 21 % | +12 | -10 | -15 | 44 % | 0,0 | 0,0 | 13,1 | 0,2 | 0,4 | 0,5 |
| kriegerisch, eilig | 2,7 | 18 % | +45 | -10 | -28 | 56 % | 0,3 | 0,1 | 11,4 | 0,4 | 0,5 | 0,5 |
| kriegerisch, ruhig | 3,6 | 23 % | -7 | -4 | -3 | 43 % | 0,0 | 0,0 | 11,6 | 0,2 | 0,5 | 0,5 |
| kriegerisch, nachts | 3,3 | 22 % | +10 | -8 | -4 | 44 % | 0,0 | 0,0 | 13,2 | 0,1 | 0,7 | 0,7 |
| wehrlos, eilig | 2,6 | 18 % | +44 | -15 | -39 | 57 % | 0,4 | 0,2 | 12,6 | 0,9 | 1,3 | 1,4 |
| wehrlos, ruhig | 3,5 | 25 % | -8 | -11 | -12 | 43 % | 0,0 | 0,0 | 12,2 | 2,9 | 1,4 | 2,1 |
| wehrlos, nachts | 3,3 | 22 % | +8 | -12 | -14 | 47 % | 0,1 | 0,0 | 13,7 | 1,6 | 1,1 | 1,5 |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 0,0 (0,0) | 0,0 (0,1) | 0,0 (0,0) | 0,0 (0,0) | 0,7 (0,6) | 0,0 (0,0) | 0,0 (0,0) |
| sorgfältig, ruhig | 0,0 (0,0) | 0,0 (0,6) | 0,0 (0,0) | 0,0 (0,0) | 1,1 (0,8) | 0,0 (0,0) | 0,0 (0,0) |
| sorgfältig, nachts | 0,0 (0,0) | 0,0 (0,5) | 0,0 (0,0) | 0,0 (0,0) | 0,7 (0,6) | 0,0 (0,0) | 0,0 (0,0) |
| kriegerisch, eilig | 0,0 (0,0) | 0,0 (0,3) | 0,0 (0,0) | 0,0 (0,0) | 1,1 (0,7) | 0,0 (0,0) | 0,0 (0,0) |
| kriegerisch, ruhig | 0,0 (0,0) | 0,0 (0,5) | 0,0 (0,0) | 0,0 (0,0) | 1,0 (0,6) | 0,0 (0,0) | 0,0 (0,0) |
| kriegerisch, nachts | 0,0 (0,0) | 0,0 (0,6) | 0,0 (0,0) | 0,0 (0,0) | 1,4 (0,8) | 0,0 (0,0) | 0,0 (0,0) |
| wehrlos, eilig | 0,0 (0,0) | 0,2 (0,6) | 0,0 (0,0) | 0,0 (0,0) | 2,4 (2,3) | 0,0 (0,0) | 0,0 (0,0) |
| wehrlos, ruhig | 0,0 (0,0) | 0,1 (1,3) | 0,0 (0,0) | 0,0 (0,0) | 2,7 (2,9) | 0,0 (0,0) | 0,0 (0,0) |
| wehrlos, nachts | 0,0 (0,0) | 0,2 (1,0) | 0,0 (0,0) | 0,0 (0,0) | 2,0 (2,0) | 0,0 (0,0) | 0,0 (0,0) |

Mittel je Wegstück, nur die Wegstücke 3 bis 7. »Steht« ist der Anteil der Zeit, in der das Tier rastet oder liegt. Bei den Vorräten steht, was gesammelt wurde, und in Klammern, wie sich das Lager verändert hat. Kraft, Gesundheit und Zorn (im Mittel) in Prozentpunkten, Vorsprung in Sekunden.

| Spielweise | Landschaft | Anteil | Minuten | steht | Holz | Stein | Nahrung | Kräuter | Kraft | Gesundheit | Vorsprung | Leute | Tote | Kämpfe | Zorn | Schütteln | endet hier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 36 % | 4,3 | 24 % | 36 (+10) | 1 (-2) | 85 (+8) | 0 (-2) | -2 | -2 | -50 | 0,3 | 0,7 | 1,1 | 4,2 | 0,0 | 4 % |
| sorgfältig | Felsenhöhen | 10 % | 2,5 | 18 % | 7 (+0) | 4 (+2) | 18 (-12) | 0 (-1) | -15 | -8 | -29 | 0,7 | 0,2 | 1,0 | 6,5 | 0,1 | 2 % |
| sorgfältig | Ruinen | 18 % | 3,0 | 18 % | 12 (+0) | 6 (+4) | 35 (+11) | 0 (+5) | +13 | -3 | -30 | 0,5 | 0,1 | 0,3 | 3,4 | 0,0 | 0 % |
| sorgfältig | Wüste | 35 % | 3,2 | 23 % | 7 (-5) | 5 (+3) | 51 (-9) | 0 (-1) | -11 | -2 | +11 | -0,1 | 0,4 | 2,5 | 2,1 | 0,0 | 1 % |
| Neuling | Weideland | 25 % | 4,3 | 29 % | 34 (+6) | 1 (-4) | 85 (+2) | 1 (+1) | +6 | -8 | -57 | 1,2 | 0,5 | 1,0 | 12,0 | 0,3 | 13 % |
| Neuling | Felsenhöhen | 24 % | 2,8 | 19 % | 7 (-4) | 4 (+2) | 33 (-19) | 2 (+1) | -18 | -11 | -37 | -0,0 | 0,5 | 1,1 | 11,1 | 0,2 | 7 % |
| Neuling | Ruinen | 22 % | 3,3 | 22 % | 17 (+2) | 5 (+2) | 48 (+4) | 0 (+4) | +14 | -14 | -50 | 0,3 | 0,4 | 0,8 | 9,5 | 0,3 | 7 % |
| Neuling | Wüste | 30 % | 3,4 | 22 % | 5 (-3) | 6 (+5) | 44 (-16) | 0 (0) | -21 | -8 | -2 | -0,6 | 1,0 | 2,5 | 7,3 | 0,3 | 4 % |

Befehle je Minute auf denselben Wegstücken. Schläge sind Stomp, Horn Toss, Roar und Shake them off.

| Spielweise | Landschaft | Rast | Eile | Füttern | Kraulen | Schläge | Festhalten | Marken | Horn | Bauen | Straßenfeuer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 0,92 | 0,04 | 0,77 | 1,97 | 0,61 | 0,33 | 1,94 | 0,08 | 0,24 | 0,04 |
| sorgfältig | Felsenhöhen | 0,45 | 0,06 | 0,61 | 2,45 | 1,00 | 0,21 | 1,25 | 0,13 | 0,13 | 0,01 |
| sorgfältig | Ruinen | 0,67 | 0,02 | 0,53 | 1,93 | 0,39 | 0,37 | 1,10 | 0,00 | 0,16 | 0,02 |
| sorgfältig | Wüste | 1,37 | 0,60 | 1,04 | 1,97 | 1,42 | 0,20 | 1,72 | 0,15 | 0,16 | 0,00 |
| Neuling | Weideland | 0,56 | 0,03 | 0,54 | 1,42 | 0,51 | 0,18 | 1,89 | 0,07 | 0,29 | 0,04 |
| Neuling | Felsenhöhen | 0,36 | 0,02 | 0,63 | 1,83 | 0,85 | 0,21 | 1,40 | 0,12 | 0,15 | 0,03 |
| Neuling | Ruinen | 0,49 | 0,03 | 0,53 | 1,68 | 0,33 | 0,18 | 1,38 | 0,17 | 0,25 | 0,04 |
| Neuling | Wüste | 0,54 | 0,02 | 0,85 | 1,59 | 1,10 | 0,17 | 1,59 | 0,13 | 0,13 | 0,01 |

- **Weideland und Felsenhöhen**: 5 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Schläge, Festhalten, Marken, Bauen.
- **Weideland und Ruinen**: 2 von 10 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Marken.
- **Weideland und Wüste**: 3 von 10 Werten unterscheiden sich um mindestens die Hälfte: Eile, Schläge, Festhalten.
- **Felsenhöhen und Ruinen**: 3 von 10 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Festhalten, Horn.
- **Felsenhöhen und Wüste**: 3 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Füttern.
- **Ruinen und Wüste**: 7 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Füttern, Schläge, Festhalten, Marken, Horn.

Der Gabelungsversuch: Der sorgfältige Spieler reist, und an jeder Gabelung wird derselbe Stand mit jedem Weg 4 Mal zu Ende gespielt. »Punkte« und »Ankunft« (von 100) sagen, was der erste Weg im Mittel mehr brachte, »gut gewählt«, wie oft der Spieler den besseren nahm.

| Lage | Gabelungen | besser: die erste | die zweite | Punkte | Ankunft | gut gewählt |
| --- | --- | --- | --- | --- | --- | --- |
| **Weideland oder Felsenhöhen** | 66 | 74 % | 26 % | +81 | +4 | 74 % |
| **Weideland oder Ruinen** | 35 | 66 % | 31 % | +48 | +4 | 68 % |
| **Weideland oder Wüste** | 14 | 50 % | 50 % | -19 | 0 | 36 % |
| **Felsenhöhen oder Ruinen** | 123 | 39 % | 61 % | -18 | +1 | 61 % |
| **Felsenhöhen oder Wüste** | 69 | 32 % | 68 % | -82 | -4 | 64 % |
| **Ruinen oder Wüste** | 40 | 35 % | 65 % | -51 | 0 | 63 % |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 1,4 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 65 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 6,6 je Partie (81 % treffen), Horn Toss 3,7 je Partie (90 % treffen), Roar 1,9 je Partie (78 % treffen), Shake them off 1,2 je Partie (80 % treffen).
- **Der Pechkessel:** In 214 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 69 % davon wird gegossen und trifft im Mittel 2,1 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 0,8, Neuling 0,8, gierig 3,3, Raser 0,5, Baumeister 1,6, kriegerisch 0,6, roter Weg 0,8, Blutrausch 0,4, planlos 0,7.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (91 von 91), Crimson auf Wegstück 4 (88 von 91), zum Red Colossus auf Wegstück 7 (63 von 91).
- **Der Wurm** kommt in 561 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 24 von 80, Neuling 0 von 38, gierig 3 von 32, Raser 12 von 61, nur die Stadt 0 von 19, kriegerisch 4 von 68, roter Weg 3 von 81.

## Was vorgekommen ist

alle 25 Befehle, alle 15 Gebäude, alle 11 Angreifer, 18 von 19 Todesarten (nie: Shaken), alle 25 Begegnungen, 74 von 75 Antworten (nie: (GreatHorn, 2)), 81 von 83 Ausgänge (nie: ChoirSilent, HornPassed).
