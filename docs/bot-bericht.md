# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: roter Weg 89, sorgfältig 88, kriegerisch 67, Raser 40, Neuling 36, nur die Stadt 26, gierig 15, Baumeister 0, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 88 auf bis zu 3 (»füttert nie«). Am ehesten verzeiht das Spiel »opfert ein Mal am Blutaltar«: 94 kommen an, mit 2,9 statt 2,1 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 100 % nach Minute 12 und nach im Mittel 14 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Ausbau | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 88 | 0 | 8 | 4 | 25,5 | 13 (13) | 1 (1) | 97 % | 17 | 1,9 | 5 | 0,2 + 0,7 |
| Neuling | 91 | 36 | 0 | 59 | 4 | 23,9 | 12 (11) | 1 (2) | 84 % | 13 | 1,2 | 5 | 1,5 + 1,5 |
| gierig | 91 | 15 | 0 | 82 | 2 | 24,6 | 15 (15) | 1 (4) | 85 % | 16 | 1,8 | 5 | 1,5 + 1,2 |
| Raser | 91 | 40 | 0 | 32 | 29 | 24,9 | 9 (6) | 4 (6) | 91 % | 16 | 0,4 | 7 | 0,3 + 0,7 |
| nur die Stadt | 91 | 26 | 0 | 56 | 18 | 24,7 | 10 (7) | 2 (6) | 91 % | 7 | 1,8 | 4 | 3,0 + 2,2 |
| Baumeister | 91 | 0 | 0 | 96 | 4 | 22,5 | – (15) | – (3) | – | 18 | 5,5 | 4 | 1,2 + 1,1 |
| kriegerisch | 91 | 67 | 0 | 22 | 11 | 24,5 | 10 (10) | 2 (2) | 93 % | 15 | 1,5 | 7 | 0,5 + 0,6 |
| roter Weg | 91 | 89 | 64 | 5 | 5 | 24,8 | 10 (9) | 5 (6) | 50 % | 13 | 1,8 | 7 | 0,8 + 1,3 |
| Blutrausch | 91 | 0 | 0 | 90 | 10 | 10,5 | – (8) | – (5) | – | 9 | 0,0 | 2 | 4,7 + 3,9 |
| planlos | 91 | 0 | 0 | 3 | 97 | 8,9 | – (0) | – (6) | – | 2 | 0,5 | 1 | 0,5 + 0,4 |
| tut nichts | 91 | 0 | 0 | 15 | 85 | 12,4 | – (0) | – (6) | – | 2 | 0,0 | 2 | 5,9 + 4,2 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ▁  ▁  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▂  ▄  █  █  ·  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ▁  █  █  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▄  ▆  █  ▁  ·  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ▂  █  ▇  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▃  █  █  ▄  ·  ·  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ▃  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▂  ▂  ▄  ▅  █  ▅  ·  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ▃  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▂  ▅  █  ▂  ·  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▅  █  ▅  ▁  ·  ·  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ·  ▅  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▄  ▄  █  ▇  ▃  ·  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ▁  ▅  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▂  ▂  █  ▅  ·  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  █  ▇  ▅  ▂  ▁  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  █  ▇  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ▁  ▃  █  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 2,1 | verhungert 29 %, fortgegangen 20 %, erschlagen 19 %, Wurm 8 %, erfroren 5 % |
| Neuling | 3,4 | erschlagen 31 %, Fieber 20 %, erfroren 12 %, Wurm 11 %, erschossen 7 % |
| gierig | 5,2 | verhungert 40 %, erfroren 29 %, erschlagen 12 %, fortgegangen 9 %, Fieber 4 % |
| Raser | 6,6 | erschlagen 62 %, erfroren 13 %, verhungert 10 %, Wurm 4 %, fortgegangen 3 % |
| nur die Stadt | 6,9 | erfroren 37 %, erschlagen 33 %, erschossen 9 %, fortgegangen 7 %, Wurm 5 % |
| Baumeister | 4,5 | erschlagen 39 %, erfroren 33 %, erschossen 8 %, fortgegangen 6 %, Wurm 5 % |
| kriegerisch | 3,9 | verhungert 39 %, erschlagen 34 %, fortgegangen 12 %, Wurm 3 %, erschossen 3 % |
| roter Weg | 6,2 | geopfert 67 %, erschlagen 9 %, verhungert 5 %, fortgegangen 5 %, verschlungen 4 % |
| Blutrausch | 5,8 | geopfert 73 %, erschlagen 21 %, verhungert 1 %, allein gegangen 1 %, fortgegangen 1 % |
| planlos | 6,0 | verhungert 79 %, erschlagen 8 %, erfroren 4 %, fortgegangen 4 %, geopfert 1 % |
| tut nichts | 5,6 | erschlagen 58 %, verhungert 34 %, fortgegangen 4 %, gestürzt 3 %, erschossen 1 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 88 % | 25,4 | 12,6 | 2,1 | 83 % | 0,2 |
| rastet nie | 64 % | 25,0 | 12,0 | 2,5 | 47 % | 0,7 |
| füttert nie | 3 % | 16,4 | 13,9 | 0,4 | 1 % | 0,7 |
| eilt immer | 45 % | 26,3 | 9,6 | 3,7 | 41 % | 0,5 |
| achtet nicht auf die Balance | 49 % | 26,4 | 10,7 | 3,5 | 44 % | 0,6 |
| baut keine Verteidigung | 78 % | 25,3 | 9,9 | 6,4 | 80 % | 0,2 |
| verzichtet auf den Pechkessel | 89 % | 25,4 | 12,6 | 2,1 | 84 % | 0,1 |
| ruft nie jemanden zurück | 88 % | 25,5 | 12,8 | 2,1 | 84 % | 0,2 |
| geht durch jede Nacht | 86 % | 25,5 | 12,5 | 2,2 | 80 % | 0,1 |
| achtet nicht aufs Wetter | 87 % | 25,3 | 12,7 | 2,1 | 83 % | 0,2 |
| nimmt immer den kurzen Weg | 59 % | 20,8 | 8,8 | 3,5 | 45 % | 0,5 |
| tut nichts gegen das Fieber | 86 % | 25,2 | 11,5 | 3,9 | 82 % | 0,2 |
| opfert ein Mal am Blutaltar | 94 % | 25,2 | 11,2 | 2,9 | 91 % | 0,1 |

