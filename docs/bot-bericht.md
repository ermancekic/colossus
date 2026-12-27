# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: roter Weg 91, sorgfältig 88, kriegerisch 71, Raser 43, Neuling 34, nur die Stadt 23, gierig 22, Baumeister 1, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 88 auf bis zu 3 (»füttert nie«). Am ehesten verzeiht das Spiel »opfert ein Mal am Blutaltar«: 93 kommen an, mit 2,6 statt 2,2 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 100 % nach Minute 12 und nach im Mittel 12 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Ausbau | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 88 | 0 | 10 | 2 | 25,3 | 14 (13) | 1 (1) | 98 % | 17 | 1,6 | 5 | 0,1 + 0,8 |
| Neuling | 91 | 34 | 0 | 64 | 2 | 24,0 | 13 (12) | 1 (2) | 77 % | 14 | 1,4 | 6 | 1,6 + 1,7 |
| gierig | 91 | 22 | 0 | 77 | 1 | 24,9 | 15 (16) | 1 (3) | 94 % | 16 | 1,9 | 5 | 1,4 + 1,3 |
| Raser | 91 | 43 | 0 | 37 | 20 | 25,1 | 8 (7) | 5 (5) | 90 % | 16 | 0,4 | 6 | 0,4 + 0,7 |
| nur die Stadt | 91 | 23 | 0 | 60 | 16 | 25,0 | 11 (7) | 1 (6) | 97 % | 6 | 1,9 | 5 | 3,0 + 2,2 |
| Baumeister | 91 | 1 | 0 | 95 | 4 | 22,5 | 17 (15) | 10 (3) | 41 % | 18 | 5,6 | 4 | 1,4 + 1,1 |
| kriegerisch | 91 | 71 | 0 | 22 | 7 | 25,1 | 12 (11) | 1 (2) | 93 % | 16 | 1,7 | 7 | 0,4 + 0,7 |
| roter Weg | 91 | 91 | 73 | 7 | 2 | 24,6 | 10 (10) | 6 (6) | 51 % | 14 | 1,8 | 7 | 0,9 + 1,4 |
| Blutrausch | 91 | 0 | 0 | 84 | 16 | 10,3 | – (7) | – (5) | – | 10 | 0,0 | 2 | 4,7 + 3,8 |
| planlos | 91 | 0 | 0 | 3 | 97 | 8,9 | – (0) | – (6) | – | 2 | 0,5 | 1 | 0,4 + 0,4 |
| tut nichts | 91 | 0 | 0 | 16 | 84 | 12,4 | – (0) | – (6) | – | 2 | 0,0 | 2 | 5,8 + 4,3 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ·  ▄  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ·  ▃  ▃  █  ·  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ·  █  ▇  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▃  ▇  █  ▃  ·  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ▁  █  ▆  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▄  █  ▇  ▆  ·  ·  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ▂  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▂  ▃  ▅  █  ▃  ·  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ▁  █  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▁  ▄  █  ▁  ·  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  ·  █  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▅  █  ▆  ▁  ·  ·  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ▁  ▃  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▂  ▃  █  █  ▄  ·  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ▁  ▅  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▂  ·  ▂  █  ·  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ▅  █  ▃  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  █  ▇  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ▁  ▃  █  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 2,1 | fortgegangen 26 %, verhungert 22 %, erschlagen 17 %, Wurm 10 %, erschossen 6 % |
| Neuling | 2,5 | erschlagen 28 %, verhungert 21 %, Wurm 19 %, erfroren 13 %, erschossen 6 % |
| gierig | 4,4 | verhungert 47 %, erfroren 19 %, fortgegangen 12 %, erschlagen 10 %, Wurm 4 % |
| Raser | 6,3 | erschlagen 61 %, erfroren 17 %, verhungert 8 %, fortgegangen 5 %, Wurm 5 % |
| nur die Stadt | 6,7 | erschlagen 40 %, erfroren 37 %, fortgegangen 7 %, erschossen 7 %, gestürzt 3 % |
| Baumeister | 4,5 | erschlagen 37 %, erfroren 35 %, Wurm 7 %, verhungert 7 %, erschossen 6 % |
| kriegerisch | 4,1 | verhungert 45 %, erschlagen 34 %, fortgegangen 9 %, erfroren 4 %, Verrat 3 % |
| roter Weg | 5,9 | geopfert 77 %, erschlagen 5 %, fortgegangen 5 %, verschlungen 4 %, Wurm 2 % |
| Blutrausch | 6,5 | geopfert 65 %, erschlagen 28 %, verhungert 3 %, verschlungen 1 %, fortgegangen 1 % |
| planlos | 6,0 | verhungert 85 %, erschlagen 8 %, erfroren 2 %, fortgegangen 2 %, geopfert 1 % |
| tut nichts | 5,5 | erschlagen 58 %, verhungert 34 %, fortgegangen 4 %, gestürzt 3 %, erschossen 1 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 88 % | 25,3 | 12,9 | 2,2 | 84 % | 0,2 |
| rastet nie | 67 % | 25,2 | 12,7 | 2,2 | 48 % | 0,6 |
| füttert nie | 3 % | 15,9 | 14,1 | 0,2 | 3 % | 0,6 |
| eilt immer | 39 % | 26,3 | 9,3 | 3,5 | 36 % | 0,4 |
| achtet nicht auf die Balance | 37 % | 25,9 | 10,7 | 4,0 | 35 % | 0,7 |
| baut keine Verteidigung | 86 % | 25,3 | 11,8 | 5,2 | 84 % | 0,2 |
| verzichtet auf den Pechkessel | 89 % | 25,3 | 12,9 | 2,1 | 85 % | 0,1 |
| ruft nie jemanden zurück | 86 % | 25,3 | 13,2 | 2,0 | 83 % | 0,2 |
| geht durch jede Nacht | 87 % | 25,9 | 13,2 | 2,2 | 80 % | 0,2 |
| achtet nicht aufs Wetter | 89 % | 25,3 | 12,8 | 2,2 | 85 % | 0,1 |
| nimmt immer den kurzen Weg | 58 % | 20,8 | 8,8 | 3,4 | 43 % | 0,6 |
| opfert ein Mal am Blutaltar | 93 % | 25,3 | 11,3 | 2,6 | 90 % | 0,1 |

