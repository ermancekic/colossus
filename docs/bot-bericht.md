# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: sorgfältig 88, roter Weg 81, kriegerisch 74, Baumeister 51, Neuling 42, Raser 21, gierig 13, nur die Stadt 12, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 86 auf bis zu 1 (»füttert nie«). Am ehesten verzeiht das Spiel »nimmt immer den kurzen Weg«: 93 kommen an, mit 2,5 statt 3,1 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 95 % nach Minute 12 und nach im Mittel 16 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Ausbau | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 88 | 0 | 10 | 2 | 25,4 | 12 (12) | 2 (2) | 98 % | 16 | 1,2 | 7 | 0,2 + 0,7 |
| Neuling | 91 | 42 | 0 | 33 | 25 | 25,2 | 8 (6) | 7 (8) | 85 % | 12 | 0,6 | 6 | 1,3 + 1,2 |
| gierig | 91 | 13 | 0 | 81 | 5 | 24,0 | 12 (12) | 4 (5) | 94 % | 16 | 1,0 | 6 | 1,5 + 1,3 |
| Raser | 91 | 21 | 0 | 42 | 37 | 23,5 | 10 (5) | 2 (6) | 89 % | 15 | 0,1 | 7 | 0,5 + 0,6 |
| nur die Stadt | 91 | 12 | 0 | 47 | 41 | 23,2 | 8 (2) | 6 (10) | 88 % | 3 | 0,9 | 5 | 3,3 + 2,5 |
| Baumeister | 91 | 51 | 0 | 41 | 9 | 27,5 | 11 (11) | 4 (4) | 88 % | 18 | 2,6 | 6 | 0,4 + 0,7 |
| kriegerisch | 91 | 74 | 0 | 18 | 9 | 24,7 | 10 (9) | 2 (3) | 92 % | 16 | 0,9 | 9 | 0,5 + 0,7 |
| roter Weg | 91 | 81 | 60 | 11 | 8 | 25,2 | 7 (7) | 7 (7) | 48 % | 13 | 1,5 | 8 | 1,0 + 1,6 |
| Blutrausch | 91 | 0 | 0 | 97 | 3 | 9,8 | – (7) | – (4) | – | 10 | 0,0 | 1 | 4,6 + 3,9 |
| planlos | 91 | 0 | 0 | 7 | 93 | 9,8 | – (0) | – (6) | – | 2 | 0,5 | 1 | 0,6 + 0,5 |
| tut nichts | 91 | 0 | 0 | 76 | 24 | 10,2 | – (5) | – (1) | – | 3 | 0,0 | 1 | 5,1 + 3,5 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ▁  ▄  █  ▃  ·  ·  ·  ·  ·
                ·  ·  ·  ▂  ·  ·  ·  █  ▄  ▆  ▂  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ▁  ▂  █  ▄  ·  ·  ·  ·  ·
                ·  ▁  ·  ▁  ·  ▂  ▃  ▇  █  ▃  ▁  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ·  █  █  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▂  ▅  ▇  █  ▂  ·  ·  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ▂  █  ▄  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ▁  ▄  ▆  █  ▆  ▃  ·  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ▄  █  ▂  ·  ·  ·  ·  ·
                ·  ▁  ·  ·  ▁  ▄  ▆  █  █  ▂  ·  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  ▇  █  ▁  ·  ·  ·  ·
                ·  ·  ·  ▁  ·  ▁  ▁  ▃  ▃  █  ▁  ·  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ·  ▅  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▄  █  █  ▂  ·  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ·  ▄  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▂  ▃  █  ▂  ·  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  █  █  ▄  ▁  ▁  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  █  ▇  ▄  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  ▁  █  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 3,0 | erschlagen 32 %, geblieben 15 %, verhungert 14 %, fortgegangen 9 %, erschossen 5 % |
