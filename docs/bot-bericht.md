# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: roter Weg 93, sorgfältig 90, kriegerisch 76, Raser 45, Neuling 37, gierig 25, nur die Stadt 25, Baumeister 1, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 91 auf bis zu 0 (»füttert nie«). Am ehesten verzeiht das Spiel »opfert ein Mal am Blutaltar«: 96 kommen an, mit 2,6 statt 2,0 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 100 % nach Minute 12 und nach im Mittel 11 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 90 | 0 | 8 | 2 | 25,8 | 13 (13) | 1 (1) | 95 % | 17 | 5 | 0,1 + 0,9 |
| Neuling | 91 | 37 | 0 | 60 | 2 | 24,3 | 13 (13) | 1 (2) | 83 % | 13 | 6 | 1,6 + 1,5 |
| gierig | 91 | 25 | 0 | 73 | 2 | 24,9 | 15 (14) | 1 (3) | 96 % | 16 | 5 | 1,3 + 1,2 |
| Raser | 91 | 45 | 0 | 36 | 19 | 24,9 | 10 (8) | 4 (5) | 94 % | 16 | 6 | 0,4 + 0,6 |
| nur die Stadt | 91 | 25 | 0 | 58 | 16 | 25,0 | 10 (8) | 2 (6) | 90 % | 7 | 4 | 3,0 + 2,2 |
| Baumeister | 91 | 1 | 0 | 92 | 7 | 21,6 | 10 (13) | 6 (3) | 75 % | 18 | 3 | 1,4 + 1,0 |
| kriegerisch | 91 | 76 | 0 | 16 | 8 | 24,9 | 11 (10) | 1 (2) | 95 % | 16 | 7 | 0,3 + 0,8 |
| roter Weg | 91 | 93 | 74 | 4 | 2 | 24,4 | 8 (9) | 6 (6) | 52 % | 14 | 7 | 0,8 + 1,4 |
| Blutrausch | 91 | 0 | 0 | 84 | 16 | 10,3 | – (7) | – (5) | – | 10 | 2 | 4,7 + 3,8 |
| planlos | 91 | 0 | 0 | 3 | 97 | 9,1 | – (0) | – (6) | – | 2 | 1 | 0,6 + 0,4 |
| tut nichts | 91 | 0 | 0 | 16 | 84 | 12,4 | – (0) | – (6) | – | 2 | 2 | 5,8 + 4,3 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ·  ▃  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ·  ▄  ▄  █  ·  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ·  ▆  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▃  █  █  ▃  ·  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ·  █  ▇  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▂  ▄  █  ▇  ▅  ▁  ·  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ▃  █  ▂  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▂  ▃  ▆  █  ▂  ·  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ▁  █  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▁  ▅  █  ▁  ·  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  █  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▂  ▇  █  ▄  ·  ·  ·  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ·  ▄  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▃  █  ▇  ▃  ·  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ▁  █  █  ▁  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▂  ·  ·  █  ·  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ▅  █  ▃  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  █  █  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ▁  ▃  █  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 2,0 | fortgegangen 24 %, verhungert 22 %, erschlagen 16 %, erschossen 10 %, Wurm 9 % |
| Neuling | 2,4 | erschlagen 32 %, Wurm 21 %, verhungert 16 %, erfroren 14 %, erschossen 5 % |
| gierig | 5,0 | verhungert 49 %, erfroren 24 %, fortgegangen 11 %, erschlagen 8 %, Wurm 2 % |
| Raser | 5,9 | erschlagen 60 %, erfroren 18 %, verhungert 7 %, Wurm 5 %, fortgegangen 4 % |
| nur die Stadt | 6,5 | erschlagen 42 %, erfroren 33 %, erschossen 7 %, fortgegangen 6 %, Wurm 5 % |
| Baumeister | 4,8 | erschlagen 58 %, erfroren 25 %, erschossen 5 %, verhungert 4 %, fortgegangen 4 % |
| kriegerisch | 3,5 | erschlagen 41 %, verhungert 36 %, fortgegangen 10 %, erfroren 4 %, Wurm 3 % |
| roter Weg | 6,0 | geopfert 77 %, erschlagen 5 %, verschlungen 5 %, fortgegangen 4 %, Wurm 3 % |
| Blutrausch | 6,5 | geopfert 65 %, erschlagen 28 %, verhungert 3 %, verschlungen 1 %, fortgegangen 1 % |
| planlos | 6,0 | verhungert 84 %, erschlagen 6 %, erfroren 3 %, fortgegangen 3 %, geopfert 2 % |
| tut nichts | 5,5 | erschlagen 58 %, verhungert 34 %, fortgegangen 4 %, gestürzt 3 %, erschossen 1 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 91 % | 25,8 | 12,4 | 2,0 | 85 % | 0,1 |
| rastet nie | 66 % | 25,0 | 12,2 | 2,0 | 46 % | 0,5 |
| füttert nie | 0 % | 15,8 | 13,4 | 0,2 | 0 % | 0,6 |
| eilt immer | 39 % | 26,1 | 9,0 | 3,8 | 34 % | 0,4 |
| achtet nicht auf die Balance | 44 % | 26,2 | 10,4 | 4,0 | 42 % | 0,7 |
| baut keine Verteidigung | 86 % | 25,3 | 11,2 | 4,9 | 85 % | 0,2 |
| verzichtet auf den Pechkessel | 91 % | 25,8 | 12,4 | 2,0 | 85 % | 0,1 |
| ruft nie jemanden zurück | 88 % | 25,4 | 12,5 | 2,0 | 84 % | 0,1 |
| geht durch jede Nacht | 89 % | 25,6 | 12,6 | 2,1 | 81 % | 0,1 |
| achtet nicht aufs Wetter | 87 % | 25,2 | 12,3 | 1,7 | 84 % | 0,1 |
| nimmt immer den kurzen Weg | 58 % | 20,8 | 9,0 | 3,2 | 43 % | 0,6 |
| opfert ein Mal am Blutaltar | 96 % | 25,2 | 10,8 | 2,6 | 93 % | 0,1 |

