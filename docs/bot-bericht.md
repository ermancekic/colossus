# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: roter Weg 93, sorgfältig 86, kriegerisch 79, Raser 47, Neuling 31, nur die Stadt 18, gierig 15, Baumeister 1, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 86 auf bis zu 4 (»füttert nie«). Am ehesten verzeiht das Spiel »opfert ein Mal am Blutaltar«: 94 kommen an, mit 2,8 statt 2,2 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 100 % nach Minute 12 und nach im Mittel 11 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 86 | 0 | 13 | 1 | 25,9 | 14 (14) | 1 (1) | 97 % | 17 | 5 | 0,3 + 0,7 |
| Neuling | 91 | 31 | 0 | 67 | 2 | 24,4 | 12 (11) | 1 (2) | 76 % | 13 | 6 | 1,6 + 1,6 |
| gierig | 91 | 15 | 0 | 81 | 3 | 24,0 | 15 (13) | 1 (4) | 90 % | 16 | 5 | 1,5 + 1,2 |
| Raser | 91 | 47 | 0 | 48 | 4 | 24,9 | 10 (10) | 2 (3) | 92 % | 16 | 6 | 0,4 + 0,6 |
| nur die Stadt | 91 | 18 | 0 | 77 | 5 | 24,2 | 10 (7) | 1 (5) | 89 % | 6 | 4 | 2,9 + 2,1 |
| Baumeister | 91 | 1 | 0 | 95 | 4 | 21,1 | 20 (14) | 2 (2) | 79 % | 18 | 3 | 1,6 + 1,1 |
| kriegerisch | 91 | 79 | 0 | 12 | 9 | 24,9 | 10 (10) | 1 (1) | 95 % | 16 | 7 | 0,3 + 0,7 |
| roter Weg | 91 | 93 | 71 | 5 | 1 | 24,8 | 9 (9) | 6 (6) | 48 % | 14 | 7 | 0,7 + 1,4 |
| Blutrausch | 91 | 0 | 0 | 86 | 14 | 11,0 | – (7) | – (5) | – | 9 | 2 | 5,3 + 4,2 |
| planlos | 91 | 0 | 0 | 5 | 95 | 8,9 | – (0) | – (6) | – | 2 | 1 | 0,5 + 0,4 |
| tut nichts | 91 | 0 | 0 | 40 | 60 | 12,9 | – (0) | – (6) | – | 2 | 2 | 6,6 + 4,7 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ·  ▂  █  ▃  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▂  ▄  █  █  ·  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ·  ▅  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▄  ▅  █  ▂  ·  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ·  ▄  █  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▂  ▃  █  ▅  ▃  ·  ·  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ▃  █  ▃  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▅  ▇  █  ▄  ▁  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ▄  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▂  ▇  █  ▁  ·  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  ·  █  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▃  █  █  ▄  ▁  ·  ·  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ▁  ▃  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▂  ▄  ▄  █  ▄  ▄  ·  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ▁  ▄  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▃  ▃  █  ▃  ·  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  ▅  █  ▅  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  █  ▇  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ▂  █  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 2,1 | verhungert 38 %, fortgegangen 16 %, erschlagen 11 %, Verrat 10 %, Wurm 9 % |
| Neuling | 2,5 | erschlagen 38 %, Wurm 17 %, verhungert 13 %, erfroren 10 %, erschossen 9 % |
| gierig | 5,3 | verhungert 56 %, erfroren 16 %, fortgegangen 10 %, erschlagen 9 %, erschossen 4 % |
| Raser | 3,8 | erschlagen 37 %, erfroren 26 %, verhungert 11 %, fortgegangen 10 %, Wurm 9 % |
| nur die Stadt | 5,7 | erfroren 56 %, erschlagen 18 %, fortgegangen 10 %, erschossen 5 %, Hunde 4 % |
| Baumeister | 3,8 | erfroren 36 %, erschlagen 32 %, verhungert 9 %, fortgegangen 8 %, erschossen 7 % |
| kriegerisch | 3,2 | verhungert 61 %, erschlagen 19 %, fortgegangen 10 %, Wurm 3 %, erschossen 3 % |
| roter Weg | 6,1 | geopfert 71 %, verschlungen 5 %, fortgegangen 5 %, verhungert 5 %, Wurm 4 % |
| Blutrausch | 6,6 | geopfert 66 %, erschlagen 25 %, verhungert 3 %, fortgegangen 2 %, verschlungen 2 % |
| planlos | 5,9 | verhungert 80 %, erschlagen 9 %, fortgegangen 4 %, erfroren 3 %, geopfert 2 % |
| tut nichts | 5,0 | verhungert 66 %, erschlagen 25 %, fortgegangen 6 %, erschossen 2 %, gestürzt 1 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 86 % | 25,8 | 12,6 | 2,2 | 81 % | 0,2 |
| rastet nie | 66 % | 25,1 | 12,2 | 2,2 | 48 % | 0,6 |
| füttert nie | 4 % | 16,5 | 13,5 | 0,5 | 2 % | 0,7 |
| eilt immer | 48 % | 26,0 | 9,7 | 3,1 | 41 % | 0,4 |
| achtet nicht auf die Balance | 47 % | 26,2 | 10,7 | 3,8 | 39 % | 0,7 |
| baut keine Verteidigung | 81 % | 25,2 | 9,6 | 6,2 | 88 % | 0,2 |
| verzichtet auf den Pechkessel | 86 % | 25,8 | 12,6 | 2,2 | 81 % | 0,2 |
| ruft nie jemanden zurück | 91 % | 25,9 | 12,1 | 2,6 | 85 % | 0,2 |
| nimmt immer den kurzen Weg | 43 % | 20,8 | 6,6 | 5,7 | 36 % | 0,6 |
| opfert ein Mal am Blutaltar | 94 % | 25,2 | 10,3 | 2,8 | 92 % | 0,1 |