| Neuling | 7,8 | geblieben 45 %, erschlagen 22 %, verhungert 9 %, Fieber 8 %, Wurm 8 % |
| gierig | 6,0 | erschlagen 28 %, verhungert 21 %, geblieben 17 %, erfroren 16 %, Fieber 8 % |
| Raser | 6,5 | erschlagen 52 %, erfroren 12 %, verhungert 11 %, geblieben 10 %, Fieber 4 % |
| nur die Stadt | 10,4 | geblieben 35 %, erschlagen 33 %, erfroren 17 %, erschossen 5 %, fortgegangen 3 % |
| Baumeister | 5,8 | geblieben 33 %, erschlagen 33 %, erfroren 12 %, Wurm 7 %, erschossen 5 % |
| kriegerisch | 3,9 | erschlagen 47 %, verhungert 33 %, geblieben 4 %, erschossen 3 %, fortgegangen 3 % |
| roter Weg | 7,5 | geopfert 59 %, erschlagen 18 %, verschlungen 5 %, geblieben 4 %, Fieber 3 % |
| Blutrausch | 4,8 | geopfert 86 %, erschlagen 4 %, verhungert 3 %, allein gegangen 2 %, verschlungen 1 % |
| planlos | 6,1 | verhungert 72 %, erfroren 7 %, geblieben 7 %, erschlagen 6 %, fortgegangen 3 % |
| tut nichts | 2,5 | geblieben 46 %, erschlagen 24 %, gestürzt 15 %, verhungert 9 %, fortgegangen 3 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 86 % | 25,4 | 11,2 | 3,1 | 81 % | 0,2 |
| rastet nie | 72 % | 24,4 | 10,1 | 3,5 | 61 % | 0,4 |
| füttert nie | 1 % | 14,3 | 12,2 | 0,6 | 0 % | 0,4 |
| eilt immer | 36 % | 25,2 | 7,3 | 4,2 | 35 % | 0,4 |
| achtet nicht auf die Balance | 39 % | 25,9 | 9,1 | 4,5 | 38 % | 0,8 |
| baut keine Verteidigung | 71 % | 25,2 | 7,8 | 7,6 | 80 % | 0,2 |
| verzichtet auf den Pechkessel | 87 % | 25,4 | 11,3 | 3,1 | 81 % | 0,2 |
| ruft nie jemanden zurück | 87 % | 24,9 | 10,9 | 3,4 | 82 % | 0,2 |
| geht durch jede Nacht | 85 % | 25,3 | 10,9 | 3,1 | 80 % | 0,2 |
| achtet nicht aufs Wetter | 85 % | 25,2 | 11,0 | 3,2 | 79 % | 0,2 |
| achtet nicht auf die Hitze | 72 % | 25,5 | 9,8 | 4,0 | 70 % | 0,3 |
| hält am Waldrand niemanden fest | 77 % | 24,8 | 7,4 | 7,4 | 89 % | 0,1 |
| geht schwer in jede Tiefe | 87 % | 25,2 | 11,2 | 3,1 | 82 % | 0,2 |
| nimmt immer den kurzen Weg | 93 % | 23,9 | 10,9 | 2,5 | 84 % | 0,1 |
| tut nichts gegen das Fieber | 79 % | 25,2 | 10,5 | 4,5 | 76 % | 0,2 |
| opfert ein Mal am Blutaltar | 91 % | 24,8 | 9,3 | 4,2 | 85 % | 0,1 |

## Landschaften

Der sorgfältige Spieler mit einer festen Regel für jede Gabelung, in denselben Welten.

