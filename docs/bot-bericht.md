# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: sorgfältig 95, roter Weg 93, kriegerisch 68, Neuling 43, Raser 42, nur die Stadt 26, gierig 22, Baumeister 5, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 95 auf bis zu 1 (»füttert nie«). Am ehesten verzeiht das Spiel »achtet nicht aufs Wetter«: 96 kommen an, mit 2,4 statt 2,4 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 100 % nach Minute 12 und nach im Mittel 13 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Ausbau | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 95 | 0 | 3 | 2 | 24,7 | 13 (12) | 1 (2) | 98 % | 16 | 1,4 | 7 | 0,1 + 0,7 |
| Neuling | 91 | 43 | 0 | 45 | 12 | 23,9 | 11 (10) | 2 (3) | 79 % | 13 | 0,5 | 7 | 1,4 + 1,7 |
| gierig | 91 | 22 | 0 | 74 | 4 | 23,9 | 14 (13) | 2 (5) | 86 % | 16 | 1,4 | 7 | 1,5 + 1,3 |
| Raser | 91 | 42 | 0 | 15 | 43 | 24,4 | 9 (3) | 3 (8) | 91 % | 15 | 0,1 | 8 | 0,4 + 0,6 |
| nur die Stadt | 91 | 26 | 0 | 38 | 35 | 23,4 | 10 (4) | 3 (8) | 91 % | 4 | 0,7 | 6 | 3,5 + 2,4 |
| Baumeister | 91 | 5 | 0 | 77 | 18 | 23,0 | 11 (10) | 8 (7) | 97 % | 18 | 2,9 | 7 | 1,5 + 1,3 |
| kriegerisch | 91 | 68 | 0 | 13 | 19 | 24,5 | 10 (9) | 3 (4) | 87 % | 15 | 0,9 | 9 | 0,4 + 0,6 |
| roter Weg | 91 | 93 | 64 | 3 | 3 | 24,5 | 9 (9) | 5 (6) | 47 % | 14 | 1,5 | 9 | 0,8 + 1,6 |
| Blutrausch | 91 | 0 | 0 | 96 | 4 | 9,6 | – (8) | – (4) | – | 10 | 0,0 | 1 | 4,4 + 3,5 |
| planlos | 91 | 0 | 0 | 4 | 96 | 9,0 | – (0) | – (6) | – | 2 | 0,5 | 1 | 0,5 + 0,4 |
| tut nichts | 91 | 0 | 0 | 92 | 8 | 10,6 | – (5) | – (1) | – | 2 | 0,0 | 2 | 5,5 + 3,8 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ·  ▅  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  █  ·  █  ▄  ·  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ·  ▄  █  ▃  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▂  ▄  █  ▆  ▁  ·  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ▁  █  █  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▆  █  ▅  ▃  ▁  ·  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ▂  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ▁  ▆  ▅  █  ▇  ▃  ▁  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ▄  █  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▁  ▄  █  ▆  ▂  ·  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  ▆  █  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▅  █  ▅  ▄  ·  ·  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ▁  ▄  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▇  ▆  █  ▄  ▃  ·  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ·  ▇  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▄  ·  ▄  █  █  ·  ·  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  █  █  ▄  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  █  █  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ·  █  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 2,4 | erschlagen 28 %, verhungert 27 %, fortgegangen 15 %, Wurm 14 %, erfroren 4 % |
| Neuling | 4,1 | erschlagen 52 %, verhungert 21 %, Wurm 8 %, erschossen 7 %, Fieber 4 % |
| gierig | 6,1 | verhungert 42 %, erschlagen 23 %, erfroren 11 %, Fieber 6 %, fortgegangen 6 % |
| Raser | 6,9 | erschlagen 59 %, verhungert 22 %, Wurm 5 %, erfroren 4 %, fortgegangen 3 % |
| nur die Stadt | 7,9 | erschlagen 53 %, erfroren 21 %, fortgegangen 9 %, erschossen 6 %, verhungert 3 % |
| Baumeister | 8,3 | erschlagen 68 %, erfroren 13 %, erschossen 6 %, verhungert 4 %, Wurm 4 % |
| kriegerisch | 4,9 | verhungert 45 %, erschlagen 35 %, Fieber 6 %, fortgegangen 4 %, Wurm 3 % |
| roter Weg | 5,9 | geopfert 68 %, erschlagen 9 %, verhungert 4 %, fortgegangen 4 %, verschlungen 4 % |
| Blutrausch | 4,8 | geopfert 85 %, erschlagen 10 %, allein gegangen 2 %, fortgegangen 1 %, verschlungen 1 % |
| planlos | 6,0 | verhungert 84 %, erschlagen 4 %, erfroren 4 %, fortgegangen 3 %, geopfert 1 % |
| tut nichts | 1,7 | verhungert 45 %, gestürzt 26 %, erschlagen 22 %, fortgegangen 6 %, erschossen 1 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 95 % | 24,7 | 12,0 | 2,4 | 87 % | 0,1 |
| rastet nie | 77 % | 24,0 | 11,0 | 2,8 | 60 % | 0,4 |
| füttert nie | 1 % | 15,8 | 13,1 | 0,4 | 1 % | 0,6 |
| eilt immer | 64 % | 26,4 | 8,6 | 4,0 | 61 % | 0,3 |
| achtet nicht auf die Balance | 50 % | 25,7 | 9,1 | 4,7 | 50 % | 0,8 |
| baut keine Verteidigung | 74 % | 24,4 | 8,5 | 6,9 | 88 % | 0,2 |
| verzichtet auf den Pechkessel | 95 % | 24,7 | 12,0 | 2,5 | 86 % | 0,1 |
| ruft nie jemanden zurück | 95 % | 25,0 | 12,1 | 2,5 | 89 % | 0,1 |
| geht durch jede Nacht | 84 % | 25,2 | 11,2 | 3,3 | 80 % | 0,2 |
| achtet nicht aufs Wetter | 96 % | 24,7 | 12,0 | 2,4 | 91 % | 0,1 |
| achtet nicht auf die Hitze | 79 % | 25,4 | 10,0 | 3,9 | 77 % | 0,2 |
| nimmt immer den kurzen Weg | 75 % | 22,4 | 8,6 | 3,6 | 67 % | 0,3 |
| tut nichts gegen das Fieber | 91 % | 24,7 | 11,1 | 3,7 | 88 % | 0,1 |
| opfert ein Mal am Blutaltar | 89 % | 24,4 | 9,6 | 4,1 | 89 % | 0,1 |

