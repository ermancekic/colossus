# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: sorgfältig 92, roter Weg 92, kriegerisch 81, Raser 35, Neuling 32, gierig 27, nur die Stadt 27, Baumeister 3, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 93 auf bis zu 3 (»füttert nie«). Am ehesten verzeiht das Spiel »opfert ein Mal am Blutaltar«: 94 kommen an, mit 2,6 statt 1,4 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 99 % nach Minute 12 und nach im Mittel 12 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 92 | 0 | 8 | 0 | 25,4 | 14 (13) | 1 (1) | 99 % | 17 | 5 | 0,2 + 0,8 |
| Neuling | 91 | 32 | 0 | 64 | 4 | 24,0 | 10 (11) | 1 (1) | 88 % | 13 | 5 | 1,8 + 1,4 |
| gierig | 91 | 27 | 0 | 71 | 1 | 26,3 | 15 (14) | 1 (4) | 88 % | 16 | 5 | 1,4 + 1,1 |
| Raser | 91 | 35 | 0 | 43 | 22 | 25,1 | 9 (8) | 2 (4) | 90 % | 15 | 6 | 0,4 + 0,7 |
| nur die Stadt | 91 | 27 | 0 | 57 | 15 | 24,6 | 10 (7) | 2 (6) | 91 % | 7 | 5 | 3,0 + 2,0 |
| Baumeister | 91 | 3 | 0 | 92 | 4 | 21,4 | 11 (13) | 8 (2) | 73 % | 18 | 4 | 1,6 + 1,2 |
| kriegerisch | 91 | 81 | 0 | 13 | 5 | 24,7 | 10 (10) | 1 (2) | 96 % | 16 | 8 | 0,3 + 0,7 |
| roter Weg | 91 | 92 | 65 | 5 | 2 | 24,9 | 8 (8) | 5 (5) | 51 % | 14 | 7 | 0,7 + 1,2 |
| Blutrausch | 91 | 0 | 0 | 85 | 15 | 10,2 | – (8) | – (5) | – | 9 | 2 | 4,9 + 3,9 |
| planlos | 91 | 0 | 0 | 5 | 95 | 9,0 | – (0) | – (6) | – | 2 | 1 | 0,5 + 0,4 |
| tut nichts | 91 | 0 | 0 | 18 | 82 | 12,5 | – (0) | – (6) | – | 2 | 2 | 6,0 + 4,3 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ·  ▂  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ·  ▃  █  █  ·  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ·  ▅  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ·  ·  ▅  █  ▇  ▃  ▁  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ▁  ▇  █  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▄  █  █  ▆  ·  ·  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ▁  █  ▃  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ·  ▂  ▃  █  █  ▆  ·  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ▄  █  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▂  █  █  ▂  ·  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  ▄  █  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▂  ▇  █  ▂  ▁  ·  ·  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ·  ▄  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▄  █  ▆  ▃  ·  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ▁  ▅  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ·  █  █  ▃  ·  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  ▆  █  ▄  ▂  ▁  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  █  ▇  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ▄  █  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 1,5 | verhungert 26 %, fortgegangen 25 %, Wurm 12 %, erschossen 9 %, erschlagen 7 % |
| Neuling | 2,5 | erschlagen 42 %, Wurm 13 %, erschossen 12 %, verhungert 11 %, erfroren 10 % |
| gierig | 4,7 | verhungert 41 %, erfroren 28 %, fortgegangen 12 %, erschlagen 9 %, erschossen 5 % |
| Raser | 5,7 | erschlagen 59 %, erfroren 20 %, verhungert 6 %, erschossen 5 %, Wurm 4 % |
| nur die Stadt | 6,7 | erfroren 38 %, erschlagen 37 %, fortgegangen 8 %, erschossen 6 %, Wurm 4 % |
| Baumeister | 4,4 | erschlagen 46 %, erfroren 32 %, verhungert 8 %, fortgegangen 5 %, erschossen 4 % |
| kriegerisch | 3,1 | erschlagen 38 %, verhungert 35 %, fortgegangen 10 %, Verrat 6 %, Wurm 5 % |
| roter Weg | 5,7 | geopfert 71 %, fortgegangen 6 %, erschlagen 6 %, verschlungen 5 %, Wurm 4 % |
| Blutrausch | 5,8 | geopfert 72 %, erschlagen 19 %, verhungert 4 %, fortgegangen 2 %, verschlungen 1 % |
| planlos | 5,9 | verhungert 84 %, erschlagen 7 %, erfroren 3 %, fortgegangen 2 %, geopfert 2 % |
| tut nichts | 5,6 | erschlagen 57 %, verhungert 34 %, gestürzt 3 %, erschossen 3 %, fortgegangen 2 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 93 % | 25,3 | 12,9 | 1,4 | 88 % | 0,1 |
| rastet nie | 67 % | 25,1 | 11,8 | 2,5 | 49 % | 0,7 |
| füttert nie | 3 % | 16,0 | 13,7 | 0,3 | 2 % | 0,6 |
| eilt immer | 37 % | 26,0 | 8,8 | 4,0 | 33 % | 0,6 |
| achtet nicht auf die Balance | 51 % | 26,3 | 10,8 | 3,8 | 45 % | 0,6 |
| baut keine Verteidigung | 85 % | 24,9 | 10,6 | 5,4 | 87 % | 0,1 |
| verzichtet auf den Pechkessel | 93 % | 25,2 | 12,9 | 1,4 | 88 % | 0,1 |
| ruft nie jemanden zurück | 91 % | 25,3 | 12,6 | 1,9 | 86 % | 0,1 |
| nimmt immer den kurzen Weg | 57 % | 21,1 | 8,6 | 4,2 | 44 % | 0,6 |
| opfert ein Mal am Blutaltar | 94 % | 24,8 | 10,7 | 2,6 | 91 % | 0,1 |

