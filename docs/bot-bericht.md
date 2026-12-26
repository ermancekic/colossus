# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: roter Weg 93, sorgfältig 88, kriegerisch 81, Neuling 35, Raser 34, gierig 22, nur die Stadt 15, Baumeister 3, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 89 auf bis zu 0 (»füttert nie«). Am ehesten verzeiht das Spiel »opfert ein Mal am Blutaltar«: 91 kommen an, mit 3,0 statt 2,5 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 100 % nach Minute 12 und nach im Mittel 11 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 88 | 0 | 9 | 3 | 25,6 | 13 (13) | 1 (2) | 98 % | 17 | 5 | 0,1 + 0,7 |
| Neuling | 91 | 35 | 0 | 62 | 3 | 23,9 | 13 (12) | 1 (1) | 87 % | 14 | 6 | 1,6 + 1,6 |
| gierig | 91 | 22 | 0 | 74 | 4 | 25,0 | 15 (14) | 1 (4) | 95 % | 16 | 5 | 1,4 + 1,2 |
| Raser | 91 | 34 | 0 | 43 | 23 | 25,1 | 9 (8) | 2 (4) | 91 % | 15 | 6 | 0,4 + 0,7 |
| nur die Stadt | 91 | 15 | 0 | 75 | 10 | 24,2 | 10 (6) | 1 (6) | 89 % | 6 | 4 | 3,1 + 2,2 |
| Baumeister | 91 | 3 | 0 | 91 | 5 | 21,4 | 9 (14) | 9 (2) | 67 % | 18 | 3 | 1,4 + 1,1 |
| kriegerisch | 91 | 81 | 0 | 13 | 5 | 24,8 | 10 (10) | 1 (2) | 96 % | 16 | 8 | 0,3 + 0,7 |
| roter Weg | 91 | 93 | 63 | 4 | 2 | 25,1 | 9 (9) | 6 (6) | 50 % | 14 | 7 | 0,8 + 1,3 |
| Blutrausch | 91 | 0 | 0 | 82 | 18 | 10,4 | – (7) | – (5) | – | 9 | 1 | 5,0 + 3,9 |
| planlos | 91 | 0 | 0 | 5 | 95 | 9,0 | – (0) | – (6) | – | 2 | 1 | 0,5 + 0,4 |
| tut nichts | 91 | 0 | 0 | 25 | 75 | 12,3 | – (0) | – (6) | – | 2 | 2 | 6,0 + 4,3 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ·  ▂  █  ▂  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▄  ·  ▄  █  ▆  ·  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ·  ▆  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▃  █  ▇  ▂  ·  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ▁  ▇  █  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▂  ▆  █  █  ▆  ▁  ·  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ▁  █  ▃  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ·  ▂  ▂  █  █  ▅  ·  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ▂  █  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▃  ▇  █  ▁  ·  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  ▄  █  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▂  ▆  █  ▂  ▁  ·  ·  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ·  ▃  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▄  █  ▆  ▃  ·  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ·  ▄  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▃  ·  ▃  █  ▃  ·  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  ▆  █  ▄  ▂  ▁  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  █  ▇  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ▅  █  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 2,5 | verhungert 38 %, erschlagen 16 %, fortgegangen 15 %, Wurm 10 %, erschossen 8 % |
| Neuling | 2,3 | erschlagen 37 %, Wurm 18 %, erschossen 14 %, verhungert 12 %, erfroren 9 % |
| gierig | 5,3 | verhungert 43 %, erfroren 19 %, erschlagen 15 %, fortgegangen 9 %, erschossen 5 % |
| Raser | 5,8 | erschlagen 60 %, erfroren 19 %, verhungert 5 %, erschossen 5 %, Wurm 4 % |
| nur die Stadt | 6,6 | erfroren 42 %, erschlagen 34 %, fortgegangen 8 %, erschossen 5 %, Wurm 5 % |
| Baumeister | 3,9 | erschlagen 45 %, erfroren 31 %, verhungert 8 %, fortgegangen 6 %, erschossen 4 % |
| kriegerisch | 3,0 | verhungert 38 %, erschlagen 36 %, fortgegangen 10 %, Verrat 6 %, Wurm 4 % |
| roter Weg | 5,9 | geopfert 69 %, erschlagen 7 %, Wurm 5 %, fortgegangen 5 %, verhungert 4 % |
| Blutrausch | 6,0 | geopfert 68 %, erschlagen 24 %, verhungert 4 %, fortgegangen 2 %, verschlungen 2 % |
| planlos | 5,9 | verhungert 81 %, erschlagen 9 %, erfroren 3 %, fortgegangen 3 %, geopfert 2 % |
| tut nichts | 5,3 | erschlagen 51 %, verhungert 40 %, fortgegangen 3 %, erschossen 3 %, gestürzt 3 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 89 % | 25,5 | 12,1 | 2,5 | 86 % | 0,1 |
| rastet nie | 59 % | 24,8 | 10,9 | 2,9 | 44 % | 0,7 |
| füttert nie | 0 % | 16,2 | 13,5 | 0,5 | 0 % | 0,8 |
| eilt immer | 48 % | 25,9 | 9,3 | 3,3 | 41 % | 0,5 |
| achtet nicht auf die Balance | 35 % | 26,0 | 10,3 | 4,3 | 32 % | 0,8 |
| baut keine Verteidigung | 81 % | 25,7 | 10,1 | 6,5 | 83 % | 0,2 |
| verzichtet auf den Pechkessel | 88 % | 25,6 | 12,0 | 2,6 | 86 % | 0,2 |
| ruft nie jemanden zurück | 82 % | 25,7 | 11,9 | 2,4 | 82 % | 0,2 |
| nimmt immer den kurzen Weg | 31 % | 20,9 | 5,4 | 6,6 | 28 % | 0,7 |
| opfert ein Mal am Blutaltar | 91 % | 25,0 | 10,3 | 3,0 | 91 % | 0,1 |

