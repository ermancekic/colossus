# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: sorgfältig 96, roter Weg 87, kriegerisch 73, Raser 66, Neuling 33, gierig 32, nur die Stadt 21, Baumeister 7, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 96 auf bis zu 1 (»füttert nie«). Am ehesten verzeiht das Spiel »verzichtet auf den Pechkessel«: 96 kommen an, mit 1,8 statt 1,8 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 100 % nach Minute 12 und nach im Mittel 15 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Ausbau | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 96 | 0 | 3 | 1 | 24,9 | 13 (13) | 1 (1) | 98 % | 17 | 1,4 | 7 | 0,1 + 0,7 |
| Neuling | 91 | 33 | 0 | 59 | 8 | 24,1 | 11 (10) | 2 (3) | 77 % | 12 | 0,7 | 7 | 1,7 + 1,6 |
| gierig | 91 | 32 | 0 | 63 | 5 | 25,7 | 15 (14) | 3 (4) | 90 % | 16 | 1,4 | 8 | 1,3 + 1,3 |
| Raser | 91 | 66 | 0 | 8 | 26 | 24,6 | 8 (5) | 3 (6) | 89 % | 16 | 0,4 | 7 | 0,3 + 0,8 |
| nur die Stadt | 91 | 21 | 0 | 44 | 35 | 23,7 | 10 (4) | 2 (8) | 88 % | 4 | 0,8 | 7 | 3,6 + 2,6 |
| Baumeister | 91 | 7 | 0 | 76 | 18 | 23,9 | 11 (10) | 2 (6) | 99 % | 18 | 3,1 | 6 | 1,5 + 1,3 |
| kriegerisch | 91 | 73 | 0 | 13 | 14 | 24,9 | 11 (10) | 1 (2) | 93 % | 16 | 1,1 | 9 | 0,3 + 0,7 |
| roter Weg | 91 | 87 | 62 | 3 | 10 | 24,9 | 8 (8) | 6 (6) | 48 % | 14 | 1,3 | 9 | 0,9 + 1,6 |
| Blutrausch | 91 | 0 | 0 | 95 | 5 | 9,7 | – (8) | – (4) | – | 9 | 0,0 | 2 | 4,6 + 3,8 |
| planlos | 91 | 0 | 0 | 3 | 97 | 8,9 | – (0) | – (6) | – | 2 | 0,5 | 1 | 0,6 + 0,4 |
| tut nichts | 91 | 0 | 0 | 91 | 9 | 10,7 | – (5) | – (1) | – | 3 | 0,0 | 2 | 5,6 + 3,8 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ·  ▄  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ·  █  ▄  ▄  ·  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ·  ▅  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▄  ▇  █  ▅  ·  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ▁  █  ▆  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  █  █  ▇  █  ·  ·  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ▁  ▂  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ▂  ▄  ▄  █  ▄  ▄  ·  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ▁  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ▂  ▁  ▅  █  █  ▂  ·  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  █  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ▁  ▁  ▅  █  █  ▄  ▁  ·  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ·  ▃  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▁  ▂  █  ▄  ▂  ·  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ▁  ▅  █  ▃  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▂  ·  ▆  ▂  █  ▆  ·  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  █  █  ▅  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  █  ▇  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ·  █  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 1,7 | erschlagen 39 %, verhungert 18 %, fortgegangen 17 %, Wurm 13 %, Fieber 5 % |
| Neuling | 3,8 | erschlagen 55 %, Wurm 12 %, verhungert 11 %, erfroren 7 %, erschossen 5 % |
| gierig | 5,5 | erschlagen 36 %, verhungert 34 %, erfroren 8 %, Fieber 7 %, fortgegangen 5 % |
| Raser | 6,3 | erschlagen 65 %, verhungert 19 %, Wurm 4 %, fortgegangen 3 %, Fieber 3 % |
| nur die Stadt | 7,7 | erschlagen 53 %, erfroren 21 %, fortgegangen 8 %, erschossen 6 %, Wurm 4 % |
| Baumeister | 8,1 | erschlagen 66 %, erfroren 15 %, erschossen 5 %, verhungert 5 %, fortgegangen 3 % |
| kriegerisch | 4,0 | verhungert 44 %, erschlagen 32 %, fortgegangen 5 %, Verrat 5 %, Fieber 4 % |
| roter Weg | 7,0 | geopfert 58 %, erschlagen 20 %, fortgegangen 4 %, verschlungen 4 %, Wurm 3 % |
| Blutrausch | 5,2 | geopfert 79 %, erschlagen 16 %, fortgegangen 1 %, allein gegangen 1 %, verschlungen 1 % |
| planlos | 6,0 | verhungert 84 %, erschlagen 5 %, erfroren 4 %, fortgegangen 3 %, geopfert 1 % |
| tut nichts | 1,9 | verhungert 49 %, gestürzt 22 %, erschlagen 20 %, fortgegangen 7 %, erschossen 2 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 96 % | 25,1 | 12,6 | 1,8 | 90 % | 0,2 |
| rastet nie | 83 % | 24,6 | 10,5 | 3,1 | 66 % | 0,3 |
| füttert nie | 1 % | 16,2 | 12,7 | 0,6 | 1 % | 0,6 |
| eilt immer | 72 % | 26,1 | 8,9 | 3,4 | 69 % | 0,3 |
| achtet nicht auf die Balance | 56 % | 26,8 | 8,6 | 5,1 | 54 % | 0,8 |
| baut keine Verteidigung | 79 % | 25,1 | 8,4 | 6,8 | 89 % | 0,1 |
| verzichtet auf den Pechkessel | 96 % | 25,1 | 12,6 | 1,8 | 90 % | 0,2 |
| ruft nie jemanden zurück | 95 % | 25,2 | 12,1 | 2,5 | 87 % | 0,1 |
| geht durch jede Nacht | 94 % | 25,3 | 11,3 | 2,5 | 91 % | 0,1 |
| achtet nicht aufs Wetter | 94 % | 25,0 | 12,0 | 2,2 | 89 % | 0,2 |
| achtet nicht auf die Hitze | 79 % | 25,8 | 10,4 | 4,1 | 78 % | 0,2 |
| nimmt immer den kurzen Weg | 82 % | 22,6 | 8,4 | 3,7 | 68 % | 0,3 |
| tut nichts gegen das Fieber | 93 % | 25,2 | 11,8 | 3,1 | 90 % | 0,1 |
| opfert ein Mal am Blutaltar | 92 % | 24,6 | 9,9 | 3,6 | 92 % | 0,1 |