## Landschaften

Der sorgfältige Spieler mit einer festen Regel für jede Gabelung, in denselben Welten.

| Er wählt den Weg … | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nach Lage | 100 | 95 % | 24,9 | 12,0 | 2,4 | 87 % | 1572 |
| immer Weideland | 100 | 95 % | 25,2 | 12,1 | 2,4 | 88 % | 1574 |
| immer Felsenhöhen | 100 | 85 % | 23,8 | 11,1 | 2,5 | 78 % | 1399 |
| immer Ruinen | 100 | 94 % | 25,4 | 12,4 | 2,4 | 88 % | 1572 |
| immer Wüste | 100 | 93 % | 25,1 | 11,5 | 2,6 | 88 % | 1536 |
| nie Weideland | 100 | 66 % | 21,9 | 8,0 | 4,1 | 59 % | 1144 |
| nie Felsenhöhen | 100 | 95 % | 26,3 | 12,6 | 2,1 | 91 % | 1610 |
| nie Ruinen | 100 | 79 % | 25,0 | 10,5 | 3,3 | 75 % | 1349 |
| nie Wüste | 100 | 94 % | 24,8 | 12,7 | 1,8 | 83 % | 1511 |
| viele Landschaften | 100 | 79 % | 24,6 | 11,1 | 2,9 | 77 % | 1406 |