## Landschaften

Der sorgfältige Spieler mit einer festen Regel für jede Gabelung, in denselben Welten.

| Er wählt den Weg … | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nach Lage | 100 | 88 % | 25,2 | 12,9 | 2,2 | 84 % | 1509 |
| immer Weideland | 100 | 88 % | 25,7 | 13,3 | 2,1 | 86 % | 1533 |
| immer Felsenhöhen | 100 | 72 % | 24,7 | 10,6 | 3,1 | 66 % | 1248 |
| immer Ruinen | 100 | 88 % | 26,0 | 13,6 | 1,8 | 83 % | 1529 |
| nie Weideland | 100 | 57 % | 20,7 | 8,8 | 3,6 | 44 % | 1016 |
| nie Felsenhöhen | 100 | 89 % | 26,4 | 13,9 | 1,7 | 85 % | 1557 |
| nie Ruinen | 100 | 64 % | 25,7 | 10,8 | 3,4 | 57 % | 1229 |
| viele Landschaften | 100 | 91 % | 24,8 | 12,7 | 2,4 | 86 % | 1523 |

Immer durch die Ruinen, sooft es geht: Leise heißt gehen, stehen und lauschen, spät erst dann stillstehen, wenn sie zwischen uns sind, laut heißt weitergehen und kämpfen, bis niemand mehr zu wecken ist.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 100 | 88 % | 26,0 | 13,6 | 1,8 | 83 % | 1529 |
| sorgfältig, spät | 100 | 86 % | 25,5 | 12,8 | 2,3 | 83 % | 1521 |
| sorgfältig, laut | 100 | 85 % | 24,9 | 9,7 | 6,3 | 91 % | 1404 |
| kriegerisch, leise | 100 | 69 % | 25,6 | 12,4 | 1,6 | 65 % | 1315 |
| kriegerisch, spät | 100 | 63 % | 25,4 | 11,2 | 2,7 | 59 % | 1231 |
| kriegerisch, laut | 100 | 77 % | 25,3 | 10,2 | 4,4 | 73 % | 1303 |
| wehrlos, leise | 100 | 88 % | 26,2 | 13,1 | 4,2 | 84 % | 1523 |
| wehrlos, spät | 100 | 80 % | 25,3 | 11,3 | 5,3 | 85 % | 1438 |
| wehrlos, laut | 100 | 31 % | 19,6 | 2,4 | 14,7 | 94 % | 626 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, Tote, wie oft jemand schwer verwundet zusammenbrach, der Mut im Mittel, dazu wie viele Schlafwandler kamen und wie viele davon geweckt wurden, wie oft eine Gruppe aufstand, wie viele Gruppen dann im Mittel kamen und wie oft die Stadt am Ende leer war.