| Er wählt den Weg … | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nach Lage | 100 | 86 % | 25,0 | 11,2 | 3,1 | 81 % | 1438 |
| immer Weideland | 100 | 87 % | 25,1 | 11,2 | 3,0 | 81 % | 1441 |
| immer Felsenhöhen | 100 | 90 % | 24,5 | 10,8 | 3,1 | 84 % | 1439 |
| immer Ruinen | 100 | 86 % | 25,2 | 11,3 | 2,9 | 80 % | 1423 |
| immer Wüste | 100 | 90 % | 25,2 | 11,3 | 3,0 | 83 % | 1486 |
| immer Pilzwald | 100 | 81 % | 25,6 | 11,5 | 3,0 | 78 % | 1427 |
| immer Meer | 100 | 90 % | 25,4 | 10,4 | 2,5 | 84 % | 1412 |
| nie Weideland | 100 | 95 % | 24,1 | 10,3 | 2,6 | 85 % | 1446 |
| nie Felsenhöhen | 100 | 94 % | 26,5 | 11,4 | 3,1 | 89 % | 1518 |
| nie Ruinen | 100 | 84 % | 26,2 | 10,4 | 3,2 | 80 % | 1369 |
| nie Wüste | 100 | 91 % | 25,2 | 11,2 | 2,6 | 82 % | 1406 |
| nie Pilzwald | 100 | 87 % | 25,1 | 10,5 | 3,0 | 83 % | 1390 |
| nie Meer | 100 | 87 % | 24,9 | 11,3 | 3,0 | 82 % | 1446 |
| viele Landschaften | 100 | 95 % | 25,1 | 11,1 | 2,5 | 86 % | 1493 |

Immer durch die Ruinen, sooft es geht: Leise heißt gehen, stehen und lauschen, spät erst dann stillstehen, wenn sie zwischen uns sind, laut heißt weitergehen und kämpfen, bis niemand mehr zu wecken ist.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 100 | 86 % | 25,2 | 11,3 | 2,9 | 80 % | 1423 |
| sorgfältig, spät | 100 | 81 % | 25,2 | 10,1 | 4,0 | 74 % | 1371 |
| sorgfältig, laut | 100 | 77 % | 24,2 | 7,7 | 6,0 | 81 % | 1239 |
| kriegerisch, leise | 100 | 64 % | 24,6 | 10,2 | 2,8 | 59 % | 1207 |
| kriegerisch, spät | 100 | 57 % | 24,2 | 9,8 | 3,4 | 50 % | 1150 |
| kriegerisch, laut | 100 | 70 % | 24,3 | 8,8 | 4,2 | 59 % | 1176 |
| wehrlos, leise | 100 | 72 % | 24,5 | 8,6 | 6,6 | 83 % | 1208 |
| wehrlos, spät | 100 | 70 % | 24,3 | 8,3 | 7,2 | 80 % | 1222 |
| wehrlos, laut | 100 | 25 % | 19,3 | 1,9 | 12,1 | 91 % | 558 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, Tote, wie oft jemand schwer verwundet zusammenbrach, der Mut im Mittel, dazu wie viele Schlafwandler kamen und wie viele davon geweckt wurden, wie oft eine Gruppe aufstand, wie viele Gruppen dann im Mittel kamen und wie oft die Stadt am Ende leer war.