## Landschaften

Der sorgfältige Spieler mit einer festen Regel für jede Gabelung, in denselben Welten.

| Er wählt den Weg … | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nach Lage | 100 | 88 % | 25,4 | 12,6 | 2,1 | 83 % | 1496 |
| immer Weideland | 100 | 89 % | 25,6 | 12,9 | 2,1 | 85 % | 1527 |
| immer Felsenhöhen | 100 | 75 % | 24,4 | 10,7 | 3,2 | 72 % | 1291 |
| immer Ruinen | 100 | 92 % | 25,9 | 13,3 | 1,6 | 89 % | 1543 |
| nie Weideland | 100 | 59 % | 20,7 | 9,2 | 3,3 | 48 % | 1060 |
| nie Felsenhöhen | 100 | 95 % | 26,4 | 13,8 | 1,4 | 91 % | 1599 |
| nie Ruinen | 100 | 71 % | 25,2 | 10,6 | 3,5 | 67 % | 1253 |
| viele Landschaften | 100 | 87 % | 24,6 | 12,1 | 2,3 | 82 % | 1466 |

Immer durch die Ruinen, sooft es geht: Leise heißt gehen, stehen und lauschen, spät erst dann stillstehen, wenn sie zwischen uns sind, laut heißt weitergehen und kämpfen, bis niemand mehr zu wecken ist.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 100 | 92 % | 25,9 | 13,3 | 1,6 | 89 % | 1543 |
| sorgfältig, spät | 100 | 82 % | 25,7 | 12,3 | 2,5 | 79 % | 1460 |
| sorgfältig, laut | 100 | 79 % | 24,3 | 8,8 | 6,7 | 91 % | 1307 |
| kriegerisch, leise | 100 | 60 % | 25,1 | 11,4 | 2,4 | 55 % | 1203 |
| kriegerisch, spät | 100 | 65 % | 25,0 | 10,3 | 3,0 | 58 % | 1192 |
| kriegerisch, laut | 100 | 75 % | 24,6 | 9,4 | 4,4 | 75 % | 1256 |
| wehrlos, leise | 100 | 87 % | 25,4 | 12,0 | 4,4 | 89 % | 1475 |
| wehrlos, spät | 100 | 82 % | 25,3 | 11,9 | 4,9 | 81 % | 1445 |
| wehrlos, laut | 100 | 19 % | 19,3 | 1,4 | 14,4 | 93 % | 493 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, Tote, wie oft jemand schwer verwundet zusammenbrach, der Mut im Mittel, dazu wie viele Schlafwandler kamen und wie viele davon geweckt wurden, wie oft eine Gruppe aufstand, wie viele Gruppen dann im Mittel kamen und wie oft die Stadt am Ende leer war.

