# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: roter Weg 95, sorgfältig 93, kriegerisch 82, Neuling 36, Raser 34, nur die Stadt 27, gierig 20, Baumeister 2, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 94 auf bis zu 4 (»füttert nie«). Am ehesten verzeiht das Spiel »opfert ein Mal am Blutaltar«: 94 kommen an, mit 2,9 statt 1,9 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 98 % nach Minute 12 und nach im Mittel 12 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Ausbau | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 93 | 0 | 5 | 1 | 25,2 | 14 (14) | 1 (1) | 99 % | 17 | 1,6 | 5 | 0,1 + 0,7 |
| Neuling | 91 | 36 | 0 | 57 | 7 | 24,2 | 13 (12) | 1 (1) | 87 % | 14 | 1,8 | 5 | 1,5 + 1,4 |
| gierig | 91 | 20 | 0 | 78 | 2 | 24,8 | 17 (16) | 1 (3) | 96 % | 16 | 2,0 | 5 | 1,4 + 1,1 |
| Raser | 91 | 34 | 0 | 42 | 24 | 25,0 | 10 (8) | 2 (4) | 91 % | 15 | 0,4 | 6 | 0,4 + 0,7 |
| nur die Stadt | 91 | 27 | 0 | 56 | 16 | 24,8 | 11 (7) | 1 (6) | 97 % | 6 | 1,7 | 5 | 3,0 + 2,1 |
| Baumeister | 91 | 2 | 0 | 92 | 5 | 22,5 | 5 (15) | 2 (3) | 42 % | 18 | 5,4 | 4 | 1,3 + 1,0 |
| kriegerisch | 91 | 82 | 0 | 13 | 4 | 24,7 | 11 (10) | 2 (2) | 96 % | 16 | 1,7 | 8 | 0,3 + 0,6 |
| roter Weg | 91 | 95 | 64 | 2 | 3 | 25,0 | 10 (10) | 5 (6) | 51 % | 14 | 1,7 | 8 | 0,7 + 1,4 |
| Blutrausch | 91 | 0 | 0 | 84 | 16 | 10,3 | – (8) | – (5) | – | 9 | 0,0 | 1 | 5,0 + 3,9 |
| planlos | 91 | 0 | 0 | 5 | 95 | 8,8 | – (0) | – (6) | – | 2 | 0,5 | 1 | 0,4 + 0,4 |
| tut nichts | 91 | 0 | 0 | 18 | 82 | 12,5 | – (0) | – (6) | – | 2 | 0,0 | 2 | 6,0 + 4,3 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ▁  ▃  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ·  ▃  █  ▆  ·  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ·  ▅  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ·  ·  ▄  ▇  █  ▃  ·  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ·  █  ▇  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▃  █  █  ▅  ·  ·  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ▁  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ▁  ·  ▂  ▂  ▅  █  ▂  ·  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ▂  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▂  ▅  █  ▁  ·  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  █  █  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▅  █  ▆  ▁  ·  ·  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ·  ▄  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▂  ▇  █  ▃  ·  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ·  ▄  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ·  █  ▆  ·  ·  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  ▆  █  ▄  ▂  ▁  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  █  ▅  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ▄  █  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 1,9 | verhungert 26 %, fortgegangen 22 %, erschlagen 20 %, erschossen 9 %, Wurm 9 % |
| Neuling | 2,6 | erschlagen 43 %, verhungert 13 %, Wurm 12 %, erfroren 11 %, erschossen 10 % |
| gierig | 4,5 | verhungert 39 %, erfroren 28 %, erschlagen 14 %, fortgegangen 12 %, erschossen 3 % |
| Raser | 5,4 | erschlagen 59 %, erfroren 18 %, erschossen 6 %, Wurm 5 %, verhungert 5 % |
| nur die Stadt | 6,7 | erschlagen 37 %, erfroren 34 %, fortgegangen 8 %, erschossen 8 %, Wurm 4 % |
| Baumeister | 5,1 | erschlagen 48 %, erfroren 34 %, fortgegangen 5 %, Wurm 4 %, erschossen 3 % |
| kriegerisch | 3,5 | erschlagen 47 %, verhungert 29 %, fortgegangen 10 %, Wurm 5 %, Verrat 4 % |
| roter Weg | 5,7 | geopfert 76 %, erschlagen 7 %, fortgegangen 5 %, Wurm 4 %, verschlungen 2 % |
| Blutrausch | 5,9 | geopfert 71 %, erschlagen 20 %, verhungert 4 %, fortgegangen 2 %, verschlungen 1 % |
| planlos | 6,0 | verhungert 87 %, erschlagen 4 %, erfroren 2 %, fortgegangen 2 %, gestürzt 1 % |
| tut nichts | 5,6 | erschlagen 58 %, verhungert 34 %, fortgegangen 3 %, gestürzt 3 %, erschossen 2 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 94 % | 25,2 | 13,3 | 1,9 | 89 % | 0,1 |
| rastet nie | 74 % | 24,9 | 12,6 | 2,3 | 57 % | 0,5 |
| füttert nie | 4 % | 16,0 | 14,1 | 0,4 | 3 % | 0,6 |
| eilt immer | 35 % | 26,1 | 9,0 | 4,1 | 31 % | 0,6 |
| achtet nicht auf die Balance | 43 % | 25,9 | 10,9 | 4,1 | 42 % | 0,7 |
| baut keine Verteidigung | 83 % | 25,3 | 11,4 | 5,8 | 84 % | 0,1 |
| verzichtet auf den Pechkessel | 94 % | 25,2 | 13,4 | 1,9 | 90 % | 0,1 |
| ruft nie jemanden zurück | 87 % | 25,4 | 13,4 | 2,0 | 81 % | 0,2 |
| nimmt immer den kurzen Weg | 62 % | 21,2 | 8,5 | 4,3 | 47 % | 0,5 |
| opfert ein Mal am Blutaltar | 94 % | 25,0 | 11,1 | 2,9 | 91 % | 0,1 |