## Landschaften

Der sorgfältige Spieler mit einer festen Regel für jede Gabelung, in denselben Welten.

| Er wählt den Weg … | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nach Lage | 100 | 93 % | 25,4 | 12,9 | 1,4 | 88 % | 1544 |
| immer Weideland | 100 | 94 % | 25,6 | 12,8 | 1,6 | 89 % | 1554 |
| immer Felsenhöhen | 100 | 80 % | 24,7 | 11,6 | 2,5 | 69 % | 1341 |
| immer Ruinen | 100 | 92 % | 25,9 | 13,4 | 1,4 | 89 % | 1563 |
| nie Weideland | 100 | 55 % | 20,7 | 8,7 | 3,8 | 37 % | 983 |
| nie Felsenhöhen | 100 | 94 % | 26,3 | 13,4 | 1,4 | 91 % | 1575 |
| nie Ruinen | 100 | 78 % | 25,6 | 11,8 | 2,5 | 69 % | 1352 |
| viele Landschaften | 100 | 89 % | 24,7 | 11,8 | 2,3 | 86 % | 1454 |

Immer durch die Ruinen, sooft es geht: Leise heißt gehen, stehen und lauschen, spät erst dann stillstehen, wenn sie zwischen uns sind, laut heißt weitergehen und kämpfen, bis niemand mehr zu wecken ist.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 100 | 92 % | 25,9 | 13,4 | 1,4 | 89 % | 1563 |
| sorgfältig, spät | 100 | 90 % | 25,5 | 12,5 | 2,0 | 87 % | 1545 |
| sorgfältig, laut | 100 | 91 % | 24,6 | 9,4 | 6,1 | 95 % | 1443 |
| kriegerisch, leise | 100 | 76 % | 25,7 | 11,3 | 2,2 | 71 % | 1310 |
| kriegerisch, spät | 100 | 66 % | 25,0 | 9,8 | 3,5 | 62 % | 1202 |
| kriegerisch, laut | 100 | 83 % | 25,1 | 9,5 | 3,8 | 79 % | 1339 |
| wehrlos, leise | 100 | 85 % | 25,2 | 11,4 | 4,8 | 87 % | 1435 |
| wehrlos, spät | 100 | 80 % | 24,9 | 11,1 | 4,8 | 86 % | 1418 |
| wehrlos, laut | 100 | 22 % | 19,8 | 1,6 | 15,2 | 95 % | 525 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, Tote, wie oft jemand schwer verwundet zusammenbrach, der Mut im Mittel, dazu wie viele Schlafwandler kamen und wie viele davon geweckt wurden, wie oft eine Gruppe aufstand, wie viele Gruppen dann im Mittel kamen und wie oft die Stadt am Ende leer war.

