# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: roter Weg 93, sorgfältig 86, kriegerisch 82, Neuling 40, Raser 31, gierig 23, nur die Stadt 16, Baumeister 3, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 87 auf bis zu 0 (»füttert nie«). Am ehesten verzeiht das Spiel »opfert ein Mal am Blutaltar«: 90 kommen an, mit 2,9 statt 2,9 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 100 % nach Minute 12 und nach im Mittel 12 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 86 | 0 | 9 | 5 | 25,6 | 13 (12) | 1 (2) | 97 % | 17 | 5 | 0,1 + 0,7 |
| Neuling | 91 | 40 | 0 | 56 | 4 | 23,9 | 12 (11) | 1 (1) | 85 % | 14 | 5 | 1,5 + 1,5 |
| gierig | 91 | 23 | 0 | 74 | 3 | 24,9 | 15 (14) | 1 (4) | 93 % | 16 | 5 | 1,4 + 1,3 |
| Raser | 91 | 31 | 0 | 47 | 22 | 25,3 | 7 (8) | 3 (4) | 91 % | 16 | 7 | 0,4 + 0,6 |
| nur die Stadt | 91 | 16 | 0 | 67 | 16 | 24,2 | 10 (6) | 1 (6) | 92 % | 5 | 4 | 3,0 + 2,1 |
| Baumeister | 91 | 3 | 0 | 93 | 3 | 21,5 | 11 (14) | 10 (2) | 67 % | 18 | 3 | 1,5 + 1,1 |
| kriegerisch | 91 | 82 | 0 | 9 | 9 | 24,9 | 10 (10) | 1 (1) | 95 % | 16 | 8 | 0,2 + 0,7 |
| roter Weg | 91 | 93 | 63 | 4 | 2 | 25,1 | 9 (9) | 6 (6) | 52 % | 14 | 7 | 0,8 + 1,3 |
| Blutrausch | 91 | 0 | 0 | 85 | 15 | 10,7 | – (7) | – (5) | – | 9 | 2 | 5,3 + 4,1 |
| planlos | 91 | 0 | 0 | 5 | 95 | 8,9 | – (0) | – (6) | – | 2 | 1 | 0,5 + 0,4 |
| tut nichts | 91 | 0 | 0 | 24 | 76 | 12,4 | – (0) | – (6) | – | 2 | 2 | 6,0 + 4,3 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ·  ▂  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▆  ▂  ▄  ▆  █  ·  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ·  ▅  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▃  █  ▆  ▁  ·  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ▁  ▆  █  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▆  █  █  ▅  ▁  ·  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ▁  █  ▃  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ·  ▁  ▄  ▄  █  ▃  ·  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ▂  █  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▂  ▇  █  ▁  ·  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  ▄  █  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▇  █  ▂  ▁  ·  ·  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ·  ▄  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▃  █  ▇  ▂  ·  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ·  ▄  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▃  ·  ▃  █  ▃  ·  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  ▆  █  ▅  ▃  ▁  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  █  ▇  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ▅  █  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 2,9 | verhungert 35 %, erschlagen 18 %, fortgegangen 14 %, Wurm 10 %, erschossen 9 % |
| Neuling | 2,8 | erschlagen 46 %, Wurm 16 %, verhungert 13 %, erfroren 9 %, erschossen 9 % |
| gierig | 5,0 | verhungert 45 %, erfroren 20 %, erschlagen 13 %, fortgegangen 9 %, erschossen 6 % |
| Raser | 5,7 | erschlagen 59 %, erfroren 18 %, verhungert 9 %, Wurm 5 %, fortgegangen 4 % |
| nur die Stadt | 7,0 | erfroren 40 %, erschlagen 38 %, fortgegangen 8 %, erschossen 6 %, Wurm 4 % |
| Baumeister | 4,0 | erschlagen 48 %, erfroren 31 %, verhungert 6 %, fortgegangen 6 %, Wurm 4 % |
| kriegerisch | 3,1 | verhungert 43 %, erschlagen 33 %, fortgegangen 10 %, Verrat 5 %, erschossen 4 % |
| roter Weg | 6,0 | geopfert 67 %, erschlagen 7 %, Wurm 5 %, fortgegangen 5 %, verhungert 4 % |
| Blutrausch | 6,3 | geopfert 67 %, erschlagen 22 %, verhungert 5 %, fortgegangen 2 %, verschlungen 1 % |
| planlos | 5,9 | verhungert 83 %, erschlagen 6 %, erfroren 3 %, fortgegangen 3 %, geopfert 2 % |
| tut nichts | 5,2 | erschlagen 50 %, verhungert 39 %, fortgegangen 5 %, gestürzt 3 %, erschossen 3 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 87 % | 25,5 | 11,6 | 2,9 | 84 % | 0,1 |
| rastet nie | 59 % | 25,2 | 11,0 | 2,8 | 43 % | 0,8 |
| füttert nie | 0 % | 16,2 | 13,5 | 0,4 | 0 % | 0,8 |
| eilt immer | 45 % | 26,0 | 9,3 | 3,3 | 37 % | 0,5 |
| achtet nicht auf die Balance | 37 % | 26,0 | 10,0 | 4,5 | 34 % | 0,8 |
| baut keine Verteidigung | 82 % | 25,7 | 10,2 | 6,4 | 86 % | 0,2 |
| verzichtet auf den Pechkessel | 86 % | 25,5 | 11,6 | 2,9 | 84 % | 0,1 |
| ruft nie jemanden zurück | 78 % | 25,8 | 11,6 | 2,6 | 80 % | 0,2 |
| nimmt immer den kurzen Weg | 33 % | 20,4 | 5,5 | 6,4 | 32 % | 0,6 |
| opfert ein Mal am Blutaltar | 90 % | 25,0 | 10,3 | 2,9 | 89 % | 0,1 |