## Landschaften

Der sorgfältige Spieler mit einer festen Regel für jede Gabelung, in denselben Welten.

| Er wählt den Weg … | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nach Lage | 100 | 94 % | 25,4 | 13,3 | 1,9 | 89 % | 1583 |
| immer Weideland | 100 | 91 % | 25,7 | 13,4 | 2,3 | 88 % | 1567 |
| immer Felsenhöhen | 100 | 77 % | 24,8 | 12,2 | 2,3 | 68 % | 1364 |
| immer Ruinen | 100 | 92 % | 26,1 | 13,8 | 1,8 | 86 % | 1578 |
| nie Weideland | 100 | 57 % | 20,7 | 8,4 | 4,2 | 40 % | 988 |
| nie Felsenhöhen | 100 | 92 % | 26,5 | 13,8 | 1,9 | 87 % | 1587 |
| nie Ruinen | 100 | 72 % | 25,7 | 11,6 | 3,2 | 63 % | 1316 |
| viele Landschaften | 100 | 87 % | 24,8 | 12,1 | 2,5 | 84 % | 1461 |

Immer durch die Ruinen, sooft es geht: Leise heißt gehen, stehen und lauschen, spät erst dann stillstehen, wenn sie zwischen uns sind, laut heißt weitergehen und kämpfen, bis niemand mehr zu wecken ist.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 100 | 92 % | 26,1 | 13,8 | 1,8 | 86 % | 1578 |
| sorgfältig, spät | 100 | 90 % | 25,7 | 13,4 | 2,1 | 86 % | 1594 |
| sorgfältig, laut | 100 | 92 % | 24,8 | 10,7 | 6,0 | 94 % | 1515 |
| kriegerisch, leise | 100 | 72 % | 25,8 | 12,2 | 1,8 | 65 % | 1331 |
| kriegerisch, spät | 100 | 70 % | 25,3 | 10,8 | 3,1 | 65 % | 1282 |
| kriegerisch, laut | 100 | 80 % | 25,1 | 10,3 | 4,0 | 76 % | 1366 |
| wehrlos, leise | 100 | 87 % | 25,8 | 13,0 | 4,1 | 84 % | 1512 |
| wehrlos, spät | 100 | 83 % | 25,5 | 12,4 | 4,7 | 80 % | 1518 |
| wehrlos, laut | 100 | 32 % | 20,2 | 2,2 | 16,1 | 95 % | 641 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, Tote, wie oft jemand schwer verwundet zusammenbrach, der Mut im Mittel, dazu wie viele Schlafwandler kamen und wie viele davon geweckt wurden, wie oft eine Gruppe aufstand, wie viele Gruppen dann im Mittel kamen und wie oft die Stadt am Ende leer war.