Immer durch die Ruinen, sooft es geht: Leise heißt gehen, stehen und lauschen, spät erst dann stillstehen, wenn sie zwischen uns sind, laut heißt weitergehen und kämpfen, bis niemand mehr zu wecken ist.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 100 | 94 % | 25,4 | 12,4 | 2,4 | 88 % | 1572 |
| sorgfältig, spät | 100 | 87 % | 25,4 | 11,4 | 3,0 | 86 % | 1498 |
| sorgfältig, laut | 100 | 77 % | 24,0 | 8,4 | 5,8 | 90 % | 1305 |
| kriegerisch, leise | 100 | 64 % | 25,0 | 9,8 | 3,4 | 60 % | 1187 |
| kriegerisch, spät | 100 | 61 % | 24,4 | 8,0 | 5,0 | 60 % | 1083 |
| kriegerisch, laut | 100 | 65 % | 23,8 | 7,8 | 5,0 | 70 % | 1120 |
| wehrlos, leise | 100 | 79 % | 25,1 | 10,1 | 5,8 | 89 % | 1380 |
| wehrlos, spät | 100 | 71 % | 24,5 | 9,0 | 6,7 | 83 % | 1271 |
| wehrlos, laut | 100 | 24 % | 20,3 | 1,5 | 13,0 | 93 % | 565 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, Tote, wie oft jemand schwer verwundet zusammenbrach, der Mut im Mittel, dazu wie viele Schlafwandler kamen und wie viele davon geweckt wurden, wie oft eine Gruppe aufstand, wie viele Gruppen dann im Mittel kamen und wie oft die Stadt am Ende leer war.

| Spielweise | Minuten | steht | Vorsprung | Tote | schwer verwundet | Mut | Schlafwandler | geweckt | aufgewacht | Gruppen | leer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 3,1 | 17 % | -35 | 0,2 | 0,2 | 77 % | 0,8 | 8 % | 0 % | 0,0 | 0 % |
| sorgfältig, spät | 3,0 | 25 % | -40 | 0,2 | 0,1 | 75 % | 2,0 | 75 % | 51 % | 1,2 | 0 % |
| sorgfältig, laut | 2,5 | 18 % | -15 | 0,4 | 1,7 | 72 % | 0,5 | 92 % | 99 % | 2,1 | 93 % |
| kriegerisch, leise | 3,2 | 20 % | -43 | 0,6 | 0,1 | 71 % | 0,7 | 13 % | 3 % | 1,7 | 0 % |
| kriegerisch, spät | 3,0 | 25 % | -42 | 0,8 | 0,0 | 69 % | 1,9 | 76 % | 49 % | 1,1 | 0 % |
| kriegerisch, laut | 2,5 | 18 % | -18 | 0,7 | 0,8 | 69 % | 0,5 | 96 % | 97 % | 2,1 | 93 % |
| wehrlos, leise | 3,2 | 20 % | -41 | 0,3 | 0,3 | 75 % | 0,7 | 13 % | 0 % | 0,0 | 0 % |
| wehrlos, spät | 3,0 | 27 % | -43 | 0,2 | 0,1 | 74 % | 2,2 | 83 % | 65 % | 1,2 | 0 % |
| wehrlos, laut | 2,3 | 13 % | -4 | 4,0 | 7,9 | 66 % | 0,5 | 94 % | 100 % | 2,1 | 52 % |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,2) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,0) |
| sorgfältig, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,1) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,2) |
| sorgfältig, laut | 0,0 (2,1) | 0,0 (0,0) | 0,0 (0,0) | 0,4 (1,7) | 0,0 (0,0) | 0,0 (0,0) | 3,1 (8,6) |
| kriegerisch, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,6 (0,1) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,0) |
| kriegerisch, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,8 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,5 (0,1) |
| kriegerisch, laut | 0,0 (0,5) | 0,0 (0,0) | 0,0 (0,0) | 0,7 (0,8) | 0,0 (0,0) | 0,0 (0,0) | 1,7 (5,4) |
| wehrlos, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,3) | 0,0 (0,0) | 0,0 (0,0) | 0,4 (0,2) |
| wehrlos, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,1) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,1) |
| wehrlos, laut | 0,0 (5,7) | 0,0 (0,0) | 0,0 (0,0) | 4,0 (7,9) | 0,0 (0,0) | 0,0 (0,0) | 7,4 (9,1) |