| Spielweise | Minuten | steht | Vorsprung | Tote | schwer verwundet | Mut | Schlafwandler | geweckt | aufgewacht | Gruppen | leer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 3,0 | 21 % | -38 | 0,1 | 0,1 | 77 % | 0,7 | 16 % | 1 % | 2,0 | 0 % |
| sorgfältig, spät | 3,0 | 28 % | -41 | 0,2 | 0,0 | 76 % | 2,0 | 76 % | 50 % | 1,4 | 0 % |
| sorgfältig, laut | 2,6 | 22 % | -24 | 0,7 | 2,4 | 72 % | 0,5 | 90 % | 99 % | 2,4 | 92 % |
| kriegerisch, leise | 3,1 | 22 % | -41 | 0,4 | 0,1 | 74 % | 0,7 | 18 % | 2 % | 1,8 | 1 % |
| kriegerisch, spät | 3,0 | 28 % | -42 | 0,2 | 0,1 | 74 % | 1,8 | 76 % | 47 % | 1,2 | 0 % |
| kriegerisch, laut | 2,7 | 23 % | -26 | 0,3 | 0,7 | 72 % | 0,5 | 86 % | 94 % | 2,4 | 88 % |
| wehrlos, leise | 3,0 | 21 % | -40 | 0,2 | 0,1 | 78 % | 0,7 | 12 % | 2 % | 2,0 | 0 % |
| wehrlos, spät | 3,0 | 29 % | -45 | 0,2 | 0,0 | 75 % | 2,2 | 79 % | 64 % | 1,2 | 0 % |
| wehrlos, laut | 2,3 | 18 % | -11 | 4,0 | 7,1 | 67 % | 0,5 | 89 % | 98 % | 2,4 | 44 % |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,1) | 0,0 (0,0) | 0,2 (0,1) |
| sorgfältig, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,1) | 0,0 (0,0) | 0,1 (0,1) |
| sorgfältig, laut | 0,0 (3,2) | 0,0 (0,0) | 0,5 (1,4) | 0,0 (0,0) | 1,0 (3,4) | 0,0 (0,0) | 4,0 (9,8) |
| kriegerisch, leise | 0,0 (0,0) | 0,0 (0,0) | 0,1 (0,0) | 0,0 (0,0) | 0,7 (0,1) | 0,0 (0,0) | 0,2 (0,0) |
| kriegerisch, spät | 0,0 (0,0) | 0,0 (0,0) | 0,1 (0,0) | 0,0 (0,0) | 0,3 (0,1) | 0,0 (0,0) | 0,3 (0,4) |
| kriegerisch, laut | 0,0 (0,6) | 0,0 (0,0) | 0,2 (0,4) | 0,0 (0,0) | 0,5 (1,0) | 0,0 (0,0) | 2,0 (6,3) |
| wehrlos, leise | 0,0 (0,0) | 0,0 (0,0) | 0,1 (0,0) | 0,0 (0,0) | 0,4 (0,2) | 0,0 (0,0) | 0,2 (0,2) |
| wehrlos, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,1) | 0,0 (0,0) | 0,7 (0,4) |
| wehrlos, laut | 0,0 (5,3) | 0,0 (0,0) | 3,1 (6,2) | 0,0 (0,0) | 5,1 (8,3) | 0,0 (0,0) | 6,1 (7,8) |

Mittel je Wegstück, nur die Wegstücke 3 bis 7. »Steht« ist der Anteil der Zeit, in der das Tier rastet oder liegt. Bei den Vorräten steht, was gesammelt wurde, und in Klammern, wie sich das Lager verändert hat. Kraft, Gesundheit und Zorn (im Mittel) in Prozentpunkten, Vorsprung in Sekunden.

| Spielweise | Landschaft | Anteil | Minuten | steht | Holz | Stein | Nahrung | Kräuter | Kraft | Gesundheit | Vorsprung | Leute | Tote | Kämpfe | Zorn | Schütteln | endet hier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 54 % | 4,1 | 20 % | 35 (+4) | 2 (0) | 94 (+4) | 1 (-3) | -15 | -1 | -27 | 0,5 | 0,5 | 1,0 | 3,4 | 0,0 | 1 % |
| sorgfältig | Felsenhöhen | 15 % | 2,6 | 22 % | 10 (-3) | 5 (+3) | 21 (-15) | 0 (-1) | -4 | -3 | -33 | 0,5 | 0,1 | 1,0 | 4,9 | 0,0 | 0 % |
| sorgfältig | Ruinen | 31 % | 2,9 | 20 % | 17 (+1) | 7 (+5) | 39 (+0) | 0 (+5) | +12 | 0 | -33 | 0,6 | 0,1 | 0,3 | 2,1 | 0,0 | 0 % |
| Neuling | Weideland | 33 % | 4,3 | 23 % | 36 (+1) | 1 (-4) | 86 (-5) | 1 (+1) | -12 | -8 | -40 | 0,5 | 0,7 | 1,1 | 9,5 | 0,2 | 7 % |
| Neuling | Felsenhöhen | 33 % | 2,8 | 20 % | 7 (-4) | 5 (+4) | 35 (-18) | 1 (+1) | -20 | -12 | -36 | 0,3 | 0,4 | 0,9 | 10,3 | 0,2 | 6 % |
| Neuling | Ruinen | 34 % | 3,1 | 25 % | 18 (+2) | 6 (+4) | 53 (+1) | 0 (+4) | +15 | -8 | -46 | 0,5 | 0,3 | 0,7 | 8,9 | 0,2 | 9 % |