## Landschaften

Der sorgfältige Spieler mit einer festen Regel für jede Gabelung, in denselben Welten.

| Er wählt den Weg … | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nach Lage | 100 | 91 % | 25,4 | 12,4 | 2,0 | 85 % | 1493 |
| immer Weideland | 100 | 90 % | 25,8 | 12,5 | 2,0 | 85 % | 1488 |
| immer Felsenhöhen | 100 | 74 % | 24,6 | 10,9 | 2,7 | 68 % | 1272 |
| immer Ruinen | 100 | 92 % | 25,9 | 12,5 | 2,0 | 85 % | 1482 |
| nie Weideland | 100 | 57 % | 20,7 | 8,9 | 3,4 | 45 % | 1018 |
| nie Felsenhöhen | 100 | 93 % | 26,3 | 12,9 | 1,8 | 88 % | 1520 |
| nie Ruinen | 100 | 68 % | 25,7 | 11,4 | 2,6 | 60 % | 1267 |
| viele Landschaften | 100 | 93 % | 24,6 | 12,1 | 2,0 | 88 % | 1500 |

Immer durch die Ruinen, sooft es geht: Leise heißt gehen, stehen und lauschen, spät erst dann stillstehen, wenn sie zwischen uns sind, laut heißt weitergehen und kämpfen, bis niemand mehr zu wecken ist.

| Spielweise | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 100 | 92 % | 25,9 | 12,5 | 2,0 | 85 % | 1482 |
| sorgfältig, spät | 100 | 83 % | 25,4 | 12,2 | 2,1 | 77 % | 1453 |
| sorgfältig, laut | 100 | 87 % | 24,8 | 9,7 | 5,5 | 91 % | 1408 |
| kriegerisch, leise | 100 | 72 % | 25,7 | 12,0 | 1,6 | 63 % | 1300 |
| kriegerisch, spät | 100 | 67 % | 25,4 | 10,5 | 2,8 | 62 % | 1221 |
| kriegerisch, laut | 100 | 79 % | 25,2 | 10,2 | 3,9 | 73 % | 1314 |
| wehrlos, leise | 100 | 82 % | 25,6 | 11,3 | 5,0 | 84 % | 1392 |
| wehrlos, spät | 100 | 81 % | 25,0 | 10,9 | 5,1 | 85 % | 1412 |
| wehrlos, laut | 100 | 28 % | 19,3 | 1,9 | 14,3 | 95 % | 581 |

Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, Tote, wie oft jemand schwer verwundet zusammenbrach, der Mut im Mittel, dazu wie viele Schlafwandler kamen und wie viele davon geweckt wurden, wie oft eine Gruppe aufstand, wie viele Gruppen dann im Mittel kamen und wie oft die Stadt am Ende leer war.