## Landschaften

Der sorgfältige Spieler mit einer festen Regel für jede Gabelung, in denselben Welten.

| Er wählt den Weg … | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nach Lage | 100 | 87 % | 25,3 | 11,6 | 2,9 | 84 % | 1418 |
| immer Weideland | 100 | 85 % | 25,7 | 12,0 | 2,7 | 83 % | 1437 |
| immer Felsenhöhen | 100 | 74 % | 24,7 | 10,9 | 3,1 | 71 % | 1287 |
| immer Ruinen | 100 | 85 % | 26,1 | 12,0 | 2,3 | 85 % | 1407 |
| nie Weideland | 100 | 32 % | 19,7 | 5,4 | 6,2 | 28 % | 677 |
| nie Felsenhöhen | 100 | 88 % | 26,5 | 12,2 | 2,3 | 86 % | 1455 |
| nie Ruinen | 100 | 81 % | 25,5 | 11,6 | 2,7 | 72 % | 1364 |
| viele Landschaften | 100 | 80 % | 24,7 | 11,1 | 3,0 | 78 % | 1341 |

Immer durch die Ruinen, sooft es geht: Leise heißt gehen, stehen und lauschen, laut heißt weitergehen und kämpfen, bis niemand mehr zu wecken ist.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 100 | 85 % | 26,1 | 12,0 | 2,3 | 85 % | 1407 |
| sorgfältig, laut | 100 | 88 % | 24,8 | 9,3 | 6,2 | 93 % | 1425 |
| kriegerisch, leise | 100 | 60 % | 25,3 | 10,1 | 3,0 | 59 % | 1119 |
| kriegerisch, laut | 100 | 86 % | 25,2 | 10,1 | 3,1 | 82 % | 1384 |
| wehrlos, leise | 100 | 80 % | 25,2 | 10,1 | 6,0 | 84 % | 1300 |
| wehrlos, laut | 100 | 28 % | 20,0 | 1,6 | 15,3 | 95 % | 570 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, Tote, wie oft jemand schwer verwundet zusammenbrach, der Mut im Mittel, dazu wie viele Schlafwandler kamen und wie viele davon geweckt wurden, wie oft eine Gruppe aufstand, wie viele Gruppen dann im Mittel kamen und wie oft die Stadt am Ende leer war.