| Spielweise | Minuten | steht | Vorsprung | Tote | schwer verwundet | Mut | Schlafwandler | geweckt | aufgewacht | Gruppen | leer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 3,0 | 20 % | -38 | 0,1 | 0,0 | 76 % | 0,9 | 10 % | 2 % | 1,7 | 0 % |
| sorgfältig, spät | 2,9 | 26 % | -36 | 0,2 | 0,0 | 74 % | 2,2 | 87 % | 67 % | 1,2 | 0 % |
| sorgfältig, laut | 2,7 | 24 % | -24 | 0,5 | 2,4 | 71 % | 0,5 | 92 % | 99 % | 2,5 | 93 % |
| kriegerisch, leise | 2,9 | 17 % | -32 | 0,2 | 0,1 | 73 % | 0,8 | 12 % | 1 % | 2,0 | 0 % |
| kriegerisch, spät | 2,9 | 25 % | -35 | 0,3 | 0,0 | 70 % | 2,1 | 86 % | 63 % | 1,2 | 0 % |
| kriegerisch, laut | 2,7 | 23 % | -23 | 0,2 | 0,7 | 70 % | 0,6 | 97 % | 99 % | 2,4 | 98 % |
| wehrlos, leise | 3,0 | 21 % | -36 | 0,1 | 0,1 | 77 % | 0,8 | 8 % | 1 % | 2,0 | 0 % |
| wehrlos, spät | 2,9 | 27 % | -38 | 0,1 | 0,1 | 74 % | 2,3 | 86 % | 77 % | 1,3 | 0 % |
| wehrlos, laut | 2,3 | 18 % | -10 | 4,4 | 7,4 | 66 % | 0,5 | 94 % | 100 % | 2,3 | 47 % |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,1) | 0,0 (0,0) | 0,2 (0,2) |
| sorgfältig, spät | 0,0 (0,0) | 0,0 (0,0) | 0,1 (0,0) | 0,0 (0,0) | 0,3 (0,0) | 0,0 (0,0) | 0,4 (0,3) |
| sorgfältig, laut | 0,1 (2,7) | 0,0 (0,0) | 0,3 (1,0) | 0,0 (0,0) | 0,7 (3,8) | 0,0 (0,0) | 3,9 (9,6) |
| kriegerisch, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,4 (0,1) | 0,0 (0,0) | 0,4 (0,2) |
| kriegerisch, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,6 (0,1) | 0,0 (0,0) | 0,5 (0,3) |
| kriegerisch, laut | 0,0 (0,4) | 0,0 (0,0) | 0,1 (0,3) | 0,0 (0,0) | 0,4 (1,1) | 0,0 (0,0) | 1,9 (6,9) |
| wehrlos, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,2) | 0,0 (0,0) | 0,5 (0,4) |
| wehrlos, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,1) | 0,0 (0,0) | 0,3 (0,4) |
| wehrlos, laut | 0,0 (5,6) | 0,0 (0,0) | 2,5 (5,8) | 0,0 (0,0) | 6,4 (9,2) | 0,0 (0,0) | 6,5 (8,8) |

Mittel je Wegstück, nur die Wegstücke 3 bis 7. »Steht« ist der Anteil der Zeit, in der das Tier rastet oder liegt. Bei den Vorräten steht, was gesammelt wurde, und in Klammern, wie sich das Lager verändert hat. Kraft, Gesundheit und Zorn (im Mittel) in Prozentpunkten, Vorsprung in Sekunden.

| Spielweise | Landschaft | Anteil | Minuten | steht | Holz | Stein | Nahrung | Kräuter | Kraft | Gesundheit | Vorsprung | Leute | Tote | Kämpfe | Zorn | Schütteln | endet hier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 53 % | 4,2 | 22 % | 29 (+1) | 2 (-1) | 92 (+4) | 1 (-3) | -4 | -2 | -34 | 0,5 | 0,4 | 1,1 | 3,3 | 0,0 | 0 % |
| sorgfältig | Felsenhöhen | 15 % | 2,6 | 25 % | 11 (0) | 6 (+5) | 15 (-17) | 1 (-1) | -1 | -3 | -34 | 0,6 | 0,2 | 0,9 | 5,0 | 0,0 | 1 % |
| sorgfältig | Ruinen | 32 % | 2,9 | 20 % | 14 (+3) | 7 (+5) | 42 (0) | 0 (+4) | +8 | -1 | -34 | 0,5 | 0,1 | 0,3 | 2,2 | 0,0 | 0 % |
| Neuling | Weideland | 36 % | 4,2 | 24 % | 33 (+4) | 2 (-3) | 85 (-1) | 1 (+1) | -1 | -7 | -38 | 0,6 | 0,4 | 1,1 | 9,5 | 0,2 | 9 % |
| Neuling | Felsenhöhen | 32 % | 2,8 | 24 % | 7 (-4) | 6 (+4) | 32 (-19) | 1 (+1) | -21 | -13 | -42 | 0,1 | 0,3 | 0,8 | 8,8 | 0,3 | 8 % |
| Neuling | Ruinen | 31 % | 3,3 | 24 % | 15 (+3) | 6 (+4) | 51 (0) | 1 (+4) | +13 | -12 | -47 | 0,6 | 0,1 | 0,8 | 8,1 | 0,3 | 8 % |