| Spielweise | Minuten | steht | Vorsprung | Tote | schwer verwundet | Mut | Schlafwandler | geweckt | aufgewacht | Gruppen | leer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 3,0 | 21 % | -38 | 0,1 | 0,0 | 77 % | 0,7 | 6 % | 1 % | 2,0 | 0 % |
| sorgfältig, spät | 2,9 | 27 % | -39 | 0,1 | 0,0 | 76 % | 2,0 | 83 % | 51 % | 1,2 | 0 % |
| sorgfältig, laut | 2,7 | 24 % | -26 | 0,3 | 2,1 | 74 % | 0,6 | 86 % | 93 % | 2,5 | 90 % |
| kriegerisch, leise | 3,0 | 21 % | -38 | 0,1 | 0,0 | 75 % | 0,8 | 8 % | 0 % | 0,0 | 0 % |
| kriegerisch, spät | 2,9 | 27 % | -39 | 0,3 | 0,0 | 73 % | 1,9 | 76 % | 43 % | 1,2 | 0 % |
| kriegerisch, laut | 2,7 | 22 % | -24 | 0,3 | 0,8 | 72 % | 0,6 | 86 % | 96 % | 2,4 | 92 % |
| wehrlos, leise | 3,0 | 21 % | -39 | 0,1 | 0,1 | 77 % | 0,8 | 10 % | 0 % | 0,0 | 0 % |
| wehrlos, spät | 3,0 | 29 % | -45 | 0,1 | 0,0 | 75 % | 2,2 | 81 % | 63 % | 1,2 | 0 % |
| wehrlos, laut | 2,4 | 19 % | -15 | 4,4 | 7,4 | 67 % | 0,5 | 81 % | 98 % | 2,3 | 46 % |

Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.

| Spielweise | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig, leise | 0,0 (0,0) | 0,0 (0,0) | 0,1 (0,0) | 0,0 (0,0) | 0,2 (0,1) | 0,0 (0,0) | 0,1 (0,0) |
| sorgfältig, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,0) | 0,0 (0,0) | 0,1 (0,0) |
| sorgfältig, laut | 0,0 (2,5) | 0,0 (0,0) | 0,1 (1,0) | 0,0 (0,0) | 0,6 (3,2) | 0,0 (0,0) | 3,5 (9,1) |
| kriegerisch, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,3 (0,1) | 0,0 (0,0) | 0,2 (0,2) |
| kriegerisch, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,6 (0,1) | 0,0 (0,0) | 0,3 (0,1) |
| kriegerisch, laut | 0,0 (0,6) | 0,0 (0,0) | 0,1 (0,3) | 0,0 (0,0) | 0,5 (1,3) | 0,0 (0,0) | 2,2 (7,1) |
| wehrlos, leise | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,2) | 0,0 (0,0) | 0,4 (0,1) |
| wehrlos, spät | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,0 (0,0) | 0,2 (0,1) | 0,0 (0,0) | 0,5 (0,4) |
| wehrlos, laut | 0,0 (5,8) | 0,0 (0,0) | 2,8 (5,9) | 0,0 (0,0) | 6,3 (9,1) | 0,0 (0,0) | 5,8 (9,0) |

Mittel je Wegstück, nur die Wegstücke 3 bis 7. »Steht« ist der Anteil der Zeit, in der das Tier rastet oder liegt. Bei den Vorräten steht, was gesammelt wurde, und in Klammern, wie sich das Lager verändert hat. Kraft, Gesundheit und Zorn (im Mittel) in Prozentpunkten, Vorsprung in Sekunden.

| Spielweise | Landschaft | Anteil | Minuten | steht | Holz | Stein | Nahrung | Kräuter | Kraft | Gesundheit | Vorsprung | Leute | Tote | Kämpfe | Zorn | Schütteln | endet hier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 52 % | 4,1 | 20 % | 31 (+5) | 2 (0) | 90 (+3) | 1 (-3) | -14 | -2 | -30 | 0,3 | 0,6 | 1,1 | 4,1 | 0,0 | 1 % |
| sorgfältig | Felsenhöhen | 18 % | 2,5 | 21 % | 7 (-6) | 6 (+4) | 18 (-20) | 1 (0) | -11 | -2 | -27 | 0,5 | 0,1 | 1,0 | 3,0 | 0,0 | 0 % |
| sorgfältig | Ruinen | 30 % | 2,9 | 20 % | 14 (+3) | 6 (+4) | 40 (+4) | 0 (+4) | +15 | -2 | -33 | 0,5 | 0,1 | 0,3 | 2,9 | 0,0 | 0 % |
| Neuling | Weideland | 37 % | 4,2 | 23 % | 34 (+3) | 1 (-4) | 84 (-4) | 1 (+0) | -9 | -9 | -35 | 0,9 | 0,4 | 1,2 | 10,3 | 0,2 | 8 % |
| Neuling | Felsenhöhen | 30 % | 2,7 | 21 % | 9 (-3) | 6 (+4) | 35 (-17) | 1 (+1) | -20 | -9 | -36 | 0,2 | 0,4 | 0,8 | 8,8 | 0,2 | 6 % |
| Neuling | Ruinen | 32 % | 3,2 | 24 % | 14 (+2) | 6 (+4) | 52 (-2) | 0 (+4) | +10 | -11 | -47 | 0,4 | 0,3 | 0,9 | 9,1 | 0,3 | 8 % |