Immer durch die Wüste, sooft es geht: Eilig heißt von Schatten zu Schatten laufen und nie halten, solange das Tier rennen kann, ruhig in jedem Schatten rasten, auch neben den Hügeln, nachts im freien Schatten auf den Abend warten und durchgehen.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 100 | 86 % | 24,9 | 11,3 | 2,8 | 84 % | 1456 |
| sorgfältig, ruhig | 100 | 83 % | 25,4 | 11,7 | 2,9 | 83 % | 1450 |
| sorgfältig, nachts | 100 | 89 % | 25,5 | 11,4 | 3,1 | 86 % | 1482 |
| kriegerisch, eilig | 100 | 69 % | 23,5 | 8,2 | 4,6 | 70 % | 1176 |
| kriegerisch, ruhig | 100 | 64 % | 25,0 | 8,9 | 4,2 | 60 % | 1169 |
| kriegerisch, nachts | 100 | 68 % | 24,9 | 9,0 | 4,3 | 66 % | 1202 |
| wehrlos, eilig | 100 | 71 % | 24,3 | 9,0 | 6,7 | 83 % | 1278 |
| wehrlos, ruhig | 100 | 74 % | 25,1 | 8,5 | 7,4 | 85 % | 1258 |
| wehrlos, nachts | 100 | 72 % | 24,3 | 8,5 | 6,8 | 87 % | 1239 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, wie sich Nahrung und Kraft verändert haben, die größte Hitze, wie viele umfielen, wie oft sich das Tier hinlegte, wie viele Dry aufstanden, was sie tranken, Tote und wie oft jemand schwer verwundet zusammenbrach.

| Spielweise | Minuten | steht | Vorsprung | Nahrung | Kraft | Hitze | umgefallen | hingelegt | aufgestanden | getrunken | Tote | schwer verwundet |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 2,9 | 17 % | +30 | -12 | -31 | 62 % | 0,6 | 0,1 | 12,4 | 0,0 | 0,4 | 0,5 |
| sorgfältig, ruhig | 3,5 | 26 % | -12 | -11 | -12 | 46 % | 0,0 | 0,0 | 12,1 | 0,4 | 0,6 | 0,6 |
| sorgfältig, nachts | 3,3 | 21 % | +4 | -12 | -14 | 47 % | 0,1 | 0,0 | 13,0 | 0,3 | 0,6 | 0,6 |
| kriegerisch, eilig | 3,0 | 17 % | +29 | -11 | -22 | 61 % | 0,6 | 0,1 | 11,6 | 0,2 | 0,5 | 0,6 |
| kriegerisch, ruhig | 3,7 | 25 % | -12 | -8 | -3 | 46 % | 0,0 | 0,0 | 11,1 | 0,1 | 0,6 | 0,5 |
| kriegerisch, nachts | 3,4 | 21 % | +2 | -10 | -6 | 47 % | 0,0 | 0,0 | 13,8 | 0,6 | 0,7 | 0,6 |
| wehrlos, eilig | 2,9 | 19 % | +25 | -18 | -30 | 64 % | 0,8 | 0,1 | 13,0 | 0,9 | 0,9 | 1,1 |
| wehrlos, ruhig | 3,6 | 27 % | -17 | -10 | -9 | 46 % | 0,0 | 0,0 | 12,0 | 2,7 | 1,6 | 2,1 |
| wehrlos, nachts | 3,3 | 22 % | +2 | -13 | -15 | 51 % | 0,2 | 0,0 | 13,1 | 1,5 | 1,2 | 1,4 |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 0,0 (0,0) | 0,0 (0,4) | 0,0 (0,0) | 0,0 (0,0) | 0,9 (0,6) | 0,0 (0,0) | 0,0 (0,0) |
| sorgfältig, ruhig | 0,0 (0,0) | 0,0 (0,5) | 0,0 (0,0) | 0,0 (0,0) | 1,1 (0,7) | 0,0 (0,0) | 0,0 (0,0) |
| sorgfältig, nachts | 0,0 (0,0) | 0,0 (0,4) | 0,0 (0,0) | 0,0 (0,0) | 1,1 (0,7) | 0,0 (0,0) | 0,0 (0,0) |
| kriegerisch, eilig | 0,0 (0,0) | 0,0 (0,4) | 0,0 (0,0) | 0,0 (0,0) | 1,1 (0,8) | 0,0 (0,0) | 0,0 (0,0) |
| kriegerisch, ruhig | 0,0 (0,0) | 0,0 (0,4) | 0,0 (0,0) | 0,0 (0,0) | 1,3 (0,6) | 0,0 (0,0) | 0,0 (0,0) |
| kriegerisch, nachts | 0,0 (0,0) | 0,0 (0,6) | 0,0 (0,0) | 0,0 (0,0) | 1,4 (0,7) | 0,0 (0,0) | 0,0 (0,0) |
| wehrlos, eilig | 0,0 (0,0) | 0,2 (0,7) | 0,0 (0,0) | 0,0 (0,0) | 1,7 (1,5) | 0,0 (0,0) | 0,0 (0,0) |
| wehrlos, ruhig | 0,0 (0,0) | 0,2 (1,2) | 0,0 (0,0) | 0,0 (0,0) | 3,1 (3,0) | 0,0 (0,0) | 0,0 (0,0) |
| wehrlos, nachts | 0,0 (0,0) | 0,2 (0,7) | 0,0 (0,0) | 0,0 (0,0) | 2,3 (2,2) | 0,0 (0,0) | 0,0 (0,0) |

