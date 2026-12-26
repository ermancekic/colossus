# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: roter Weg 93, sorgfältig 85, kriegerisch 81, Neuling 36, Raser 32, gierig 23, nur die Stadt 15, Baumeister 2, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 86 auf bis zu 0 (»füttert nie«). Am ehesten verzeiht das Spiel »opfert ein Mal am Blutaltar«: 91 kommen an, mit 2,9 statt 2,7 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 100 % nach Minute 12 und nach im Mittel 11 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 85 | 0 | 11 | 4 | 25,6 | 13 (13) | 1 (2) | 98 % | 17 | 5 | 0,1 + 0,7 |
| Neuling | 91 | 36 | 0 | 59 | 4 | 24,0 | 13 (11) | 1 (1) | 90 % | 14 | 6 | 1,5 + 1,6 |
| gierig | 91 | 23 | 0 | 73 | 4 | 24,9 | 15 (14) | 1 (4) | 93 % | 16 | 5 | 1,4 + 1,2 |
| Raser | 91 | 32 | 0 | 44 | 24 | 25,2 | 9 (7) | 3 (5) | 92 % | 15 | 7 | 0,4 + 0,7 |
| nur die Stadt | 91 | 15 | 0 | 74 | 11 | 24,2 | 10 (6) | 1 (6) | 89 % | 5 | 4 | 3,1 + 2,2 |
| Baumeister | 91 | 2 | 0 | 91 | 7 | 21,5 | 9 (14) | 1 (2) | 31 % | 18 | 3 | 1,4 + 1,1 |
| kriegerisch | 91 | 81 | 0 | 11 | 8 | 24,7 | 10 (10) | 1 (1) | 96 % | 16 | 8 | 0,3 + 0,6 |
| roter Weg | 91 | 93 | 64 | 4 | 2 | 25,1 | 9 (9) | 6 (6) | 53 % | 14 | 7 | 0,8 + 1,3 |
| Blutrausch | 91 | 0 | 0 | 80 | 20 | 10,4 | – (7) | – (5) | – | 9 | 2 | 5,0 + 3,9 |
| planlos | 91 | 0 | 0 | 5 | 95 | 9,0 | – (0) | – (6) | – | 2 | 1 | 0,5 + 0,4 |
| tut nichts | 91 | 0 | 0 | 24 | 76 | 12,3 | – (0) | – (6) | – | 2 | 2 | 6,0 + 4,4 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ·  ▂  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▅  ·  ▄  ▇  █  ·  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ·  ▅  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▃  █  ▆  ▂  ·  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ▁  ▆  █  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▂  ▆  █  █  ▅  ▁  ·  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ▁  █  ▄  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ▁  ▂  ▄  ▇  █  ▅  ·  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ▂  █  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▃  ▇  █  ▁  ·  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  ·  █  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▂  ▇  █  ▂  ▁  ·  ·  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ·  ▄  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▄  █  ▆  ▃  ·  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ·  ▄  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▃  ·  ▃  █  ▃  ·  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  ▆  █  ▅  ▂  ▁  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  █  ▇  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ▅  █  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 2,7 | verhungert 35 %, erschlagen 19 %, fortgegangen 14 %, Wurm 10 %, erschossen 7 % |
| Neuling | 2,5 | erschlagen 42 %, Wurm 17 %, verhungert 12 %, erfroren 11 %, erschossen 9 % |
| gierig | 5,0 | verhungert 45 %, erfroren 20 %, erschlagen 12 %, fortgegangen 9 %, erschossen 6 % |
| Raser | 6,3 | erschlagen 65 %, erfroren 15 %, verhungert 7 %, Wurm 4 %, fortgegangen 3 % |
| nur die Stadt | 6,6 | erfroren 43 %, erschlagen 33 %, fortgegangen 8 %, erschossen 5 %, Wurm 5 % |
| Baumeister | 4,0 | erschlagen 45 %, erfroren 31 %, verhungert 8 %, fortgegangen 6 %, erschossen 4 % |
| kriegerisch | 3,0 | erschlagen 37 %, verhungert 36 %, fortgegangen 10 %, Verrat 5 %, Wurm 4 % |
| roter Weg | 6,0 | geopfert 68 %, erschlagen 7 %, fortgegangen 5 %, Wurm 5 %, verhungert 4 % |
| Blutrausch | 6,1 | geopfert 68 %, erschlagen 23 %, verhungert 4 %, fortgegangen 3 %, verschlungen 1 % |
| planlos | 5,9 | verhungert 81 %, erschlagen 9 %, erfroren 3 %, fortgegangen 3 %, geopfert 2 % |
| tut nichts | 5,2 | erschlagen 51 %, verhungert 38 %, erschossen 4 %, fortgegangen 3 %, gestürzt 3 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 86 % | 25,4 | 11,9 | 2,7 | 83 % | 0,1 |
| rastet nie | 62 % | 25,2 | 11,0 | 2,9 | 43 % | 0,8 |
| füttert nie | 0 % | 16,2 | 13,4 | 0,5 | 0 % | 0,8 |
| eilt immer | 45 % | 25,9 | 9,3 | 3,3 | 38 % | 0,5 |
| achtet nicht auf die Balance | 38 % | 26,1 | 10,2 | 4,4 | 34 % | 0,8 |
| baut keine Verteidigung | 84 % | 25,7 | 10,2 | 6,3 | 85 % | 0,2 |
| verzichtet auf den Pechkessel | 85 % | 25,5 | 11,9 | 2,7 | 84 % | 0,1 |
| ruft nie jemanden zurück | 79 % | 25,7 | 11,8 | 2,4 | 79 % | 0,2 |
| nimmt immer den kurzen Weg | 29 % | 20,5 | 5,3 | 6,5 | 29 % | 0,7 |
| opfert ein Mal am Blutaltar | 91 % | 25,1 | 10,2 | 2,9 | 89 % | 0,1 |