## Landschaften

Der sorgfältige Spieler mit einer festen Regel für jede Gabelung, in denselben Welten.

| Er wählt den Weg … | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nach Lage | 100 | 86 % | 25,6 | 12,6 | 2,2 | 81 % | 1439 |
| immer Weideland | 100 | 87 % | 25,8 | 12,6 | 2,3 | 84 % | 1450 |
| immer Felsenhöhen | 100 | 79 % | 24,3 | 11,0 | 3,1 | 76 % | 1308 |
| immer Ruinen | 100 | 88 % | 26,2 | 13,2 | 1,7 | 85 % | 1487 |
| nie Weideland | 100 | 38 % | 20,3 | 6,1 | 6,1 | 33 % | 762 |
| nie Felsenhöhen | 100 | 91 % | 26,5 | 13,1 | 1,7 | 89 % | 1514 |
| nie Ruinen | 100 | 81 % | 25,5 | 11,6 | 2,7 | 72 % | 1364 |
| viele Landschaften | 100 | 89 % | 25,0 | 12,0 | 2,4 | 83 % | 1432 |

Immer durch die Ruinen, sooft es geht: Leise heißt gehen, stehen und lauschen, laut heißt weitergehen und kämpfen, bis niemand mehr zu wecken ist.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 100 | 88 % | 26,2 | 13,2 | 1,7 | 85 % | 1487 |
| sorgfältig, laut | 100 | 88 % | 24,9 | 11,2 | 3,5 | 88 % | 1459 |
| kriegerisch, leise | 100 | 73 % | 25,4 | 10,0 | 2,8 | 75 % | 1200 |
| kriegerisch, laut | 100 | 76 % | 24,5 | 9,9 | 3,5 | 77 % | 1257 |
| wehrlos, leise | 100 | 83 % | 25,4 | 10,8 | 5,2 | 85 % | 1352 |
| wehrlos, laut | 100 | 73 % | 23,6 | 6,1 | 12,8 | 91 % | 1138 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, Tote, dazu wie oft jemand aufwachte, wie viele Gruppen dann im Mittel kamen und wie oft die Stadt am Ende leer war.

| Spielweise | Minuten | steht | Vorsprung | Tote | aufgewacht | Gruppen | leer |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 3,0 | 24 % | -34 | 0,1 | 1 % | 1,0 | 0 % |
| sorgfältig, laut | 2,7 | 24 % | -25 | 0,2 | 98 % | 3,4 | 74 % |
| kriegerisch, leise | 2,9 | 22 % | -31 | 0,2 | 3 % | 1,0 | 1 % |
| kriegerisch, laut | 2,6 | 22 % | -20 | 0,2 | 99 % | 3,1 | 84 % |
| wehrlos, leise | 3,0 | 24 % | -33 | 0,2 | 2 % | 1,0 | 0 % |
| wehrlos, laut | 2,5 | 19 % | -13 | 3,1 | 100 % | 3,9 | 32 % |

Mittel je Wegstück, nur die Wegstücke 3 bis 7. »Steht« ist der Anteil der Zeit, in der das Tier rastet oder liegt. Bei den Vorräten steht, was gesammelt wurde, und in Klammern, wie sich das Lager verändert hat. Kraft, Gesundheit und Zorn (im Mittel) in Prozentpunkten, Vorsprung in Sekunden.