| Spielweise | Minuten | steht | Vorsprung | Tote | schwer verwundet | Mut | Schlafwandler | geweckt | aufgewacht | Gruppen | leer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 3,0 | 20 % | -37 | 0,1 | 0,0 | 77 % | 0,7 | 7 % | 0 % | 0,0 | 0 % |
| sorgfältig, spät | 2,9 | 27 % | -40 | 0,2 | 0,0 | 76 % | 2,0 | 82 % | 56 % | 1,2 | 0 % |
| sorgfältig, laut | 2,6 | 23 % | -25 | 0,3 | 1,9 | 74 % | 0,5 | 84 % | 94 % | 2,5 | 89 % |
| kriegerisch, leise | 3,0 | 21 % | -39 | 0,1 | 0,0 | 76 % | 0,8 | 10 % | 1 % | 1,0 | 0 % |
| kriegerisch, spät | 2,9 | 27 % | -40 | 0,3 | 0,0 | 74 % | 1,8 | 79 % | 42 % | 1,2 | 0 % |
| kriegerisch, laut | 2,7 | 23 % | -25 | 0,2 | 0,7 | 72 % | 0,6 | 86 % | 94 % | 2,5 | 91 % |
| wehrlos, leise | 3,1 | 21 % | -40 | 0,1 | 0,1 | 78 % | 0,8 | 12 % | 2 % | 2,0 | 0 % |
| wehrlos, spät | 3,0 | 29 % | -44 | 0,2 | 0,0 | 75 % | 2,2 | 81 % | 63 % | 1,2 | 0 % |
| wehrlos, laut | 2,4 | 19 % | -15 | 4,3 | 7,5 | 67 % | 0,5 | 75 % | 98 % | 2,3 | 47 % |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 0,0 (0,0) | 0,0 (0,0) | 0,1 (0,0) | 0,0 (0,0) | 0,1 (0,1) | 0,0 (0,0) | 0,2 (0,1) |
| sorgfältig, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,1) | 0,0 (0,0) | 0,2 (0,0) |
| sorgfältig, laut | 0,0 (2,5) | 0,0 (0,0) | 0,1 (1,0) | 0,0 (0,0) | 0,5 (2,8) | 0,0 (0,0) | 4,4 (10,3) |
| kriegerisch, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,1) | 0,0 (0,0) | 0,3 (0,4) |
| kriegerisch, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,5 (0,1) | 0,0 (0,0) | 0,3 (0,1) |
| kriegerisch, laut | 0,0 (0,6) | 0,0 (0,0) | 0,1 (0,2) | 0,0 (0,0) | 0,4 (1,2) | 0,0 (0,0) | 2,5 (6,7) |
| wehrlos, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,2) | 0,0 (0,0) | 1,1 (1,0) |
| wehrlos, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,1) | 0,0 (0,0) | 0,4 (0,5) |
| wehrlos, laut | 0,0 (5,8) | 0,0 (0,0) | 3,1 (6,0) | 0,0 (0,0) | 5,7 (9,2) | 0,0 (0,0) | 6,1 (8,9) |

Mittel je Wegstück, nur die Wegstücke 3 bis 7. »Steht« ist der Anteil der Zeit, in der das Tier rastet oder liegt. Bei den Vorräten steht, was gesammelt wurde, und in Klammern, wie sich das Lager verändert hat. Kraft, Gesundheit und Zorn (im Mittel) in Prozentpunkten, Vorsprung in Sekunden.

| Spielweise | Landschaft | Anteil | Minuten | steht | Holz | Stein | Nahrung | Kräuter | Kraft | Gesundheit | Vorsprung | Leute | Tote | Kämpfe | Zorn | Schütteln | endet hier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 53 % | 4,1 | 20 % | 35 (+5) | 3 (-1) | 94 (+5) | 1 (-3) | -14 | -2 | -29 | 0,5 | 0,5 | 1,1 | 3,7 | 0,0 | 1 % |
| sorgfältig | Felsenhöhen | 17 % | 2,5 | 21 % | 6 (-7) | 6 (+4) | 17 (-22) | 1 (0) | -9 | -1 | -29 | 0,7 | 0,1 | 0,9 | 2,4 | 0,0 | 0 % |
| sorgfältig | Ruinen | 30 % | 2,9 | 19 % | 17 (+2) | 6 (+4) | 41 (+3) | 0 (+4) | +14 | -1 | -33 | 0,6 | 0,1 | 0,3 | 2,4 | 0,0 | 0 % |
| Neuling | Weideland | 37 % | 4,2 | 23 % | 39 (+3) | 2 (-4) | 84 (-3) | 1 (+0) | -9 | -10 | -34 | 0,9 | 0,4 | 1,2 | 10,2 | 0,2 | 7 % |
| Neuling | Felsenhöhen | 31 % | 2,7 | 21 % | 10 (-3) | 6 (+4) | 36 (-17) | 1 (+1) | -19 | -9 | -36 | 0,2 | 0,3 | 0,8 | 7,9 | 0,1 | 3 % |
| Neuling | Ruinen | 32 % | 3,2 | 23 % | 17 (+0) | 6 (+4) | 51 (-2) | 0 (+4) | +9 | -11 | -46 | 0,4 | 0,3 | 1,0 | 10,1 | 0,3 | 9 % |