| Spielweise | Minuten | steht | Vorsprung | Tote | schwer verwundet | Mut | Schlafwandler | geweckt | aufgewacht | Gruppen | leer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 3,0 | 20 % | -39 | 0,1 | 0,0 | 77 % | 0,9 | 13 % | 1 % | 2,0 | 0 % |
| sorgfältig, spät | 2,9 | 26 % | -36 | 0,1 | 0,0 | 74 % | 2,2 | 86 % | 69 % | 1,3 | 0 % |
| sorgfältig, laut | 2,7 | 25 % | -26 | 0,5 | 2,4 | 71 % | 0,5 | 95 % | 100 % | 2,5 | 96 % |
| kriegerisch, leise | 2,9 | 18 % | -32 | 0,1 | 0,0 | 75 % | 0,8 | 14 % | 1 % | 2,0 | 0 % |
| kriegerisch, spät | 2,9 | 24 % | -34 | 0,3 | 0,0 | 70 % | 2,1 | 87 % | 63 % | 1,2 | 1 % |
| kriegerisch, laut | 2,7 | 23 % | -24 | 0,2 | 0,8 | 70 % | 0,5 | 96 % | 99 % | 2,4 | 97 % |
| wehrlos, leise | 3,0 | 21 % | -38 | 0,2 | 0,2 | 77 % | 0,9 | 16 % | 2 % | 2,0 | 0 % |
| wehrlos, spät | 2,9 | 27 % | -39 | 0,1 | 0,0 | 75 % | 2,3 | 88 % | 82 % | 1,3 | 0 % |
| wehrlos, laut | 2,3 | 18 % | -10 | 4,4 | 7,7 | 65 % | 0,5 | 92 % | 100 % | 2,4 | 49 % |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,0) | 0,0 (0,0) | 0,6 (0,5) |
| sorgfältig, spät | 0,0 (0,0) | 0,0 (0,0) | 0,1 (0,0) | 0,0 (0,0) | 0,2 (0,0) | 0,0 (0,0) | 0,3 (0,4) |
| sorgfältig, laut | 0,1 (2,7) | 0,0 (0,0) | 0,3 (1,1) | 0,0 (0,0) | 0,8 (3,8) | 0,0 (0,0) | 3,7 (10,1) |
| kriegerisch, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,1) | 0,0 (0,0) | 0,3 (0,1) |
| kriegerisch, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,6 (0,1) | 0,0 (0,0) | 0,5 (0,2) |
| kriegerisch, laut | 0,0 (0,4) | 0,0 (0,0) | 0,1 (0,4) | 0,0 (0,0) | 0,4 (1,3) | 0,0 (0,0) | 2,1 (6,9) |
| wehrlos, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,3) | 0,0 (0,0) | 0,5 (0,3) |
| wehrlos, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,1) | 0,0 (0,0) | 0,8 (0,7) |
| wehrlos, laut | 0,0 (5,6) | 0,0 (0,0) | 2,9 (6,2) | 0,0 (0,0) | 6,1 (9,3) | 0,0 (0,0) | 7,7 (11,4) |

Mittel je Wegstück, nur die Wegstücke 3 bis 7. »Steht« ist der Anteil der Zeit, in der das Tier rastet oder liegt. Bei den Vorräten steht, was gesammelt wurde, und in Klammern, wie sich das Lager verändert hat. Kraft, Gesundheit und Zorn (im Mittel) in Prozentpunkten, Vorsprung in Sekunden.

| Spielweise | Landschaft | Anteil | Minuten | steht | Holz | Stein | Nahrung | Kräuter | Kraft | Gesundheit | Vorsprung | Leute | Tote | Kämpfe | Zorn | Schütteln | endet hier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 54 % | 4,2 | 23 % | 34 (0) | 2 (-1) | 92 (+6) | 1 (-3) | -2 | -2 | -35 | 0,6 | 0,5 | 1,1 | 3,8 | 0,0 | 0 % |
| sorgfältig | Felsenhöhen | 15 % | 2,6 | 25 % | 11 (0) | 6 (+4) | 17 (-18) | 1 (-1) | -3 | -2 | -35 | 0,6 | 0,1 | 1,0 | 3,7 | 0,0 | 1 % |
| sorgfältig | Ruinen | 31 % | 2,9 | 19 % | 18 (+4) | 7 (+5) | 43 (-1) | 0 (+4) | +8 | -1 | -34 | 0,6 | 0,1 | 0,3 | 1,6 | 0,0 | 0 % |
| Neuling | Weideland | 37 % | 4,3 | 24 % | 39 (+2) | 2 (-3) | 88 (-1) | 1 (+1) | -2 | -6 | -38 | 0,9 | 0,3 | 1,2 | 8,5 | 0,2 | 7 % |
| Neuling | Felsenhöhen | 32 % | 2,7 | 23 % | 8 (-3) | 6 (+4) | 34 (-18) | 1 (+1) | -22 | -11 | -40 | 0,3 | 0,3 | 0,8 | 8,3 | 0,3 | 6 % |
| Neuling | Ruinen | 31 % | 3,3 | 24 % | 17 (+1) | 6 (+4) | 51 (+1) | 1 (+4) | +15 | -11 | -47 | 0,3 | 0,4 | 1,0 | 8,4 | 0,3 | 9 % |