## Landschaften

Der sorgfältige Spieler mit einer festen Regel für jede Gabelung, in denselben Welten.

| Er wählt den Weg … | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nach Lage | 100 | 89 % | 25,5 | 12,1 | 2,5 | 86 % | 1456 |
| immer Weideland | 100 | 88 % | 25,6 | 12,2 | 2,5 | 87 % | 1462 |
| immer Felsenhöhen | 100 | 79 % | 25,0 | 11,2 | 2,9 | 69 % | 1324 |
| immer Ruinen | 100 | 84 % | 26,0 | 12,2 | 2,2 | 84 % | 1411 |
| nie Weideland | 100 | 29 % | 19,9 | 5,5 | 6,5 | 26 % | 667 |
| nie Felsenhöhen | 100 | 87 % | 26,4 | 12,5 | 2,1 | 87 % | 1466 |
| nie Ruinen | 100 | 78 % | 25,6 | 11,8 | 2,5 | 69 % | 1352 |
| viele Landschaften | 100 | 81 % | 24,9 | 11,5 | 2,6 | 77 % | 1363 |

Immer durch die Ruinen, sooft es geht: Leise heißt gehen, stehen und lauschen, laut heißt weitergehen und kämpfen, bis niemand mehr zu wecken ist.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 100 | 84 % | 26,0 | 12,2 | 2,2 | 84 % | 1411 |
| sorgfältig, laut | 100 | 91 % | 24,7 | 9,4 | 6,2 | 95 % | 1445 |
| kriegerisch, leise | 100 | 63 % | 25,3 | 10,1 | 3,0 | 59 % | 1129 |
| kriegerisch, laut | 100 | 83 % | 25,1 | 9,4 | 3,7 | 79 % | 1331 |
| wehrlos, leise | 100 | 82 % | 25,3 | 10,4 | 5,7 | 84 % | 1331 |
| wehrlos, laut | 100 | 22 % | 19,9 | 1,6 | 15,2 | 95 % | 525 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, Tote, wie oft jemand schwer verwundet zusammenbrach, der Mut im Mittel, dazu wie viele Schlafwandler kamen und wie viele davon geweckt wurden, wie oft eine Gruppe aufstand, wie viele Gruppen dann im Mittel kamen und wie oft die Stadt am Ende leer war.