Befehle je Minute auf denselben Wegstücken. Schläge sind Stomp, Horn Toss, Roar und Shake them off.

| Spielweise | Landschaft | Rast | Eile | Füttern | Kraulen | Schläge | Festhalten | Marken | Horn | Bauen | Straßenfeuer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 0,94 | 0,04 | 0,91 | 1,89 | 0,60 | 0,30 | 1,99 | 0,09 | 0,25 | 0,05 |
| sorgfältig | Felsenhöhen | 0,57 | 0,02 | 0,65 | 1,98 | 0,82 | 0,22 | 1,15 | 0,11 | 0,13 | 0,07 |
| sorgfältig | Ruinen | 0,73 | 0,02 | 0,57 | 1,81 | 0,26 | 0,37 | 1,20 | 0,00 | 0,15 | 0,03 |
| Neuling | Weideland | 0,44 | 0,03 | 0,73 | 1,42 | 0,60 | 0,16 | 2,16 | 0,08 | 0,34 | 0,06 |
| Neuling | Felsenhöhen | 0,37 | 0,03 | 0,69 | 1,52 | 0,65 | 0,15 | 1,61 | 0,10 | 0,18 | 0,04 |
| Neuling | Ruinen | 0,53 | 0,05 | 0,57 | 1,52 | 0,21 | 0,20 | 1,36 | 0,13 | 0,16 | 0,06 |

- **Weideland und Felsenhöhen**: 3 von 10 Werten unterscheiden sich um mindestens die Hälfte: Rast, Marken, Bauen.
- **Weideland und Ruinen**: 4 von 10 Werten unterscheiden sich um mindestens die Hälfte: Füttern, Schläge, Marken, Bauen.
- **Felsenhöhen und Ruinen**: 3 von 10 Werten unterscheiden sich um mindestens die Hälfte: Schläge, Festhalten, Horn.

Der Gabelungsversuch: Der sorgfältige Spieler reist, und an jeder Gabelung wird derselbe Stand mit jedem Weg 4 Mal zu Ende gespielt. »Punkte« und »Ankunft« (von 100) sagen, was der erste Weg im Mittel mehr brachte, »gut gewählt«, wie oft der Spieler den besseren nahm.

| Lage | Gabelungen | besser: die erste | die zweite | Punkte | Ankunft | gut gewählt |
| --- | --- | --- | --- | --- | --- | --- |
| **Weideland oder Felsenhöhen** | 105 | 65 % | 34 % | +73 | +4 | 60 % |
| **Weideland oder Ruinen** | 67 | 45 % | 55 % | +25 | +1 | 58 % |
| **Felsenhöhen oder Ruinen** | 178 | 37 % | 62 % | -52 | -3 | 52 % |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 1,6 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 68 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 3,8 je Partie (71 % treffen), Horn Toss 2,6 je Partie (88 % treffen), Roar 1,8 je Partie (73 % treffen), Shake them off 0,7 je Partie (64 % treffen).
- **Der Pechkessel:** In 167 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 78 % davon wird gegossen und trifft im Mittel 2,4 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 1,6, Neuling 1,6, gierig 4,3, Raser 1,5, Baumeister 2,3, kriegerisch 1,2, roter Weg 0,9, Blutrausch 0,4, planlos 0,7.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (91 von 91), Crimson auf Wegstück 4 (89 von 91), zum Red Colossus auf Wegstück 6 (72 von 91).
- **Der Wurm** kommt in 565 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 21 von 82, Neuling 0 von 34, gierig 2 von 23, Raser 2 von 41, nur die Stadt 1 von 23, kriegerisch 5 von 69, roter Weg 12 von 85.

## Was vorgekommen ist

alle 25 Befehle, alle 15 Gebäude, alle 10 Angreifer, 16 von 18 Todesarten (nie: Shaken, LeftBehind), alle 21 Begegnungen, alle 63 Antworten, alle 68 Ausgänge.