## Landschaften

Der sorgfältige Spieler mit einer festen Regel für jede Gabelung, in denselben Welten.

| Er wählt den Weg … | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nach Lage | 100 | 96 % | 25,2 | 12,6 | 1,8 | 90 % | 1608 |
| immer Weideland | 100 | 96 % | 25,4 | 12,7 | 1,8 | 90 % | 1621 |
| immer Felsenhöhen | 100 | 90 % | 24,6 | 11,4 | 2,2 | 84 % | 1486 |
| immer Ruinen | 100 | 87 % | 25,7 | 12,0 | 2,5 | 89 % | 1519 |
| immer Wüste | 100 | 92 % | 25,4 | 12,1 | 2,3 | 89 % | 1558 |
| nie Weideland | 100 | 71 % | 21,9 | 8,2 | 3,9 | 66 % | 1197 |
| nie Felsenhöhen | 100 | 87 % | 26,0 | 11,8 | 2,8 | 88 % | 1520 |
| nie Ruinen | 100 | 81 % | 25,2 | 10,9 | 2,7 | 76 % | 1401 |
| nie Wüste | 100 | 94 % | 24,8 | 12,7 | 1,8 | 83 % | 1511 |
| viele Landschaften | 100 | 86 % | 24,9 | 10,9 | 2,8 | 82 % | 1440 |