| Spielweise | Minuten | steht | Vorsprung | Tote | schwer verwundet | Mut | Schlafwandler | geweckt | aufgewacht | Gruppen | leer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 3,0 | 21 % | -40 | 0,1 | 0,0 | 75 % | 0,9 | 11 % | 1 % | 2,0 | 0 % |
| sorgfältig, laut | 2,7 | 25 % | -25 | 0,5 | 2,3 | 71 % | 0,5 | 92 % | 99 % | 2,5 | 93 % |
| kriegerisch, leise | 3,0 | 20 % | -37 | 0,2 | 0,0 | 73 % | 0,8 | 14 % | 1 % | 2,0 | 0 % |
| kriegerisch, laut | 2,7 | 23 % | -24 | 0,2 | 0,7 | 70 % | 0,6 | 97 % | 99 % | 2,3 | 98 % |
| wehrlos, leise | 2,9 | 20 % | -37 | 0,1 | 0,1 | 75 % | 0,8 | 7 % | 2 % | 2,0 | 0 % |
| wehrlos, laut | 2,3 | 18 % | -9 | 4,3 | 7,5 | 66 % | 0,5 | 92 % | 100 % | 2,3 | 46 % |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,1 (0,1) | 0,0 (0,0) | 0,3 (0,0) |
| sorgfältig, laut | 0,1 (2,7) | 0,0 (0,0) | 0,2 (1,0) | 0,0 (0,0) | 0,7 (3,7) | 0,0 (0,0) | 3,9 (9,6) |
| kriegerisch, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,5 (0,1) | 0,0 (0,0) | 0,4 (0,2) |
| kriegerisch, laut | 0,0 (0,4) | 0,0 (0,0) | 0,1 (0,3) | 0,0 (0,0) | 0,4 (1,1) | 0,0 (0,0) | 1,8 (6,5) |
| wehrlos, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,2) | 0,0 (0,0) | 0,2 (0,1) |
| wehrlos, laut | 0,0 (5,6) | 0,0 (0,0) | 2,6 (6,0) | 0,0 (0,0) | 6,3 (9,2) | 0,0 (0,0) | 6,7 (8,8) |

Mittel je Wegstück, nur die Wegstücke 3 bis 7. »Steht« ist der Anteil der Zeit, in der das Tier rastet oder liegt. Bei den Vorräten steht, was gesammelt wurde, und in Klammern, wie sich das Lager verändert hat. Kraft, Gesundheit und Zorn (im Mittel) in Prozentpunkten, Vorsprung in Sekunden.

| Spielweise | Landschaft | Anteil | Minuten | steht | Holz | Stein | Nahrung | Kräuter | Kraft | Gesundheit | Vorsprung | Leute | Tote | Kämpfe | Zorn | Schütteln | endet hier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 54 % | 4,3 | 24 % | 27 (+0) | 2 (-1) | 93 (+11) | 1 (-1) | +2 | -2 | -39 | 0,3 | 0,7 | 1,1 | 3,4 | 0,0 | 1 % |
| sorgfältig | Felsenhöhen | 16 % | 2,7 | 25 % | 8 (-2) | 5 (+4) | 15 (-14) | 1 (+0) | -4 | -4 | -37 | 0,3 | 0,2 | 1,0 | 3,9 | 0,0 | 1 % |
| sorgfältig | Ruinen | 30 % | 2,9 | 19 % | 15 (+3) | 7 (+5) | 41 (-12) | 0 (-1) | -1 | -1 | -30 | 0,6 | 0,0 | 0,2 | 2,0 | 0,0 | 0 % |
| Neuling | Weideland | 36 % | 4,3 | 25 % | 35 (+4) | 2 (-2) | 87 (+3) | 1 (+1) | +2 | -6 | -41 | 0,7 | 0,4 | 1,1 | 8,7 | 0,1 | 6 % |
| Neuling | Felsenhöhen | 33 % | 2,7 | 22 % | 5 (-4) | 4 (+3) | 33 (-12) | 2 (+1) | -17 | -15 | -37 | 0,1 | 0,3 | 0,8 | 12,5 | 0,3 | 12 % |
| Neuling | Ruinen | 31 % | 3,4 | 25 % | 15 (+2) | 6 (+4) | 51 (-11) | 1 (+1) | +8 | -12 | -50 | 0,6 | 0,2 | 0,9 | 7,7 | 0,3 | 5 % |