## Landschaften

Der sorgfältige Spieler mit einer festen Regel für jede Gabelung, in denselben Welten.

| Er wählt den Weg … | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nach Lage | 100 | 86 % | 25,3 | 11,9 | 2,7 | 83 % | 1429 |
| immer Weideland | 100 | 87 % | 25,6 | 12,4 | 2,4 | 85 % | 1464 |
| immer Felsenhöhen | 100 | 74 % | 24,7 | 11,1 | 3,0 | 71 % | 1297 |
| immer Ruinen | 100 | 85 % | 26,1 | 12,2 | 2,2 | 84 % | 1411 |
| nie Weideland | 100 | 29 % | 19,8 | 5,2 | 6,5 | 27 % | 652 |
| nie Felsenhöhen | 100 | 88 % | 26,4 | 12,4 | 2,1 | 86 % | 1464 |
| nie Ruinen | 100 | 81 % | 25,5 | 11,6 | 2,7 | 72 % | 1364 |
| viele Landschaften | 100 | 80 % | 24,7 | 11,4 | 2,8 | 78 % | 1353 |

Immer durch die Ruinen, sooft es geht: Leise heißt gehen, stehen und lauschen, laut heißt weitergehen und kämpfen, bis niemand mehr zu wecken ist.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 100 | 85 % | 26,1 | 12,2 | 2,2 | 84 % | 1411 |
| sorgfältig, laut | 100 | 87 % | 24,7 | 9,5 | 5,8 | 91 % | 1417 |
| kriegerisch, leise | 100 | 61 % | 25,3 | 10,1 | 3,1 | 59 % | 1124 |
| kriegerisch, laut | 100 | 85 % | 25,1 | 10,2 | 3,3 | 79 % | 1379 |
| wehrlos, leise | 100 | 81 % | 25,3 | 10,2 | 5,9 | 83 % | 1309 |
| wehrlos, laut | 100 | 22 % | 19,7 | 1,3 | 15,4 | 95 % | 512 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, Tote, wie oft jemand schwer verwundet zusammenbrach, der Mut im Mittel, dazu wie viele Schlafwandler kamen und wie viele davon geweckt wurden, wie oft eine Gruppe aufstand, wie viele Gruppen dann im Mittel kamen und wie oft die Stadt am Ende leer war.