| Spielweise | Minuten | steht | Vorsprung | Tote | schwer verwundet | Mut | Schlafwandler | geweckt | aufgewacht | Gruppen | leer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 3,1 | 19 % | -36 | 0,3 | 0,2 | 76 % | 0,7 | 14 % | 1 % | 2,0 | 0 % |
| sorgfältig, spät | 3,0 | 27 % | -42 | 0,3 | 0,1 | 74 % | 2,1 | 82 % | 55 % | 1,2 | 0 % |
| sorgfältig, laut | 2,6 | 19 % | -19 | 1,2 | 3,7 | 72 % | 0,5 | 83 % | 97 % | 2,7 | 84 % |
| kriegerisch, leise | 3,2 | 20 % | -43 | 0,4 | 0,2 | 74 % | 0,7 | 12 % | 0 % | 0,0 | 0 % |
| kriegerisch, spät | 3,1 | 28 % | -49 | 0,4 | 0,0 | 73 % | 2,1 | 80 % | 49 % | 1,1 | 0 % |
| kriegerisch, laut | 2,7 | 20 % | -23 | 0,5 | 1,7 | 72 % | 0,6 | 90 % | 95 % | 2,6 | 85 % |
| wehrlos, leise | 3,3 | 21 % | -44 | 0,4 | 0,2 | 76 % | 0,8 | 14 % | 0 % | 0,0 | 0 % |
| wehrlos, spät | 3,1 | 29 % | -46 | 0,2 | 0,1 | 74 % | 2,2 | 82 % | 73 % | 1,2 | 0 % |
| wehrlos, laut | 2,2 | 15 % | -5 | 5,1 | 8,3 | 66 % | 0,6 | 92 % | 99 % | 2,5 | 29 % |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,2) | 0,7 (0,4) | 0,2 (0,0) | 0,5 (0,0) |
| sorgfältig, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,0) | 0,3 (0,1) | 1,2 (0,5) | 0,5 (0,3) |
| sorgfältig, laut | 0,0 (2,7) | 0,0 (1,4) | 0,0 (1,1) | 0,7 (3,1) | 1,5 (4,9) | 4,3 (7,6) | 5,5 (11,1) |
| kriegerisch, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,6 (0,2) | 0,5 (0,3) | 0,0 (0,2) | 0,6 (0,1) |
| kriegerisch, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,0) | 1,1 (0,0) | 0,2 (0,1) | 0,7 (0,3) |
| kriegerisch, laut | 0,0 (0,5) | 0,0 (0,4) | 0,0 (0,5) | 0,3 (0,8) | 0,9 (3,5) | 1,7 (4,1) | 2,1 (6,5) |
| wehrlos, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,4 (0,3) | 0,5 (0,4) | 0,5 (0,1) | 0,3 (0,0) |
| wehrlos, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,1) | 0,5 (0,0) | 0,1 (0,0) | 0,2 (0,1) |
| wehrlos, laut | 0,0 (5,4) | 0,0 (8,0) | 0,1 (5,0) | 5,7 (8,0) | 7,2 (8,6) | 8,1 (11,0) | 6,7 (10,4) |

Immer durch die Wüste, sooft es geht: Eilig heißt von Schatten zu Schatten laufen und nie halten, solange das Tier rennen kann, ruhig in jedem Schatten rasten, auch neben den Hügeln, nachts im freien Schatten auf den Abend warten und durchgehen.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 100 | 81 % | 25,0 | 10,1 | 3,7 | 77 % | 1359 |
| sorgfältig, ruhig | 100 | 77 % | 25,7 | 10,3 | 3,4 | 77 % | 1344 |
| sorgfältig, nachts | 100 | 89 % | 25,2 | 10,3 | 3,6 | 84 % | 1438 |
| kriegerisch, eilig | 100 | 71 % | 23,7 | 7,8 | 5,0 | 66 % | 1159 |
| kriegerisch, ruhig | 100 | 68 % | 24,6 | 9,0 | 3,6 | 59 % | 1199 |
| kriegerisch, nachts | 100 | 66 % | 24,0 | 8,4 | 4,0 | 60 % | 1150 |
| wehrlos, eilig | 100 | 70 % | 24,2 | 8,3 | 6,5 | 78 % | 1190 |
| wehrlos, ruhig | 100 | 65 % | 24,6 | 7,1 | 8,0 | 77 % | 1090 |
| wehrlos, nachts | 100 | 65 % | 24,2 | 7,3 | 7,8 | 80 % | 1113 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, wie sich Nahrung und Kraft verändert haben, die größte Hitze, wie viele umfielen, wie oft sich das Tier hinlegte, wie viele Dry aufstanden, was sie tranken, Tote und wie oft jemand schwer verwundet zusammenbrach.