Befehle je Minute auf denselben Wegstücken. Schläge sind Stomp, Horn Toss, Roar und Shake them off.

| Spielweise | Landschaft | Rast | Eile | Füttern | Kraulen | Schläge | Festhalten | Marken | Horn | Bauen | Straßenfeuer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 0,81 | 0,04 | 0,92 | 1,90 | 0,59 | 0,30 | 2,12 | 0,08 | 0,34 | 0,05 |
| sorgfältig | Felsenhöhen | 0,53 | 0,04 | 0,58 | 2,12 | 0,98 | 0,39 | 1,28 | 0,14 | 0,18 | 0,03 |
| sorgfältig | Ruinen | 0,72 | 0,01 | 0,58 | 1,67 | 0,21 | 0,37 | 1,30 | 0,00 | 0,26 | 0,04 |
| Neuling | Weideland | 0,54 | 0,03 | 0,69 | 1,37 | 0,53 | 0,13 | 2,13 | 0,06 | 0,44 | 0,03 |
| Neuling | Felsenhöhen | 0,33 | 0,03 | 0,70 | 1,77 | 0,75 | 0,18 | 1,57 | 0,13 | 0,17 | 0,05 |
| Neuling | Ruinen | 0,55 | 0,06 | 0,54 | 1,54 | 0,15 | 0,15 | 1,29 | 0,09 | 0,28 | 0,06 |

- **Weideland und Felsenhöhen**: 5 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Füttern, Schläge, Marken, Bauen.
- **Weideland und Ruinen**: 3 von 10 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Schläge, Marken.
- **Felsenhöhen und Ruinen**: 2 von 10 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Horn.

Der Gabelungsversuch: Der sorgfältige Spieler reist, und an jeder Gabelung wird derselbe Stand mit jedem Weg 4 Mal zu Ende gespielt. »Punkte« und »Ankunft« (von 100) sagen, was der erste Weg im Mittel mehr brachte, »gut gewählt«, wie oft der Spieler den besseren nahm.

| Lage | Gabelungen | besser: die erste | die zweite | Punkte | Ankunft | gut gewählt |
| --- | --- | --- | --- | --- | --- | --- |
| **Weideland oder Felsenhöhen** | 106 | 68 % | 32 % | +84 | +3 | 62 % |
| **Weideland oder Ruinen** | 62 | 61 % | 39 % | +56 | +2 | 61 % |
| **Felsenhöhen oder Ruinen** | 181 | 41 % | 58 % | -35 | -1 | 55 % |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 1,5 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 66 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 3,9 je Partie (71 % treffen), Horn Toss 2,5 je Partie (87 % treffen), Roar 1,9 je Partie (74 % treffen), Shake them off 0,7 je Partie (63 % treffen).
- **Der Pechkessel:** In 202 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 76 % davon wird gegossen und trifft im Mittel 2,2 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 1,5, Neuling 1,3, gierig 4,0, Raser 1,4, Baumeister 2,3, kriegerisch 1,1, roter Weg 1,2, Blutrausch 0,3, planlos 0,6.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (91 von 91), Crimson auf Wegstück 4 (88 von 91), zum Red Colossus auf Wegstück 7 (66 von 91).
- **Der Wurm** kommt in 558 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 12 von 80, Neuling 1 von 33, gierig 0 von 14, Raser 4 von 36, nur die Stadt 1 von 24, kriegerisch 4 von 61, roter Weg 12 von 81.

## Was vorgekommen ist

alle 27 Befehle, alle 15 Gebäude, 5 von 6 Ausbaustufen (nie: Lodge), alle 10 Angreifer, 18 von 20 Todesarten (nie: Shaken, LeftBehind), alle 22 Begegnungen, alle 66 Antworten, alle 71 Ausgänge.