Befehle je Minute auf denselben Wegstücken. Schläge sind Stomp, Horn Toss, Roar und Shake them off.

| Spielweise | Landschaft | Rast | Eile | Füttern | Kraulen | Schläge | Festhalten | Marken | Horn | Bauen | Straßenfeuer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 0,55 | 0,01 | 0,84 | 1,86 | 0,54 | 0,06 | 1,96 | 0,09 | 0,28 | 0,04 |
| sorgfältig | Felsenhöhen | 0,38 | 0,02 | 0,53 | 1,89 | 0,69 | 0,05 | 1,18 | 0,13 | 0,15 | 0,05 |
| sorgfältig | Ruinen | 0,61 | 0,01 | 0,61 | 1,70 | 0,20 | 0,34 | 1,21 | 0,00 | 0,14 | 0,04 |
| Neuling | Weideland | 0,46 | 0,02 | 0,70 | 1,34 | 0,51 | 0,09 | 1,92 | 0,08 | 0,34 | 0,04 |
| Neuling | Felsenhöhen | 0,34 | 0,04 | 0,67 | 1,68 | 0,67 | 0,14 | 1,44 | 0,09 | 0,13 | 0,06 |
| Neuling | Ruinen | 0,47 | 0,04 | 0,49 | 1,50 | 0,25 | 0,17 | 1,29 | 0,11 | 0,19 | 0,06 |

- **Weideland und Felsenhöhen**: 3 von 10 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Marken, Bauen.
- **Weideland und Ruinen**: 4 von 10 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Festhalten, Marken, Bauen.
- **Felsenhöhen und Ruinen**: 4 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Schläge, Festhalten, Horn.

Der Gabelungsversuch: Der sorgfältige Spieler reist, und an jeder Gabelung wird derselbe Stand mit jedem Weg 4 Mal zu Ende gespielt. »Punkte« und »Ankunft« (von 100) sagen, was der erste Weg im Mittel mehr brachte, »gut gewählt«, wie oft der Spieler den besseren nahm.

| Lage | Gabelungen | besser: die erste | die zweite | Punkte | Ankunft | gut gewählt |
| --- | --- | --- | --- | --- | --- | --- |
| **Weideland oder Felsenhöhen** | 109 | 74 % | 26 % | +118 | +6 | 67 % |
| **Weideland oder Ruinen** | 60 | 45 % | 55 % | -41 | -3 | 47 % |
| **Felsenhöhen oder Ruinen** | 181 | 39 % | 61 % | -45 | -2 | 56 % |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 1,9 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 78 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 3,8 je Partie (71 % treffen), Horn Toss 2,7 je Partie (88 % treffen), Roar 1,7 je Partie (80 % treffen), Shake them off 0,6 je Partie (60 % treffen).
- **Der Pechkessel:** In 181 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 77 % davon wird gegossen und trifft im Mittel 2,5 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 1,4, Neuling 1,4, gierig 4,8, Raser 2,2, Baumeister 2,4, kriegerisch 1,1, roter Weg 1,1, Blutrausch 0,6, planlos 0,7.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (91 von 91), Crimson auf Wegstück 4 (87 von 91), zum Red Colossus auf Wegstück 7 (65 von 91).
- **Der Wurm** kommt in 571 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 22 von 84, Neuling 1 von 29, gierig 3 von 25, Raser 1 von 32, nur die Stadt 1 von 25, kriegerisch 11 von 74, roter Weg 7 von 84.

## Was vorgekommen ist

alle 25 Befehle, alle 15 Gebäude, alle 10 Angreifer, 16 von 18 Todesarten (nie: LeftBehind, Burnt), alle 21 Begegnungen, alle 63 Antworten, alle 68 Ausgänge.
