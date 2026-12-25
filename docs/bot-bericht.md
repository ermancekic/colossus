# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: sorgfältig 90, roter Weg 87, kriegerisch 86, gierig 51, Neuling 36, Raser 23, Baumeister 15, nur die Stadt 8, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 89 auf bis zu 10 (»füttert nie«). Am ehesten verzeiht das Spiel »opfert ein Mal am Blutaltar«: 96 kommen an, mit 3,4 statt 2,6 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 100 % nach Minute 12 und nach im Mittel 12 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 90 | 0 | 8 | 2 | 28,5 | 12 (12) | 1 (2) | 93 % | 17 | 8 | 0,1 + 0,8 |
| Neuling | 91 | 36 | 0 | 62 | 2 | 25,6 | 10 (11) | 2 (2) | 80 % | 13 | 7 | 1,7 + 1,9 |
| gierig | 91 | 51 | 0 | 48 | 1 | 29,9 | 14 (12) | 2 (3) | 86 % | 16 | 9 | 0,8 + 1,2 |
| Raser | 91 | 23 | 0 | 76 | 1 | 26,4 | 10 (9) | 1 (3) | 87 % | 16 | 6 | 0,5 + 0,7 |
| nur die Stadt | 91 | 8 | 0 | 73 | 20 | 25,4 | 11 (6) | 3 (7) | 90 % | 6 | 6 | 3,3 + 2,3 |
| Baumeister | 91 | 15 | 0 | 77 | 8 | 27,3 | 12 (10) | 3 (5) | 89 % | 18 | 6 | 0,9 + 1,0 |
| kriegerisch | 91 | 86 | 0 | 12 | 2 | 28,6 | 11 (11) | 1 (1) | 94 % | 16 | 9 | 0,2 + 0,8 |
| roter Weg | 91 | 87 | 78 | 10 | 3 | 26,2 | 6 (6) | 7 (8) | 48 % | 14 | 10 | 0,9 + 1,7 |
| Blutrausch | 91 | 0 | 0 | 99 | 1 | 9,8 | – (8) | – (4) | – | 10 | 2 | 4,6 + 4,0 |
| planlos | 91 | 0 | 0 | 5 | 95 | 9,3 | – (0) | – (6) | – | 2 | 1 | 0,9 + 0,5 |
| tut nichts | 91 | 0 | 0 | 12 | 88 | 12,8 | – (0) | – (6) | – | 2 | 2 | 5,9 + 4,0 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ·  ▁  ▂  █  ▄  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ·  ·  ▂  █  █  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ·  ▁  ▇  █  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▄  ▆  █  ▅  ·  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ·  ▁  █  ▇  ▂  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▂  ▂  ▅  █  █  ▅  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ·  ▅  █  ▃  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▁  ▆  █  ▇  ▂  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ·  ▄  █  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▁  ▇  █  ▄  ▂  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  ·  ▃  █  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▂  ▅  █  ▆  ▅  ▁  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ·  ▁  ▃  █  ▅  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▂  ·  ▄  ▇  █  ▂  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ▁  ▂  █  ▇  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▂  ▃  █  ▄  ·  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  █  █  ▆  ▂  ▁  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  █  █  ▃  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ▃  █  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 2,6 | erschlagen 26 %, fortgegangen 22 %, gestürzt 10 %, erschossen 10 %, Wurm 9 % |
| Neuling | 2,7 | erschlagen 34 %, erschossen 21 %, Wurm 10 %, erfroren 9 %, gestürzt 6 % |
| gierig | 4,2 | erfroren 38 %, fortgegangen 20 %, erschlagen 12 %, verhungert 10 %, erschossen 8 % |
| Raser | 4,0 | erfroren 52 %, erschlagen 19 %, fortgegangen 8 %, verhungert 6 %, Wurm 5 % |
| nur die Stadt | 7,9 | erfroren 38 %, erschlagen 36 %, erschossen 8 %, fortgegangen 7 %, gestürzt 3 % |
| Baumeister | 6,3 | erschlagen 44 %, erfroren 27 %, erschossen 8 %, verhungert 7 %, Wurm 5 % |
| kriegerisch | 1,7 | fortgegangen 28 %, verhungert 15 %, erfroren 12 %, erschossen 12 %, Verrat 11 % |
| roter Weg | 7,8 | geopfert 66 %, erschlagen 10 %, verschlungen 6 %, fortgegangen 5 %, erschossen 4 % |
| Blutrausch | 4,9 | geopfert 87 %, verhungert 5 %, erschlagen 4 %, fortgegangen 1 %, Hunde 1 % |
| planlos | 5,9 | verhungert 75 %, erschlagen 10 %, fortgegangen 6 %, erfroren 3 %, geopfert 2 % |
| tut nichts | 5,8 | verhungert 53 %, erschlagen 34 %, erschossen 6 %, fortgegangen 5 %, Krähen 1 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 89 % | 28,5 | 11,9 | 2,6 | 80 % | 0,1 |
| rastet nie | 68 % | 28,9 | 11,3 | 2,7 | 41 % | 0,5 |
| füttert nie | 10 % | 21,1 | 12,1 | 0,9 | 9 % | 0,5 |
| eilt immer | 34 % | 28,9 | 9,1 | 4,5 | 26 % | 0,5 |
| achtet nicht auf die Balance | 55 % | 29,2 | 10,3 | 3,9 | 45 % | 0,5 |
| baut keine Verteidigung | 64 % | 27,3 | 7,0 | 9,4 | 78 % | 0,2 |
| verzichtet auf den Pechkessel | 89 % | 28,5 | 11,9 | 2,7 | 80 % | 0,1 |
| ruft nie jemanden zurück | 90 % | 28,2 | 12,1 | 2,4 | 83 % | 0,1 |
| nimmt immer den kurzen Weg | 19 % | 18,6 | 4,1 | 7,5 | 25 % | 0,7 |
| opfert ein Mal am Blutaltar | 96 % | 27,8 | 10,8 | 3,4 | 86 % | 0,1 |