Mittel je Wegstück, nur die Wegstücke 3 bis 7. »Steht« ist der Anteil der Zeit, in der das Tier rastet oder liegt. Bei den Vorräten steht, was gesammelt wurde, und in Klammern, wie sich das Lager verändert hat. Kraft, Gesundheit und Zorn (im Mittel) in Prozentpunkten, Vorsprung in Sekunden.

| Spielweise | Landschaft | Anteil | Minuten | steht | Holz | Stein | Nahrung | Kräuter | Kraft | Gesundheit | Vorsprung | Leute | Tote | Kämpfe | Zorn | Schütteln | endet hier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 37 % | 4,3 | 23 % | 37 (+6) | 2 (-2) | 88 (+8) | 1 (-1) | +0 | -1 | -47 | 0,4 | 0,6 | 1,2 | 3,7 | 0,0 | 0 % |
| sorgfältig | Felsenhöhen | 15 % | 2,4 | 16 % | 7 (-4) | 3 (+1) | 18 (-17) | 1 (-1) | -24 | -4 | -24 | 0,5 | 0,2 | 0,9 | 4,3 | 0,0 | 0 % |
| sorgfältig | Ruinen | 20 % | 2,9 | 16 % | 17 (+1) | 5 (+3) | 35 (+12) | 0 (+4) | +14 | -2 | -29 | 0,6 | 0,2 | 0,3 | 2,9 | 0,0 | 0 % |
| sorgfältig | Wüste | 29 % | 3,1 | 21 % | 7 (-3) | 6 (+5) | 44 (-12) | 1 (-1) | -12 | -2 | +14 | -0,1 | 0,5 | 2,5 | 1,9 | 0,0 | 1 % |
| Neuling | Weideland | 22 % | 4,5 | 28 % | 34 (+3) | 1 (-3) | 82 (+3) | 1 (+0) | +8 | -7 | -64 | 0,6 | 0,7 | 1,3 | 12,5 | 0,2 | 8 % |
| Neuling | Felsenhöhen | 22 % | 2,8 | 20 % | 9 (-3) | 4 (+2) | 33 (-15) | 1 (+0) | -17 | -13 | -41 | -0,0 | 0,5 | 0,9 | 11,2 | 0,3 | 5 % |
| Neuling | Ruinen | 24 % | 3,3 | 24 % | 17 (+1) | 4 (+3) | 48 (+5) | 0 (+5) | +15 | -11 | -52 | 0,2 | 0,3 | 0,9 | 7,7 | 0,2 | 8 % |
| Neuling | Wüste | 32 % | 3,3 | 24 % | 4 (-4) | 5 (+4) | 39 (-19) | 0 (+1) | -24 | -10 | -2 | -0,8 | 1,1 | 2,4 | 7,6 | 0,3 | 9 % |

Befehle je Minute auf denselben Wegstücken. Schläge sind Stomp, Horn Toss, Roar und Shake them off.