| Spielweise | Minuten | steht | Vorsprung | Nahrung | Kraft | Hitze | umgefallen | hingelegt | aufgestanden | getrunken | Tote | schwer verwundet |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 3,1 | 24 % | +12 | -16 | -16 | 55 % | 0,4 | 0,1 | 14,2 | 0,4 | 0,7 | 0,8 |
| sorgfältig, ruhig | 3,8 | 31 % | -23 | -9 | +3 | 41 % | 0,0 | 0,0 | 13,8 | 0,6 | 0,7 | 0,7 |
| sorgfältig, nachts | 3,4 | 26 % | -3 | -14 | -1 | 44 % | 0,1 | 0,0 | 15,4 | 1,0 | 0,7 | 0,7 |
| kriegerisch, eilig | 3,1 | 22 % | +16 | -12 | -13 | 53 % | 0,3 | 0,0 | 14,3 | 0,1 | 0,7 | 0,6 |
| kriegerisch, ruhig | 3,7 | 30 % | -21 | -8 | +7 | 42 % | 0,0 | 0,0 | 13,1 | 0,1 | 0,5 | 0,5 |
| kriegerisch, nachts | 3,4 | 25 % | -3 | -11 | 0 | 44 % | 0,0 | 0,0 | 15,1 | 0,9 | 0,4 | 0,6 |
| wehrlos, eilig | 3,1 | 23 % | +11 | -21 | -21 | 55 % | 0,4 | 0,1 | 14,0 | 2,7 | 1,4 | 1,7 |
| wehrlos, ruhig | 3,7 | 32 % | -25 | -16 | 0 | 42 % | 0,0 | 0,0 | 12,9 | 4,1 | 2,0 | 2,5 |
| wehrlos, nachts | 3,4 | 27 % | -10 | -19 | -5 | 48 % | 0,2 | 0,0 | 14,7 | 3,9 | 1,9 | 2,4 |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, eilig | 0,0 (0,0) | 0,1 (0,6) | 0,4 (0,2) | 0,4 (0,4) | 1,3 (1,0) | 1,6 (1,6) | 1,4 (1,4) |
| sorgfältig, ruhig | 0,0 (0,0) | 0,1 (0,6) | 0,3 (0,3) | 0,8 (0,4) | 1,0 (0,6) | 2,1 (1,6) | 2,6 (2,1) |
| sorgfältig, nachts | 0,0 (0,0) | 0,1 (0,5) | 0,5 (0,4) | 0,8 (0,9) | 0,9 (0,7) | 1,9 (1,5) | 1,8 (1,8) |
| kriegerisch, eilig | 0,0 (0,0) | 0,0 (0,5) | 0,5 (0,5) | 0,3 (0,1) | 1,6 (0,8) | 1,2 (1,0) | 0,6 (0,4) |
| kriegerisch, ruhig | 0,0 (0,0) | 0,0 (0,5) | 0,3 (0,2) | 0,6 (0,9) | 0,7 (0,6) | 1,2 (0,8) | 1,5 (1,1) |
| kriegerisch, nachts | 0,0 (0,0) | 0,0 (0,7) | 0,5 (0,3) | 0,4 (0,6) | 0,7 (0,5) | 0,9 (0,8) | 1,3 (1,1) |
| wehrlos, eilig | 0,0 (0,0) | 0,3 (1,1) | 1,3 (1,5) | 1,3 (1,6) | 2,0 (2,1) | 3,3 (2,9) | 0,5 (0,8) |
| wehrlos, ruhig | 0,0 (0,0) | 0,3 (1,7) | 0,5 (0,6) | 3,9 (3,9) | 3,4 (3,4) | 4,5 (4,5) | 3,9 (3,8) |
| wehrlos, nachts | 0,0 (0,0) | 0,2 (1,1) | 1,2 (1,7) | 2,7 (2,7) | 3,3 (3,5) | 4,0 (4,1) | 3,3 (4,1) |