| Spielweise | Minuten | steht | Vorsprung | Tote | schwer verwundet | Mut | Schlafwandler | geweckt | aufgewacht | Gruppen | leer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 3,0 | 21 % | -40 | 0,1 | 0,1 | 75 % | 0,9 | 11 % | 1 % | 2,0 | 0 % |
| sorgfältig, laut | 2,7 | 24 % | -25 | 0,4 | 1,7 | 71 % | 0,5 | 97 % | 99 % | 2,3 | 95 % |
| kriegerisch, leise | 3,0 | 20 % | -37 | 0,2 | 0,0 | 72 % | 0,8 | 14 % | 1 % | 2,0 | 0 % |
| kriegerisch, laut | 2,7 | 22 % | -23 | 0,1 | 0,5 | 71 % | 0,6 | 96 % | 99 % | 2,2 | 99 % |
| wehrlos, leise | 2,9 | 20 % | -37 | 0,2 | 0,1 | 74 % | 0,8 | 7 % | 2 % | 2,0 | 0 % |
| wehrlos, laut | 2,4 | 19 % | -12 | 4,5 | 7,3 | 64 % | 0,5 | 89 % | 99 % | 2,2 | 53 % |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,1 (0,1) | 0,0 (0,0) | 0,3 (0,0) |
| sorgfältig, laut | 0,1 (2,7) | 0,0 (0,0) | 0,2 (0,9) | 0,0 (0,0) | 0,7 (2,4) | 0,0 (0,0) | 4,1 (8,3) |
| kriegerisch, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,5 (0,1) | 0,0 (0,0) | 0,3 (0,2) |
| kriegerisch, laut | 0,0 (0,4) | 0,0 (0,0) | 0,1 (0,3) | 0,0 (0,0) | 0,1 (0,8) | 0,0 (0,0) | 1,6 (5,2) |
| wehrlos, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,4 (0,2) | 0,0 (0,0) | 0,2 (0,1) |
| wehrlos, laut | 0,0 (5,7) | 0,0 (0,0) | 2,8 (6,2) | 0,0 (0,0) | 6,4 (8,5) | 0,0 (0,0) | 6,9 (9,1) |

Mittel je Wegstück, nur die Wegstücke 3 bis 7. »Steht« ist der Anteil der Zeit, in der das Tier rastet oder liegt. Bei den Vorräten steht, was gesammelt wurde, und in Klammern, wie sich das Lager verändert hat. Kraft, Gesundheit und Zorn (im Mittel) in Prozentpunkten, Vorsprung in Sekunden.

| Spielweise | Landschaft | Anteil | Minuten | steht | Holz | Stein | Nahrung | Kräuter | Kraft | Gesundheit | Vorsprung | Leute | Tote | Kämpfe | Zorn | Schütteln | endet hier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 54 % | 4,3 | 24 % | 27 (+1) | 2 (-1) | 92 (+11) | 1 (-1) | +2 | -2 | -39 | 0,2 | 0,8 | 1,1 | 3,2 | 0,0 | 2 % |
| sorgfältig | Felsenhöhen | 16 % | 2,6 | 24 % | 7 (-3) | 5 (+3) | 16 (-14) | 1 (+0) | -4 | -4 | -35 | 0,3 | 0,2 | 0,9 | 3,7 | 0,0 | 1 % |
| sorgfältig | Ruinen | 30 % | 2,9 | 19 % | 14 (+3) | 7 (+5) | 41 (-12) | 0 (-1) | -2 | -1 | -30 | 0,6 | 0,1 | 0,2 | 2,2 | 0,0 | 1 % |
| Neuling | Weideland | 37 % | 4,3 | 25 % | 34 (+4) | 2 (-2) | 87 (+2) | 1 (+1) | 0 | -7 | -42 | 0,6 | 0,5 | 1,1 | 9,7 | 0,2 | 7 % |
| Neuling | Felsenhöhen | 30 % | 2,7 | 23 % | 5 (-4) | 4 (+3) | 34 (-11) | 2 (+2) | -15 | -13 | -38 | 0,1 | 0,3 | 0,9 | 11,3 | 0,2 | 9 % |
| Neuling | Ruinen | 33 % | 3,3 | 24 % | 14 (+2) | 5 (+3) | 50 (-10) | 1 (+1) | +7 | -11 | -48 | 0,4 | 0,3 | 0,9 | 7,7 | 0,3 | 6 % |