| Spielweise | Landschaft | Anteil | Minuten | steht | Holz | Stein | Nahrung | Kräuter | Kraft | Gesundheit | Vorsprung | Leute | Tote | Kämpfe | Zorn | Schütteln | endet hier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 54 % | 4,3 | 25 % | 27 (+2) | 2 (-1) | 96 (+11) | 1 (-1) | -2 | -3 | -41 | 0,5 | 0,5 | 1,1 | 3,5 | 0,0 | 0 % |
| sorgfältig | Felsenhöhen | 15 % | 2,6 | 26 % | 6 (-5) | 4 (+3) | 13 (-12) | 1 (+0) | -2 | -5 | -36 | 0,1 | 0,3 | 0,9 | 5,2 | 0,0 | 1 % |
| sorgfältig | Ruinen | 31 % | 2,9 | 24 % | 13 (+3) | 8 (+6) | 41 (-11) | 0 (0) | -1 | -1 | -29 | 0,9 | 0,0 | 0,2 | 2,3 | 0,0 | 0 % |
| Neuling | Weideland | 35 % | 4,3 | 25 % | 31 (+4) | 2 (-2) | 90 (+2) | 2 (+1) | 0 | -9 | -42 | 0,8 | 0,4 | 1,2 | 10,5 | 0,1 | 7 % |
| Neuling | Felsenhöhen | 33 % | 2,7 | 19 % | 6 (-4) | 6 (+4) | 34 (-16) | 1 (+1) | -26 | -9 | -31 | 0,2 | 0,3 | 0,8 | 8,8 | 0,2 | 5 % |
| Neuling | Ruinen | 32 % | 3,5 | 37 % | 15 (+1) | 5 (+3) | 52 (-7) | 1 (+0) | +14 | -12 | -57 | 0,4 | 0,2 | 1,3 | 9,0 | 0,3 | 8 % |

Befehle je Minute auf denselben Wegstücken. Schläge sind Stomp, Horn Toss, Roar und Shake them off.

| Spielweise | Landschaft | Rast | Eile | Füttern | Kraulen | Schläge | Festhalten | Marken | Horn | Bauen | Straßenfeuer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 0,69 | 0,04 | 0,74 | 1,94 | 0,53 | 0,06 | 1,85 | 0,09 | 0,25 | 0,06 |
| sorgfältig | Felsenhöhen | 0,40 | 0,03 | 0,49 | 2,01 | 0,78 | 0,06 | 1,04 | 0,15 | 0,14 | 0,05 |
| sorgfältig | Ruinen | 1,23 | 0,02 | 0,59 | 1,76 | 0,26 | 1,05 | 1,36 | 0,04 | 0,15 | 0,04 |
| Neuling | Weideland | 0,51 | 0,03 | 0,63 | 1,45 | 0,61 | 0,09 | 1,97 | 0,08 | 0,32 | 0,05 |
| Neuling | Felsenhöhen | 0,30 | 0,02 | 0,64 | 1,76 | 0,66 | 0,13 | 1,55 | 0,11 | 0,14 | 0,05 |
| Neuling | Ruinen | 0,77 | 0,05 | 0,46 | 1,72 | 0,23 | 0,27 | 1,27 | 0,28 | 0,18 | 0,09 |

- **Weideland und Felsenhöhen**: 4 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Füttern, Marken, Bauen.
- **Weideland und Ruinen**: 3 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Schläge, Festhalten.
- **Felsenhöhen und Ruinen**: 4 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Schläge, Festhalten, Horn.

Der Gabelungsversuch: Der sorgfältige Spieler reist, und an jeder Gabelung wird derselbe Stand mit jedem Weg 4 Mal zu Ende gespielt. »Punkte« und »Ankunft« (von 100) sagen, was der erste Weg im Mittel mehr brachte, »gut gewählt«, wie oft der Spieler den besseren nahm.

| Lage | Gabelungen | besser: die erste | die zweite | Punkte | Ankunft | gut gewählt |
| --- | --- | --- | --- | --- | --- | --- |
| **Weideland oder Felsenhöhen** | 113 | 75 % | 25 % | +141 | +12 | 70 % |
| **Weideland oder Ruinen** | 55 | 65 % | 35 % | +113 | +6 | 69 % |
| **Felsenhöhen oder Ruinen** | 181 | 37 % | 62 % | -83 | -7 | 53 % |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 2,0 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 80 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 3,7 je Partie (70 % treffen), Horn Toss 2,5 je Partie (87 % treffen), Roar 1,8 je Partie (81 % treffen), Shake them off 0,6 je Partie (59 % treffen).
- **Der Pechkessel:** In 181 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 74 % davon wird gegossen und trifft im Mittel 2,5 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 1,8, Neuling 1,8, gierig 4,8, Raser 2,1, Baumeister 2,6, kriegerisch 1,1, roter Weg 1,2, Blutrausch 0,6, planlos 0,7.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (91 von 91), Crimson auf Wegstück 5 (87 von 91), zum Red Colossus auf Wegstück 7 (69 von 91).
- **Der Wurm** kommt in 534 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 13 von 78, Neuling 1 von 28, gierig 0 von 14, Raser 7 von 43, nur die Stadt 1 von 16, kriegerisch 3 von 72, roter Weg 12 von 85.

## Was vorgekommen ist

alle 25 Befehle, alle 15 Gebäude, alle 10 Angreifer, 16 von 18 Todesarten (nie: Shaken, LeftBehind), alle 21 Begegnungen, alle 63 Antworten, alle 68 Ausgänge.