Mittel je Wegstück, nur die Wegstücke 3 bis 7. »Steht« ist der Anteil der Zeit, in der das Tier rastet oder liegt. Bei den Vorräten steht, was gesammelt wurde, und in Klammern, wie sich das Lager verändert hat. Kraft, Gesundheit und Zorn (im Mittel) in Prozentpunkten, Vorsprung in Sekunden.

| Spielweise | Landschaft | Anteil | Minuten | steht | Holz | Stein | Nahrung | Kräuter | Kraft | Gesundheit | Vorsprung | Leute | Tote | Kämpfe | Zorn | Schütteln | endet hier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 25 % | 4,3 | 25 % | 40 (+8) | 1 (-2) | 80 (+6) | 1 (-1) | +2 | -3 | -53 | 0,4 | 0,8 | 1,2 | 4,8 | 0,1 | 4 % |
| sorgfältig | Felsenhöhen | 16 % | 2,7 | 21 % | 7 (-4) | 4 (+2) | 21 (-16) | 2 (+1) | -11 | -4 | -35 | 0,3 | 0,2 | 1,0 | 3,7 | 0,0 | 0 % |
| sorgfältig | Ruinen | 19 % | 3,0 | 17 % | 19 (+2) | 7 (+4) | 33 (+2) | 0 (+5) | +16 | -2 | -32 | 0,7 | 0,1 | 0,4 | 2,9 | 0,0 | 0 % |
| sorgfältig | Wüste | 23 % | 3,3 | 25 % | 6 (-1) | 6 (+4) | 51 (-11) | 1 (-1) | -4 | -2 | +1 | -0,2 | 0,5 | 2,5 | 2,3 | 0,0 | 1 % |
| sorgfältig | Pilzwald | 16 % | 3,2 | 12 % | 21 (-1) | 2 (-1) | 95 (+18) | 1 (-3) | -29 | -1 | -11 | 0,1 | 0,5 | 0,8 | 2,4 | 0,0 | 0 % |
| sorgfältig | Meer | 2 % | 3,8 | 21 % | 15 (0) | 0 (+1) | 112 (+7) | 0 (-6) | +1 | 0 | -27 | 0,3 | 0,0 | 1,3 | 1,2 | 0,0 | 0 % |
| Neuling | Weideland | 15 % | 4,2 | 25 % | 31 (+1) | 1 (-2) | 72 (-2) | 1 (+0) | +7 | -5 | -49 | 0,8 | 0,4 | 1,0 | 7,2 | 0,1 | 6 % |
| Neuling | Felsenhöhen | 16 % | 2,8 | 19 % | 6 (-2) | 4 (+4) | 25 (-14) | 1 (+1) | -12 | -10 | -40 | -0,1 | 0,8 | 1,0 | 10,7 | 0,2 | 4 % |
| Neuling | Ruinen | 17 % | 3,3 | 22 % | 18 (+2) | 5 (+3) | 37 (-5) | 0 (+4) | +14 | -11 | -51 | 0,2 | 0,9 | 0,8 | 9,2 | 0,3 | 10 % |
| Neuling | Wüste | 19 % | 3,5 | 27 % | 3 (-1) | 4 (+3) | 32 (-20) | 0 (+0) | -18 | -11 | -16 | -0,9 | 1,3 | 2,6 | 10,2 | 0,3 | 12 % |
| Neuling | Pilzwald | 15 % | 3,4 | 16 % | 24 (+1) | 2 (-1) | 69 (+5) | 1 (-1) | -15 | -6 | -29 | -2,7 | 3,3 | 0,7 | 9,5 | 0,1 | 4 % |
| Neuling | Meer | 18 % | 3,8 | 18 % | 9 (-6) | 0 (-6) | 69 (-18) | 3 (-4) | -1 | -3 | -31 | 0,1 | 0,2 | 1,1 | 3,1 | 0,1 | 4 % |

Befehle je Minute auf denselben Wegstücken. Schläge sind Stomp, Horn Toss, Roar und Shake them off.