Befehle je Minute auf denselben Wegstücken. Schläge sind Stomp, Horn Toss, Roar und Shake them off.

| Spielweise | Landschaft | Rast | Eile | Füttern | Kraulen | Schläge | Festhalten | Marken | Horn | Bauen | Straßenfeuer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 0,90 | 0,05 | 0,93 | 1,88 | 0,58 | 0,30 | 2,15 | 0,08 | 0,34 | 0,05 |
| sorgfältig | Felsenhöhen | 0,54 | 0,02 | 0,64 | 1,88 | 0,79 | 0,20 | 1,34 | 0,13 | 0,21 | 0,03 |
| sorgfältig | Ruinen | 0,71 | 0,01 | 0,57 | 1,81 | 0,25 | 0,35 | 1,34 | 0,00 | 0,23 | 0,03 |
| Neuling | Weideland | 0,46 | 0,03 | 0,73 | 1,40 | 0,60 | 0,16 | 2,33 | 0,07 | 0,44 | 0,06 |
| Neuling | Felsenhöhen | 0,35 | 0,02 | 0,70 | 1,54 | 0,71 | 0,14 | 1,65 | 0,10 | 0,23 | 0,02 |
| Neuling | Ruinen | 0,51 | 0,06 | 0,57 | 1,55 | 0,23 | 0,22 | 1,41 | 0,12 | 0,25 | 0,08 |

- **Weideland und Felsenhöhen**: 4 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Festhalten, Marken, Bauen.
- **Weideland und Ruinen**: 3 von 10 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Schläge, Marken.
- **Felsenhöhen und Ruinen**: 3 von 10 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Festhalten, Horn.

Der Gabelungsversuch: Der sorgfältige Spieler reist, und an jeder Gabelung wird derselbe Stand mit jedem Weg 4 Mal zu Ende gespielt. »Punkte« und »Ankunft« (von 100) sagen, was der erste Weg im Mittel mehr brachte, »gut gewählt«, wie oft der Spieler den besseren nahm.

| Lage | Gabelungen | besser: die erste | die zweite | Punkte | Ankunft | gut gewählt |
| --- | --- | --- | --- | --- | --- | --- |
| **Weideland oder Felsenhöhen** | 103 | 61 % | 39 % | +76 | +3 | 56 % |
| **Weideland oder Ruinen** | 68 | 50 % | 50 % | +51 | +4 | 57 % |
| **Felsenhöhen oder Ruinen** | 179 | 39 % | 61 % | -47 | -3 | 54 % |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 1,6 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 68 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 3,8 je Partie (71 % treffen), Horn Toss 2,6 je Partie (88 % treffen), Roar 1,8 je Partie (73 % treffen), Shake them off 0,6 je Partie (63 % treffen).
- **Der Pechkessel:** In 156 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 76 % davon wird gegossen und trifft im Mittel 2,5 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 1,5, Neuling 1,6, gierig 4,2, Raser 1,6, Baumeister 2,2, kriegerisch 1,3, roter Weg 1,0, Blutrausch 0,4, planlos 0,6.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (91 von 91), Crimson auf Wegstück 4 (89 von 91), zum Red Colossus auf Wegstück 6 (72 von 91).
- **Der Wurm** kommt in 569 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 12 von 80, Neuling 0 von 31, gierig 2 von 20, Raser 3 von 39, nur die Stadt 1 von 21, kriegerisch 7 von 65, roter Weg 10 von 83.

## Was vorgekommen ist

alle 26 Befehle, alle 15 Gebäude, alle 5 Ausbaustufen, alle 10 Angreifer, 16 von 18 Todesarten (nie: Shaken, LeftBehind), alle 21 Begegnungen, alle 63 Antworten, alle 68 Ausgänge.