Immer durch die Ruinen, sooft es geht: Leise heißt gehen, stehen und lauschen, spät erst dann stillstehen, wenn sie zwischen uns sind, laut heißt weitergehen und kämpfen, bis niemand mehr zu wecken ist.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 100 | 87 % | 25,7 | 12,0 | 2,5 | 89 % | 1519 |
| sorgfältig, spät | 100 | 89 % | 25,6 | 11,6 | 3,2 | 85 % | 1514 |
| sorgfältig, laut | 100 | 80 % | 24,5 | 8,7 | 5,8 | 91 % | 1353 |
| kriegerisch, leise | 100 | 73 % | 25,1 | 9,3 | 3,4 | 66 % | 1240 |
| kriegerisch, spät | 100 | 52 % | 24,2 | 8,1 | 4,5 | 55 % | 1048 |
| kriegerisch, laut | 100 | 64 % | 23,9 | 8,1 | 4,6 | 67 % | 1141 |
| wehrlos, leise | 100 | 79 % | 24,9 | 8,8 | 6,9 | 91 % | 1322 |
| wehrlos, spät | 100 | 75 % | 24,7 | 9,7 | 6,0 | 88 % | 1344 |
| wehrlos, laut | 100 | 31 % | 20,7 | 2,3 | 12,1 | 92 % | 652 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, Tote, wie oft jemand schwer verwundet zusammenbrach, der Mut im Mittel, dazu wie viele Schlafwandler kamen und wie viele davon geweckt wurden, wie oft eine Gruppe aufstand, wie viele Gruppen dann im Mittel kamen und wie oft die Stadt am Ende leer war.

| Spielweise | Minuten | steht | Vorsprung | Tote | schwer verwundet | Mut | Schlafwandler | geweckt | aufgewacht | Gruppen | leer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 3,2 | 18 % | -40 | 0,2 | 0,2 | 76 % | 0,7 | 8 % | 3 % | 2,0 | 0 % |
| sorgfältig, spät | 2,9 | 26 % | -42 | 0,1 | 0,0 | 76 % | 2,0 | 82 % | 54 % | 1,2 | 0 % |
| sorgfältig, laut | 2,5 | 16 % | -13 | 0,4 | 1,7 | 72 % | 0,4 | 93 % | 99 % | 2,2 | 94 % |
| kriegerisch, leise | 3,1 | 19 % | -39 | 0,4 | 0,1 | 74 % | 0,7 | 13 % | 0 % | 0,0 | 0 % |
| kriegerisch, spät | 3,0 | 26 % | -42 | 0,5 | 0,1 | 70 % | 1,9 | 69 % | 39 % | 1,2 | 0 % |
| kriegerisch, laut | 2,6 | 17 % | -16 | 0,4 | 0,9 | 70 % | 0,5 | 87 % | 98 % | 2,1 | 91 % |
| wehrlos, leise | 3,2 | 19 % | -43 | 0,4 | 0,3 | 74 % | 0,8 | 8 % | 0 % | 0,0 | 0 % |
| wehrlos, spät | 3,0 | 27 % | -45 | 0,2 | 0,1 | 74 % | 2,2 | 82 % | 67 % | 1,2 | 0 % |
| wehrlos, laut | 2,3 | 16 % | -9 | 3,4 | 6,9 | 64 % | 0,6 | 93 % | 100 % | 2,1 | 57 % |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,2) | 0,0 (0,0) | 0,0 (0,0) | 0,1 (0,0) |
| sorgfältig, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,1 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,1) |
| sorgfältig, laut | 0,0 (2,1) | 0,0 (0,0) | 0,0 (0,0) | 0,4 (1,7) | 0,0 (0,0) | 0,0 (0,0) | 3,4 (9,1) |
| kriegerisch, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,4 (0,1) | 0,0 (0,0) | 0,0 (0,0) | 0,5 (0,0) |
| kriegerisch, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,5 (0,1) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,0) |
| kriegerisch, laut | 0,0 (0,5) | 0,0 (0,0) | 0,0 (0,0) | 0,4 (0,9) | 0,0 (0,0) | 0,0 (0,0) | 1,2 (5,1) |
| wehrlos, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,4 (0,3) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,0) |
| wehrlos, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,1) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,1) |
| wehrlos, laut | 0,0 (5,7) | 0,0 (0,0) | 0,0 (0,0) | 3,4 (6,9) | 0,0 (0,0) | 0,0 (0,0) | 5,6 (8,3) |