| Spielweise | Minuten | steht | Vorsprung | Tote | schwer verwundet | Mut | Schlafwandler | geweckt | aufgewacht | Gruppen | leer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 3,1 | 21 % | -40 | 0,1 | 0,1 | 75 % | 0,9 | 11 % | 1 % | 2,0 | 0 % |
| sorgfältig, laut | 2,7 | 25 % | -26 | 0,4 | 2,1 | 71 % | 0,5 | 95 % | 99 % | 2,5 | 94 % |
| kriegerisch, leise | 3,0 | 20 % | -37 | 0,2 | 0,0 | 72 % | 0,8 | 14 % | 1 % | 2,0 | 0 % |
| kriegerisch, laut | 2,7 | 23 % | -24 | 0,2 | 0,7 | 70 % | 0,6 | 97 % | 99 % | 2,3 | 99 % |
| wehrlos, leise | 2,9 | 20 % | -37 | 0,2 | 0,1 | 75 % | 0,8 | 7 % | 2 % | 2,0 | 0 % |
| wehrlos, laut | 2,3 | 18 % | -9 | 4,6 | 7,8 | 66 % | 0,5 | 92 % | 100 % | 2,3 | 47 % |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,1 (0,1) | 0,0 (0,0) | 0,3 (0,0) |
| sorgfältig, laut | 0,1 (2,8) | 0,0 (0,0) | 0,2 (0,9) | 0,0 (0,0) | 0,7 (3,2) | 0,0 (0,0) | 3,7 (10,4) |
| kriegerisch, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,5 (0,1) | 0,0 (0,0) | 0,3 (0,2) |
| kriegerisch, laut | 0,0 (0,4) | 0,0 (0,0) | 0,1 (0,3) | 0,0 (0,0) | 0,2 (1,1) | 0,0 (0,0) | 1,6 (6,5) |
| wehrlos, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,2) | 0,0 (0,0) | 0,2 (0,1) |
| wehrlos, laut | 0,0 (5,7) | 0,0 (0,0) | 2,8 (6,6) | 0,0 (0,0) | 6,7 (9,1) | 0,0 (0,0) | 7,1 (8,4) |

Mittel je Wegstück, nur die Wegstücke 3 bis 7. »Steht« ist der Anteil der Zeit, in der das Tier rastet oder liegt. Bei den Vorräten steht, was gesammelt wurde, und in Klammern, wie sich das Lager verändert hat. Kraft, Gesundheit und Zorn (im Mittel) in Prozentpunkten, Vorsprung in Sekunden.

| Spielweise | Landschaft | Anteil | Minuten | steht | Holz | Stein | Nahrung | Kräuter | Kraft | Gesundheit | Vorsprung | Leute | Tote | Kämpfe | Zorn | Schütteln | endet hier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 54 % | 4,3 | 24 % | 27 (+1) | 2 (-1) | 94 (+12) | 1 (-1) | +2 | -2 | -39 | 0,3 | 0,7 | 1,1 | 3,3 | 0,0 | 1 % |
| sorgfältig | Felsenhöhen | 16 % | 2,7 | 25 % | 8 (-2) | 5 (+4) | 15 (-14) | 1 (+0) | -3 | -4 | -37 | 0,4 | 0,2 | 1,0 | 4,1 | 0,0 | 1 % |
| sorgfältig | Ruinen | 30 % | 2,9 | 19 % | 15 (+3) | 7 (+5) | 40 (-12) | 0 (-1) | -2 | -1 | -30 | 0,6 | 0,1 | 0,2 | 2,2 | 0,0 | 1 % |
| Neuling | Weideland | 37 % | 4,3 | 25 % | 34 (+4) | 2 (-2) | 86 (+3) | 1 (+1) | +1 | -6 | -41 | 0,6 | 0,5 | 1,1 | 9,3 | 0,1 | 7 % |
| Neuling | Felsenhöhen | 31 % | 2,7 | 22 % | 5 (-4) | 4 (+3) | 33 (-12) | 2 (+2) | -17 | -13 | -37 | 0,1 | 0,3 | 0,8 | 11,7 | 0,3 | 11 % |
| Neuling | Ruinen | 32 % | 3,4 | 24 % | 14 (+1) | 5 (+3) | 51 (-11) | 1 (+1) | +8 | -11 | -50 | 0,4 | 0,2 | 0,9 | 7,7 | 0,3 | 5 % |