Befehle je Minute auf denselben Wegstücken. Schläge sind Stomp, Horn Toss, Roar und Shake them off.

| Spielweise | Landschaft | Rast | Eile | Füttern | Kraulen | Schläge | Festhalten | Marken | Horn | Bauen | Straßenfeuer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 0,53 | 0,01 | 0,83 | 1,88 | 0,60 | 0,06 | 2,11 | 0,08 | 0,36 | 0,05 |
| sorgfältig | Felsenhöhen | 0,38 | 0,03 | 0,57 | 1,88 | 0,73 | 0,05 | 1,24 | 0,14 | 0,21 | 0,03 |
| sorgfältig | Ruinen | 0,63 | 0,00 | 0,63 | 1,65 | 0,19 | 0,34 | 1,42 | 0,00 | 0,24 | 0,04 |
| Neuling | Weideland | 0,48 | 0,02 | 0,67 | 1,36 | 0,51 | 0,09 | 2,01 | 0,07 | 0,47 | 0,04 |
| Neuling | Felsenhöhen | 0,33 | 0,03 | 0,68 | 1,72 | 0,66 | 0,15 | 1,62 | 0,09 | 0,18 | 0,05 |
| Neuling | Ruinen | 0,47 | 0,05 | 0,47 | 1,47 | 0,23 | 0,20 | 1,32 | 0,11 | 0,27 | 0,06 |

- **Weideland und Felsenhöhen**: 2 von 10 Werten unterscheiden sich um mindestens die Hälfte: Marken, Bauen.
- **Weideland und Ruinen**: 3 von 10 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Festhalten, Bauen.
- **Felsenhöhen und Ruinen**: 4 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Schläge, Festhalten, Horn.

Der Gabelungsversuch: Der sorgfältige Spieler reist, und an jeder Gabelung wird derselbe Stand mit jedem Weg 4 Mal zu Ende gespielt. »Punkte« und »Ankunft« (von 100) sagen, was der erste Weg im Mittel mehr brachte, »gut gewählt«, wie oft der Spieler den besseren nahm.

| Lage | Gabelungen | besser: die erste | die zweite | Punkte | Ankunft | gut gewählt |
| --- | --- | --- | --- | --- | --- | --- |
| **Weideland oder Felsenhöhen** | 108 | 77 % | 23 % | +114 | +6 | 69 % |
| **Weideland oder Ruinen** | 61 | 44 % | 56 % | -36 | -4 | 49 % |
| **Felsenhöhen oder Ruinen** | 181 | 36 % | 64 % | -57 | -2 | 56 % |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 1,9 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 78 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 3,9 je Partie (72 % treffen), Horn Toss 2,7 je Partie (88 % treffen), Roar 1,7 je Partie (80 % treffen), Shake them off 0,6 je Partie (61 % treffen).
- **Der Pechkessel:** In 191 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 76 % davon wird gegossen und trifft im Mittel 2,4 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 1,5, Neuling 1,4, gierig 4,4, Raser 1,9, Baumeister 2,3, kriegerisch 1,1, roter Weg 1,3, Blutrausch 0,6, planlos 0,6.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (90 von 91), Crimson auf Wegstück 4 (88 von 91), zum Red Colossus auf Wegstück 7 (62 von 91).
- **Der Wurm** kommt in 584 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 15 von 85, Neuling 1 von 33, gierig 1 von 18, Raser 1 von 31, nur die Stadt 0 von 25, kriegerisch 7 von 75, roter Weg 14 von 86.

## Was vorgekommen ist

alle 26 Befehle, alle 15 Gebäude, alle 5 Ausbaustufen, alle 10 Angreifer, 16 von 18 Todesarten (nie: Shaken, LeftBehind), alle 21 Begegnungen, alle 63 Antworten, alle 68 Ausgänge.