| Spielweise | Landschaft | Rast | Eile | Füttern | Kraulen | Schläge | Festhalten | Marken | Horn | Bauen | Straßenfeuer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 0,89 | 0,04 | 0,85 | 1,92 | 0,66 | 0,29 | 1,98 | 0,07 | 0,29 | 0,05 |
| sorgfältig | Felsenhöhen | 0,46 | 0,02 | 0,65 | 2,22 | 0,94 | 0,18 | 1,42 | 0,13 | 0,24 | 0,01 |
| sorgfältig | Ruinen | 0,67 | 0,01 | 0,50 | 1,85 | 0,36 | 0,37 | 1,05 | 0,00 | 0,29 | 0,02 |
| sorgfältig | Wüste | 1,33 | 0,60 | 1,02 | 1,84 | 1,54 | 0,18 | 1,81 | 0,22 | 0,21 | 0,00 |
| Neuling | Weideland | 0,57 | 0,01 | 0,57 | 1,46 | 0,69 | 0,16 | 1,91 | 0,08 | 0,32 | 0,02 |
| Neuling | Felsenhöhen | 0,32 | 0,01 | 0,70 | 1,88 | 0,71 | 0,18 | 1,46 | 0,10 | 0,18 | 0,01 |
| Neuling | Ruinen | 0,50 | 0,04 | 0,47 | 1,61 | 0,21 | 0,15 | 1,16 | 0,09 | 0,24 | 0,04 |
| Neuling | Wüste | 0,47 | 0,03 | 0,77 | 1,65 | 1,13 | 0,20 | 1,54 | 0,16 | 0,15 | 0,03 |

- **Weideland und Felsenhöhen**: 2 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Festhalten.
- **Weideland und Ruinen**: 3 von 10 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Schläge, Marken.
- **Weideland und Wüste**: 4 von 10 Werten unterscheiden sich um mindestens die Hälfte: Eile, Schläge, Festhalten, Horn.
- **Felsenhöhen und Ruinen**: 3 von 10 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Festhalten, Horn.
- **Felsenhöhen und Wüste**: 4 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Füttern, Schläge.
- **Ruinen und Wüste**: 7 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Füttern, Schläge, Festhalten, Marken, Horn.

Der Gabelungsversuch: Der sorgfältige Spieler reist, und an jeder Gabelung wird derselbe Stand mit jedem Weg 4 Mal zu Ende gespielt. »Punkte« und »Ankunft« (von 100) sagen, was der erste Weg im Mittel mehr brachte, »gut gewählt«, wie oft der Spieler den besseren nahm.

| Lage | Gabelungen | besser: die erste | die zweite | Punkte | Ankunft | gut gewählt |
| --- | --- | --- | --- | --- | --- | --- |
| **Weideland oder Felsenhöhen** | 58 | 66 % | 33 % | +118 | +5 | 68 % |
| **Weideland oder Ruinen** | 24 | 67 % | 33 % | +102 | +5 | 71 % |
| **Weideland oder Wüste** | 28 | 64 % | 36 % | +37 | +1 | 61 % |
| **Felsenhöhen oder Ruinen** | 114 | 37 % | 63 % | -54 | -3 | 56 % |
| **Felsenhöhen oder Wüste** | 79 | 41 % | 59 % | -39 | -2 | 56 % |
| **Ruinen oder Wüste** | 46 | 57 % | 43 % | +44 | +4 | 74 % |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 1,4 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 68 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 6,2 je Partie (81 % treffen), Horn Toss 3,5 je Partie (89 % treffen), Roar 2,0 je Partie (76 % treffen), Shake them off 1,2 je Partie (79 % treffen).
- **Der Pechkessel:** In 226 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 64 % davon wird gegossen und trifft im Mittel 2,1 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 0,8, Neuling 0,8, gierig 3,0, Raser 0,7, Baumeister 1,8, kriegerisch 0,5, roter Weg 0,8, Blutrausch 0,4, planlos 0,6.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (91 von 91), Crimson auf Wegstück 5 (90 von 91), zum Red Colossus auf Wegstück 7 (62 von 91).
- **Der Wurm** kommt in 539 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 10 von 86, Neuling 2 von 39, gierig 1 von 20, Raser 6 von 38, nur die Stadt 0 von 24, Baumeister 0 von 5, kriegerisch 1 von 62, roter Weg 16 von 85.

## Was vorgekommen ist

alle 27 Befehle, alle 15 Gebäude, 5 von 6 Ausbaustufen (nie: Lodge), alle 11 Angreifer, 20 von 21 Todesarten (nie: Shaken), alle 26 Begegnungen, 77 von 78 Antworten (nie: (WeighingHouse, 1)), 85 von 86 Ausgänge (nie: ScalesHerbs).