Immer durch die Wüste, sooft es geht: Eilig heißt nie halten und von Schatten zu Schatten laufen, ruhig in jedem Schatten rasten, auch neben den Hügeln, nachts im freien Schatten auf den Abend warten und durchgehen.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 100 | 88 % | 24,7 | 11,3 | 2,8 | 87 % | 1482 |
| sorgfältig, ruhig | 100 | 89 % | 25,7 | 11,9 | 2,3 | 88 % | 1522 |
| sorgfältig, nachts | 100 | 90 % | 25,4 | 11,4 | 2,9 | 89 % | 1495 |
| kriegerisch, eilig | 100 | 70 % | 23,4 | 8,2 | 4,9 | 75 % | 1200 |
| kriegerisch, ruhig | 100 | 67 % | 25,2 | 8,5 | 4,4 | 64 % | 1171 |
| kriegerisch, nachts | 100 | 68 % | 24,4 | 8,6 | 4,2 | 64 % | 1193 |
| wehrlos, eilig | 100 | 74 % | 23,8 | 8,4 | 6,5 | 83 % | 1251 |
| wehrlos, ruhig | 100 | 68 % | 24,3 | 7,8 | 7,3 | 87 % | 1177 |
| wehrlos, nachts | 100 | 68 % | 24,2 | 8,2 | 7,1 | 85 % | 1215 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, wie sich Nahrung und Kraft verändert haben, die größte Hitze, wie viele umfielen, wie oft sich das Tier hinlegte, wie viele Dry aufstanden, was sie tranken, Tote und wie oft jemand schwer verwundet zusammenbrach.

| Spielweise | Minuten | steht | Vorsprung | Nahrung | Kraft | Hitze | umgefallen | hingelegt | aufgestanden | getrunken | Tote | schwer verwundet |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 2,6 | 17 % | +49 | -14 | -41 | 57 % | 0,3 | 0,1 | 12,3 | 0,1 | 0,4 | 0,5 |
| sorgfältig, ruhig | 3,6 | 26 % | -12 | -10 | -12 | 45 % | 0,0 | 0,0 | 11,8 | 0,3 | 0,6 | 0,6 |
| sorgfältig, nachts | 3,2 | 22 % | +10 | -12 | -15 | 43 % | 0,0 | 0,0 | 12,9 | 0,3 | 0,4 | 0,5 |
| kriegerisch, eilig | 2,6 | 17 % | +47 | -11 | -32 | 58 % | 0,2 | 0,1 | 11,9 | 0,5 | 0,7 | 0,5 |
| kriegerisch, ruhig | 3,6 | 26 % | -13 | -8 | -5 | 44 % | 0,0 | 0,0 | 11,5 | 0,1 | 0,7 | 0,6 |
| kriegerisch, nachts | 3,3 | 22 % | +8 | -11 | -7 | 43 % | 0,0 | 0,0 | 13,1 | 0,2 | 0,7 | 0,5 |
| wehrlos, eilig | 2,6 | 18 % | +44 | -16 | -37 | 58 % | 0,3 | 0,1 | 12,1 | 0,6 | 1,0 | 1,1 |
| wehrlos, ruhig | 3,5 | 26 % | -11 | -12 | -14 | 43 % | 0,0 | 0,0 | 11,8 | 2,2 | 1,4 | 2,0 |
| wehrlos, nachts | 3,2 | 21 % | +9 | -16 | -17 | 45 % | 0,1 | 0,0 | 13,2 | 1,9 | 1,4 | 1,6 |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 0,0 (0,0) | 0,0 (0,3) | 0,0 (0,0) | 0,0 (0,0) | 0,7 (0,7) | 0,0 (0,0) | 0,0 (0,0) |
| sorgfältig, ruhig | 0,0 (0,0) | 0,0 (0,5) | 0,0 (0,0) | 0,0 (0,0) | 1,2 (0,8) | 0,0 (0,0) | 0,0 (0,0) |
| sorgfältig, nachts | 0,0 (0,0) | 0,0 (0,5) | 0,0 (0,0) | 0,0 (0,0) | 0,8 (0,6) | 0,0 (0,0) | 0,0 (0,0) |
| kriegerisch, eilig | 0,0 (0,0) | 0,0 (0,2) | 0,0 (0,0) | 0,0 (0,0) | 1,5 (0,8) | 0,0 (0,0) | 0,0 (0,0) |
| kriegerisch, ruhig | 0,0 (0,0) | 0,0 (0,4) | 0,0 (0,0) | 0,0 (0,0) | 1,4 (0,7) | 0,0 (0,0) | 0,0 (0,0) |
| kriegerisch, nachts | 0,0 (0,0) | 0,0 (0,5) | 0,0 (0,0) | 0,0 (0,0) | 1,4 (0,6) | 0,0 (0,0) | 0,0 (0,0) |
| wehrlos, eilig | 0,0 (0,0) | 0,1 (0,5) | 0,0 (0,0) | 0,0 (0,0) | 1,8 (1,7) | 0,0 (0,0) | 0,0 (0,0) |
| wehrlos, ruhig | 0,0 (0,0) | 0,1 (1,0) | 0,0 (0,0) | 0,0 (0,0) | 2,7 (3,1) | 0,0 (0,0) | 0,0 (0,0) |
| wehrlos, nachts | 0,0 (0,0) | 0,2 (0,7) | 0,0 (0,0) | 0,0 (0,0) | 2,6 (2,6) | 0,0 (0,0) | 0,0 (0,0) |