Befehle je Minute auf denselben Wegstücken. Schläge sind Stomp, Horn Toss, Roar und Shake them off.

| Spielweise | Landschaft | Rast | Eile | Füttern | Kraulen | Schläge | Festhalten | Marken | Horn | Bauen | Straßenfeuer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 0,62 | 0,02 | 0,73 | 1,86 | 0,56 | 0,06 | 1,84 | 0,10 | 0,26 | 0,05 |
| sorgfältig | Felsenhöhen | 0,39 | 0,01 | 0,48 | 1,97 | 0,81 | 0,06 | 1,08 | 0,11 | 0,15 | 0,03 |
| sorgfältig | Ruinen | 0,60 | 0,01 | 0,59 | 1,75 | 0,21 | 0,34 | 1,26 | 0,00 | 0,17 | 0,05 |
| Neuling | Weideland | 0,52 | 0,02 | 0,61 | 1,30 | 0,56 | 0,10 | 1,97 | 0,08 | 0,36 | 0,05 |
| Neuling | Felsenhöhen | 0,32 | 0,03 | 0,53 | 1,78 | 0,62 | 0,12 | 1,39 | 0,10 | 0,11 | 0,06 |
| Neuling | Ruinen | 0,48 | 0,03 | 0,51 | 1,52 | 0,27 | 0,17 | 1,22 | 0,12 | 0,18 | 0,05 |

- **Weideland und Felsenhöhen**: 4 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Füttern, Marken, Bauen.
- **Weideland und Ruinen**: 2 von 10 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Festhalten.
- **Felsenhöhen und Ruinen**: 4 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Schläge, Festhalten, Horn.

Der Gabelungsversuch: Der sorgfältige Spieler reist, und an jeder Gabelung wird derselbe Stand mit jedem Weg 4 Mal zu Ende gespielt. »Punkte« und »Ankunft« (von 100) sagen, was der erste Weg im Mittel mehr brachte, »gut gewählt«, wie oft der Spieler den besseren nahm.

| Lage | Gabelungen | besser: die erste | die zweite | Punkte | Ankunft | gut gewählt |
| --- | --- | --- | --- | --- | --- | --- |
| **Weideland oder Felsenhöhen** | 105 | 69 % | 30 % | +110 | +4 | 64 % |
| **Weideland oder Ruinen** | 61 | 54 % | 46 % | +28 | +1 | 51 % |
| **Felsenhöhen oder Ruinen** | 182 | 44 % | 55 % | -19 | -1 | 52 % |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 1,9 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 78 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 3,8 je Partie (70 % treffen), Horn Toss 2,6 je Partie (88 % treffen), Roar 1,7 je Partie (80 % treffen), Shake them off 0,6 je Partie (61 % treffen).
- **Der Pechkessel:** In 192 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 78 % davon wird gegossen und trifft im Mittel 2,5 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 1,6, Neuling 1,5, gierig 4,6, Raser 2,2, Baumeister 2,4, kriegerisch 1,0, roter Weg 1,5, Blutrausch 0,6, planlos 0,7.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (91 von 91), Crimson auf Wegstück 5 (88 von 91), zum Red Colossus auf Wegstück 7 (61 von 91).
- **Der Wurm** kommt in 547 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 20 von 77, Neuling 0 von 33, gierig 0 von 21, Raser 4 von 29, nur die Stadt 1 von 14, kriegerisch 9 von 74, roter Weg 10 von 85.

## Was vorgekommen ist

alle 25 Befehle, alle 15 Gebäude, alle 10 Angreifer, 16 von 18 Todesarten (nie: LeftBehind, Fever), alle 21 Begegnungen, alle 63 Antworten, alle 68 Ausgänge.