## Landschaften

Der sorgfältige Spieler mit einer festen Regel für jede Gabelung, in denselben Welten.

| Er wählt den Weg … | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nach Lage | 100 | 89 % | 28,8 | 11,9 | 2,6 | 80 % | 1495 |
| immer Weideland | 100 | 90 % | 31,2 | 12,0 | 2,6 | 82 % | 1533 |
| immer Felsenhöhen | 100 | 19 % | 18,3 | 4,1 | 7,5 | 25 % | 556 |
| viele Landschaften | 100 | 92 % | 27,9 | 13,0 | 2,2 | 86 % | 1564 |

Mittel je Wegstück, nur die Wegstücke 3 bis 7. »Steht« ist der Anteil der Zeit, in der das Tier rastet oder liegt. Bei den Vorräten steht, was gesammelt wurde, und in Klammern, wie sich das Lager verändert hat. Kraft, Gesundheit und Zorn (im Mittel) in Prozentpunkten, Vorsprung in Sekunden.

| Spielweise | Landschaft | Anteil | Minuten | steht | Holz | Stein | Nahrung | Kräuter | Kraft | Gesundheit | Vorsprung | Leute | Tote | Kämpfe | Zorn | Schütteln | endet hier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 83 % | 4,2 | 24 % | 31 (+3) | 3 (+1) | 90 (+7) | 2 (0) | +1 | -2 | -36 | 0,5 | 0,4 | 1,2 | 3,9 | 0,0 | 0 % |
| sorgfältig | Felsenhöhen | 17 % | 2,7 | 28 % | 7 (-3) | 10 (+8) | 17 (-30) | 2 (+2) | -4 | -1 | -40 | 0,1 | 0,1 | 1,1 | 2,6 | 0,0 | 0 % |
| Neuling | Weideland | 50 % | 4,2 | 25 % | 30 (+5) | 2 (-1) | 85 (-2) | 1 (+0) | +2 | -8 | -41 | 0,7 | 0,4 | 1,2 | 10,0 | 0,2 | 6 % |
| Neuling | Felsenhöhen | 50 % | 2,9 | 26 % | 6 (-3) | 6 (+5) | 39 (-12) | 1 (+1) | -6 | -12 | -48 | 0,1 | 0,3 | 0,9 | 12,1 | 0,3 | 7 % |

Befehle je Minute auf denselben Wegstücken. Schläge sind Stomp, Horn Toss, Roar und Shake them off.

| Spielweise | Landschaft | Rast | Eile | Füttern | Kraulen | Schläge | Festhalten | Marken | Horn | Bauen | Straßenfeuer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | Weideland | 0,41 | 0,01 | 0,71 | 1,88 | 0,57 | 0,04 | 2,03 | 0,08 | 0,22 | 0,07 |
| sorgfältig | Felsenhöhen | 0,41 | 0,01 | 0,76 | 1,70 | 0,74 | 0,07 | 1,31 | 0,10 | 0,08 | 0,05 |
| Neuling | Weideland | 0,46 | 0,03 | 0,61 | 1,38 | 0,55 | 0,10 | 2,03 | 0,05 | 0,28 | 0,06 |
| Neuling | Felsenhöhen | 0,34 | 0,03 | 0,65 | 1,75 | 0,69 | 0,17 | 1,37 | 0,09 | 0,09 | 0,04 |

- **Weideland und Felsenhöhen**: 2 von 10 Werten unterscheiden sich um mindestens die Hälfte: Marken, Bauen.

Der Gabelungsversuch: Der sorgfältige Spieler reist, und an jeder Gabelung wird derselbe Stand mit jedem Weg 4 Mal zu Ende gespielt. »Punkte« und »Ankunft« (von 100) sagen, was der erste Weg im Mittel mehr brachte, »gut gewählt«, wie oft der Spieler den besseren nahm.

| Lage | Gabelungen | besser: die erste | die zweite | Punkte | Ankunft | gut gewählt |
| --- | --- | --- | --- | --- | --- | --- |
| **Weideland oder Felsenhöhen** | 350 | 61 % | 39 % | +74 | +5 | 58 % |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 2,0 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 82 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 5,5 je Partie (78 % treffen), Horn Toss 3,6 je Partie (91 % treffen), Roar 1,5 je Partie (71 % treffen), Shake them off 0,8 je Partie (69 % treffen).
- **Der Pechkessel:** In 123 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 74 % davon wird gegossen und trifft im Mittel 1,5 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 2,6, Neuling 1,7, gierig 6,1, Raser 2,9, Baumeister 3,4, kriegerisch 1,7, roter Weg 1,0, Blutrausch 0,5, planlos 0,7.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (91 von 91), Crimson auf Wegstück 4 (89 von 91), zum Red Colossus auf Wegstück 6 (81 von 91).
- **Der Wurm** kommt in 576 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 22 von 82, Neuling 1 von 33, gierig 3 von 46, Raser 1 von 21, nur die Stadt 0 von 7, Baumeister 0 von 14, kriegerisch 10 von 78, roter Weg 3 von 79.

## Was vorgekommen ist

alle 25 Befehle, alle 15 Gebäude, alle 8 Angreifer, 15 von 18 Todesarten (nie: Shaken, LeftBehind, Fever), alle 16 Begegnungen, alle 48 Antworten, 51 von 52 Ausgänge (nie: ChoirThawed).