Mittel je Wegstück, nur die Wegstücke 3 bis 7. »Steht« ist der Anteil der Zeit, in der das Tier rastet oder liegt. Bei den Vorräten steht, was gesammelt wurde, und in Klammern, wie sich das Lager verändert hat. Kraft, Gesundheit und Zorn (im Mittel) in Prozentpunkten, Vorsprung in Sekunden.

| Spielweise | Landschaft | Anteil | Minuten | steht | Holz | Stein | Nahrung | Kräuter | Kraft | Gesundheit | Vorsprung | Leute | Tote | Kämpfe | Zorn | Schütteln | endet hier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 37 % | 4,4 | 23 % | 37 (+7) | 1 (-2) | 87 (+9) | 1 (-2) | -1 | -1 | -54 | 0,7 | 0,4 | 1,3 | 3,8 | 0,0 | 1 % |
| sorgfältig | Felsenhöhen | 11 % | 2,4 | 17 % | 8 (-4) | 4 (+3) | 20 (-12) | 1 (-1) | -15 | -5 | -27 | 0,8 | 0,1 | 0,9 | 4,3 | 0,0 | 2 % |
| sorgfältig | Ruinen | 17 % | 3,0 | 17 % | 19 (+5) | 6 (+4) | 34 (+7) | 0 (+5) | +16 | -2 | -33 | 0,6 | 0,2 | 0,4 | 3,2 | 0,0 | 0 % |
| sorgfältig | Wüste | 34 % | 3,2 | 22 % | 7 (-5) | 5 (+3) | 44 (-13) | 1 (0) | -14 | -1 | +14 | -0,0 | 0,4 | 2,4 | 2,1 | 0,0 | 0 % |
| Neuling | Weideland | 24 % | 4,5 | 28 % | 34 (+2) | 1 (-3) | 82 (+1) | 2 (+1) | +10 | -8 | -64 | 0,7 | 0,5 | 1,2 | 10,6 | 0,2 | 8 % |
| Neuling | Felsenhöhen | 23 % | 2,8 | 20 % | 11 (-2) | 4 (+3) | 34 (-12) | 1 (+1) | -21 | -14 | -40 | -0,1 | 0,4 | 0,9 | 10,1 | 0,3 | 7 % |
| Neuling | Ruinen | 23 % | 3,3 | 25 % | 17 (+2) | 5 (+4) | 50 (-1) | 0 (+4) | +12 | -13 | -53 | 0,5 | 0,3 | 0,8 | 11,2 | 0,3 | 11 % |
| Neuling | Wüste | 30 % | 3,4 | 23 % | 5 (-4) | 5 (+4) | 44 (-16) | 0 (+0) | -20 | -8 | -4 | -0,8 | 1,1 | 2,4 | 7,0 | 0,2 | 5 % |

Befehle je Minute auf denselben Wegstücken. Schläge sind Stomp, Horn Toss, Roar und Shake them off.