Befehle je Minute auf denselben Wegstücken. Schläge sind Stomp, Horn Toss, Roar und Shake them off.

| Spielweise | Landschaft | Rast | Eile | Füttern | Kraulen | Schläge | Festhalten | Marken | Horn | Bauen | Straßenfeuer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 0,61 | 0,02 | 0,73 | 1,90 | 0,58 | 0,06 | 1,83 | 0,10 | 0,26 | 0,05 |
| sorgfältig | Felsenhöhen | 0,39 | 0,01 | 0,47 | 1,98 | 0,83 | 0,05 | 1,08 | 0,10 | 0,15 | 0,03 |
| sorgfältig | Ruinen | 0,59 | 0,01 | 0,59 | 1,71 | 0,21 | 0,33 | 1,26 | 0,00 | 0,17 | 0,05 |
| Neuling | Weideland | 0,52 | 0,02 | 0,60 | 1,30 | 0,56 | 0,10 | 1,97 | 0,08 | 0,36 | 0,05 |
| Neuling | Felsenhöhen | 0,32 | 0,04 | 0,53 | 1,83 | 0,65 | 0,13 | 1,35 | 0,10 | 0,11 | 0,07 |
| Neuling | Ruinen | 0,49 | 0,04 | 0,52 | 1,51 | 0,27 | 0,18 | 1,22 | 0,12 | 0,18 | 0,06 |

- **Weideland und Felsenhöhen**: 4 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Füttern, Marken, Bauen.
- **Weideland und Ruinen**: 2 von 10 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Festhalten.
- **Felsenhöhen und Ruinen**: 3 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Schläge, Festhalten.

Der Gabelungsversuch: Der sorgfältige Spieler reist, und an jeder Gabelung wird derselbe Stand mit jedem Weg 4 Mal zu Ende gespielt. »Punkte« und »Ankunft« (von 100) sagen, was der erste Weg im Mittel mehr brachte, »gut gewählt«, wie oft der Spieler den besseren nahm.

| Lage | Gabelungen | besser: die erste | die zweite | Punkte | Ankunft | gut gewählt |
| --- | --- | --- | --- | --- | --- | --- |
| **Weideland oder Felsenhöhen** | 106 | 70 % | 30 % | +110 | +7 | 65 % |
| **Weideland oder Ruinen** | 61 | 57 % | 43 % | +53 | +2 | 48 % |
| **Felsenhöhen oder Ruinen** | 183 | 45 % | 55 % | -26 | -2 | 54 % |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 1,9 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 78 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 3,9 je Partie (70 % treffen), Horn Toss 2,6 je Partie (88 % treffen), Roar 1,7 je Partie (80 % treffen), Shake them off 0,6 je Partie (61 % treffen).
- **Der Pechkessel:** In 191 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 74 % davon wird gegossen und trifft im Mittel 2,5 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 1,7, Neuling 1,5, gierig 4,5, Raser 2,2, Baumeister 2,3, kriegerisch 1,2, roter Weg 1,5, Blutrausch 0,6, planlos 0,7.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (91 von 91), Crimson auf Wegstück 5 (89 von 91), zum Red Colossus auf Wegstück 7 (60 von 91).
- **Der Wurm** kommt in 555 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 14 von 80, Neuling 0 von 32, gierig 0 von 20, Raser 1 von 31, nur die Stadt 0 von 14, kriegerisch 10 von 74, roter Weg 8 von 85.

## Was vorgekommen ist

alle 25 Befehle, alle 15 Gebäude, alle 10 Angreifer, 17 von 18 Todesarten (nie: LeftBehind), alle 21 Begegnungen, alle 63 Antworten, alle 68 Ausgänge.