| Spielweise | Landschaft | Rast | Eile | Füttern | Kraulen | Schläge | Festhalten | Marken | Horn | Bauen | Straßenfeuer | Kappen |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 0,97 | 0,02 | 0,72 | 1,91 | 0,60 | 0,26 | 1,96 | 0,08 | 0,32 | 0,05 | 0,00 |
| sorgfältig | Felsenhöhen | 0,56 | 0,02 | 0,62 | 2,12 | 0,83 | 0,26 | 1,28 | 0,13 | 0,15 | 0,03 | 0,00 |
| sorgfältig | Ruinen | 0,67 | 0,02 | 0,64 | 1,89 | 0,38 | 0,37 | 1,33 | 0,00 | 0,28 | 0,02 | 0,00 |
| sorgfältig | Wüste | 1,34 | 0,51 | 1,04 | 1,85 | 1,53 | 0,16 | 1,72 | 0,25 | 0,18 | 0,01 | 0,00 |
| sorgfältig | Pilzwald | 0,65 | 0,00 | 1,32 | 1,88 | 0,86 | 1,38 | 1,62 | 0,06 | 0,34 | 0,02 | 2,49 |
| sorgfältig | Meer | 0,87 | 0,00 | 1,09 | 1,39 | 0,71 | 0,23 | 3,20 | 0,00 | 0,23 | 0,00 | 0,00 |
| Neuling | Weideland | 0,50 | 0,03 | 0,56 | 1,09 | 0,57 | 0,13 | 2,33 | 0,04 | 0,35 | 0,02 | 0,00 |
| Neuling | Felsenhöhen | 0,32 | 0,01 | 0,61 | 1,75 | 0,80 | 0,20 | 1,66 | 0,16 | 0,11 | 0,04 | 0,00 |
| Neuling | Ruinen | 0,49 | 0,03 | 0,52 | 1,56 | 0,31 | 0,16 | 1,71 | 0,13 | 0,25 | 0,04 | 0,00 |
| Neuling | Wüste | 0,59 | 0,05 | 0,74 | 1,95 | 1,09 | 0,21 | 1,65 | 0,18 | 0,10 | 0,03 | 0,00 |
| Neuling | Pilzwald | 0,30 | 0,00 | 0,93 | 1,37 | 0,76 | 0,35 | 1,40 | 0,06 | 0,33 | 0,01 | 0,00 |
| Neuling | Meer | 0,43 | 0,00 | 0,95 | 0,87 | 0,72 | 0,26 | 3,06 | 0,03 | 0,11 | 0,01 | 0,00 |

- **Weideland und Felsenhöhen**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Marken, Bauen.
- **Weideland und Ruinen**: 1 von 11 Werten unterscheiden sich um mindestens die Hälfte: Schläge.
- **Weideland und Wüste**: 5 von 11 Werten unterscheiden sich um mindestens die Hälfte: Eile, Schläge, Festhalten, Horn, Bauen.
- **Weideland und Pilzwald**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Festhalten, Kappen.
- **Weideland und Meer**: 2 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Marken.
- **Felsenhöhen und Ruinen**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Horn, Bauen.
- **Felsenhöhen und Wüste**: 6 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Füttern, Schläge, Festhalten, Horn.
- **Felsenhöhen und Pilzwald**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Festhalten, Bauen, Kappen.
- **Felsenhöhen und Meer**: 5 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Füttern, Kraulen, Marken, Horn.
- **Ruinen und Wüste**: 7 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Füttern, Schläge, Festhalten, Horn, Bauen.
- **Ruinen und Pilzwald**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Schläge, Festhalten, Kappen.
- **Ruinen und Meer**: 4 von 11 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Schläge, Festhalten, Marken.
- **Wüste und Pilzwald**: 7 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Schläge, Festhalten, Horn, Bauen, Kappen.
- **Wüste und Meer**: 5 von 11 Werten unterscheiden sich um mindestens die Hälfte: Rast, Eile, Schläge, Marken, Horn.
- **Pilzwald und Meer**: 3 von 11 Werten unterscheiden sich um mindestens die Hälfte: Festhalten, Marken, Kappen.