| Spielweise | Landschaft | Rast | Eile | Füttern | Kraulen | Schläge | Festhalten | Marken | Horn | Bauen | Straßenfeuer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 1,04 | 0,04 | 0,77 | 1,91 | 0,69 | 0,28 | 2,00 | 0,08 | 0,30 | 0,04 |
| sorgfältig | Felsenhöhen | 0,47 | 0,06 | 0,61 | 2,10 | 0,86 | 0,25 | 1,08 | 0,10 | 0,25 | 0,01 |
| sorgfältig | Ruinen | 0,71 | 0,00 | 0,50 | 1,85 | 0,38 | 0,36 | 1,16 | 0,00 | 0,26 | 0,00 |
| sorgfältig | Wüste | 1,24 | 0,56 | 1,05 | 1,88 | 1,48 | 0,14 | 1,86 | 0,21 | 0,23 | 0,01 |
| Neuling | Weideland | 0,51 | 0,02 | 0,57 | 1,43 | 0,64 | 0,14 | 2,04 | 0,06 | 0,37 | 0,03 |
| Neuling | Felsenhöhen | 0,31 | 0,03 | 0,59 | 1,77 | 0,60 | 0,19 | 1,47 | 0,10 | 0,21 | 0,03 |
| Neuling | Ruinen | 0,50 | 0,06 | 0,52 | 1,76 | 0,22 | 0,17 | 1,30 | 0,09 | 0,23 | 0,06 |
| Neuling | Wüste | 0,56 | 0,06 | 0,82 | 1,72 | 1,09 | 0,18 | 1,64 | 0,18 | 0,15 | 0,01 |

- **Weideland und Felsenhöhen**: 2 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Marken.
- **Weideland und Ruinen**: 3 von 10 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Schläge, Marken.
- **Weideland und Wüste**: 4 von 10 Werten unterscheiden sich um mindestens die Hälfte: Eile, Schläge, Festhalten, Horn.
- **Felsenhöhen und Ruinen**: 3 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Schläge, Horn.
- **Felsenhöhen und Wüste**: 7 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Füttern, Schläge, Festhalten, Marken, Horn.
- **Ruinen und Wüste**: 7 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Füttern, Schläge, Festhalten, Marken, Horn.

Der Gabelungsversuch: Der sorgfältige Spieler reist, und an jeder Gabelung wird derselbe Stand mit jedem Weg 4 Mal zu Ende gespielt. »Punkte« und »Ankunft« (von 100) sagen, was der erste Weg im Mittel mehr brachte, »gut gewählt«, wie oft der Spieler den besseren nahm.

| Lage | Gabelungen | besser: die erste | die zweite | Punkte | Ankunft | gut gewählt |
| --- | --- | --- | --- | --- | --- | --- |
| **Weideland oder Felsenhöhen** | 61 | 66 % | 34 % | +77 | +4 | 62 % |
| **Weideland oder Ruinen** | 29 | 52 % | 45 % | -15 | -3 | 39 % |
| **Weideland oder Wüste** | 16 | 50 % | 50 % | -21 | -2 | 44 % |
| **Felsenhöhen oder Ruinen** | 130 | 46 % | 54 % | -12 | +1 | 58 % |
| **Felsenhöhen oder Wüste** | 73 | 48 % | 52 % | -19 | +1 | 52 % |
| **Ruinen oder Wüste** | 40 | 28 % | 73 % | -54 | -1 | 73 % |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 1,5 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 65 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 6,5 je Partie (81 % treffen), Horn Toss 3,8 je Partie (90 % treffen), Roar 1,9 je Partie (77 % treffen), Shake them off 1,2 je Partie (79 % treffen).
- **Der Pechkessel:** In 229 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 64 % davon wird gegossen und trifft im Mittel 2,1 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 0,7, Neuling 1,0, gierig 2,9, Raser 0,3, Baumeister 1,8, kriegerisch 0,6, roter Weg 0,7, Blutrausch 0,3, planlos 0,6.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (90 von 91), Crimson auf Wegstück 4 (88 von 91), zum Red Colossus auf Wegstück 7 (63 von 91).
- **Der Wurm** kommt in 573 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 18 von 87, Neuling 0 von 30, gierig 0 von 29, Raser 8 von 60, nur die Stadt 1 von 19, Baumeister 0 von 6, kriegerisch 2 von 66, roter Weg 4 von 79.

## Was vorgekommen ist

alle 27 Befehle, alle 15 Gebäude, 5 von 6 Ausbaustufen (nie: Lodge), alle 11 Angreifer, alle 21 Todesarten, alle 26 Begegnungen, alle 78 Antworten, alle 86 Ausgänge.