Befehle je Minute auf denselben Wegstücken. Schläge sind Stomp, Horn Toss, Roar und Shake them off.

| Spielweise | Landschaft | Rast | Eile | Füttern | Kraulen | Schläge | Festhalten | Marken | Horn | Bauen | Straßenfeuer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 0,62 | 0,01 | 0,72 | 1,86 | 0,57 | 0,06 | 1,83 | 0,10 | 0,26 | 0,05 |
| sorgfältig | Felsenhöhen | 0,39 | 0,01 | 0,51 | 1,95 | 0,79 | 0,04 | 1,13 | 0,11 | 0,15 | 0,03 |
| sorgfältig | Ruinen | 0,59 | 0,01 | 0,59 | 1,75 | 0,21 | 0,34 | 1,25 | 0,00 | 0,17 | 0,05 |
| Neuling | Weideland | 0,51 | 0,03 | 0,60 | 1,35 | 0,57 | 0,11 | 1,96 | 0,08 | 0,35 | 0,06 |
| Neuling | Felsenhöhen | 0,31 | 0,02 | 0,55 | 1,79 | 0,64 | 0,12 | 1,42 | 0,10 | 0,12 | 0,05 |
| Neuling | Ruinen | 0,48 | 0,04 | 0,51 | 1,51 | 0,25 | 0,17 | 1,27 | 0,13 | 0,18 | 0,06 |

- **Weideland und Felsenhöhen**: 3 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Marken, Bauen.
- **Weideland und Ruinen**: 2 von 10 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Festhalten.
- **Felsenhöhen und Ruinen**: 4 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Schläge, Festhalten, Horn.

Der Gabelungsversuch: Der sorgfältige Spieler reist, und an jeder Gabelung wird derselbe Stand mit jedem Weg 4 Mal zu Ende gespielt. »Punkte« und »Ankunft« (von 100) sagen, was der erste Weg im Mittel mehr brachte, »gut gewählt«, wie oft der Spieler den besseren nahm.

| Lage | Gabelungen | besser: die erste | die zweite | Punkte | Ankunft | gut gewählt |
| --- | --- | --- | --- | --- | --- | --- |
| **Weideland oder Felsenhöhen** | 106 | 67 % | 32 % | +102 | +4 | 60 % |
| **Weideland oder Ruinen** | 61 | 51 % | 49 % | +14 | +1 | 52 % |
| **Felsenhöhen oder Ruinen** | 181 | 44 % | 55 % | -18 | -1 | 54 % |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 1,9 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 77 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 3,8 je Partie (70 % treffen), Horn Toss 2,6 je Partie (88 % treffen), Roar 1,7 je Partie (80 % treffen), Shake them off 0,6 je Partie (62 % treffen).
- **Der Pechkessel:** In 194 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 74 % davon wird gegossen und trifft im Mittel 2,3 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 1,6, Neuling 1,5, gierig 4,6, Raser 2,1, Baumeister 2,4, kriegerisch 1,0, roter Weg 1,5, Blutrausch 0,7, planlos 0,7.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (91 von 91), Crimson auf Wegstück 5 (88 von 91), zum Red Colossus auf Wegstück 7 (60 von 91).
- **Der Wurm** kommt in 548 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 18 von 78, Neuling 0 von 36, gierig 0 von 21, Raser 5 von 28, nur die Stadt 1 von 15, kriegerisch 11 von 75, roter Weg 10 von 85.

## Was vorgekommen ist

alle 25 Befehle, alle 15 Gebäude, alle 10 Angreifer, 16 von 18 Todesarten (nie: LeftBehind, Fever), alle 21 Begegnungen, alle 63 Antworten, alle 68 Ausgänge.