Der Gabelungsversuch: Der sorgfältige Spieler reist, und an jeder Gabelung wird derselbe Stand mit jedem Weg 4 Mal zu Ende gespielt. »Punkte« und »Ankunft« (von 100) sagen, was der erste Weg im Mittel mehr brachte, »gut gewählt«, wie oft der Spieler den besseren nahm.

| Lage | Gabelungen | besser: die erste | die zweite | Punkte | Ankunft | gut gewählt |
| --- | --- | --- | --- | --- | --- | --- |
| **Weideland oder Felsenhöhen** | 15 | 53 % | 47 % | +76 | +3 | 60 % |
| **Weideland oder Ruinen** | 8 | 38 % | 63 % | -15 | 0 | 25 % |
| **Weideland oder Wüste** | 13 | 77 % | 23 % | +86 | +4 | 69 % |
| **Weideland oder Pilzwald** | 23 | 39 % | 61 % | -101 | -2 | 35 % |
| **Weideland oder Meer** | 21 | 57 % | 43 % | +22 | -5 | 57 % |
| **Felsenhöhen oder Ruinen** | 31 | 42 % | 58 % | +14 | +2 | 58 % |
| **Felsenhöhen oder Wüste** | 18 | 33 % | 67 % | -143 | -8 | 56 % |
| **Felsenhöhen oder Pilzwald** | 24 | 46 % | 54 % | +7 | +2 | 46 % |
| **Felsenhöhen oder Meer** | 32 | 44 % | 56 % | -92 | -12 | 47 % |
| **Ruinen oder Wüste** | 10 | 50 % | 50 % | +49 | 0 | 80 % |
| **Ruinen oder Pilzwald** | 39 | 46 % | 54 % | -64 | -3 | 41 % |
| **Ruinen oder Meer** | 23 | 43 % | 57 % | +2 | -4 | 43 % |
| **Wüste oder Pilzwald** | 18 | 39 % | 61 % | +6 | 0 | 39 % |
| **Wüste oder Meer** | 32 | 34 % | 66 % | -83 | -7 | 34 % |
| **Pilzwald oder Meer** | 40 | 50 % | 50 % | -80 | -13 | 50 % |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 1,2 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 60 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 6,5 je Partie (80 % treffen), Horn Toss 3,9 je Partie (90 % treffen), Roar 1,7 je Partie (72 % treffen), Shake them off 1,0 je Partie (73 % treffen).
- **Der Pechkessel:** In 252 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 68 % davon wird gegossen und trifft im Mittel 2,3 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 1,0, Neuling 0,9, gierig 3,0, Raser 1,8, Baumeister 1,5, kriegerisch 0,7, roter Weg 1,2, Blutrausch 0,5, planlos 0,6.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (90 von 91), Crimson auf Wegstück 4 (87 von 91), zum Red Colossus auf Wegstück 7 (66 von 91).
- **Der Wurm** kommt in 555 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 22 von 80, Neuling 10 von 38, gierig 1 von 12, Raser 0 von 19, nur die Stadt 3 von 11, Baumeister 5 von 46, kriegerisch 9 von 67, roter Weg 10 von 74.

## Was vorgekommen ist

28 von 29 Befehle (nie: LetGrow), alle 15 Gebäude, 6 von 7 Ausbaustufen (nie: Lodge), alle 14 Angreifer, 21 von 23 Todesarten (nie: Shaken, LeftBehind), alle 34 Begegnungen, 99 von 102 Antworten (nie: (BellRope, 0), (EverythingTheyHad, 1), (ItPasses, 2)), 112 von 115 Ausgänge (nie: BellRung, DuneFetched, SunkGiven).
