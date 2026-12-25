# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: sorgfältig 86, kriegerisch 80, roter Weg 57, Neuling 42, nur die Stadt 31, Baumeister 20, gierig 16, Raser 11, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit reicht, um den sorgfältigen Spieler von 87 auf bis zu 4 zu bringen (»füttert nie«), am ehesten verzeiht das Spiel »opfert ein Mal am Blutaltar« (88).
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 100 % nach Minute 12 und nach im Mittel 14 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 86 | 0 | 13 | 1 | 28,1 | 13 (12) | 5 (5) | 99 % | 16 | 8 | 0,1 + 0,9 |
| Neuling | 91 | 42 | 0 | 53 | 5 | 25,7 | 10 (9) | 5 (5) | 86 % | 13 | 8 | 1,5 + 1,5 |
| gierig | 91 | 16 | 0 | 73 | 11 | 27,0 | 13 (10) | 9 (10) | 90 % | 17 | 9 | 1,1 + 1,3 |
| Raser | 91 | 11 | 0 | 70 | 19 | 27,4 | 7 (5) | 5 (8) | 56 % | 16 | 8 | 0,8 + 1,1 |
| nur die Stadt | 91 | 31 | 0 | 13 | 56 | 26,8 | 5 (0) | 9 (12) | 84 % | 1 | 7 | 5,5 + 3,8 |
| Baumeister | 91 | 20 | 0 | 63 | 18 | 27,2 | 7 (8) | 14 (12) | 93 % | 18 | 7 | 1,4 + 1,4 |
| kriegerisch | 91 | 80 | 0 | 16 | 3 | 28,0 | 12 (11) | 4 (5) | 98 % | 16 | 9 | 0,4 + 1,0 |
| roter Weg | 91 | 57 | 26 | 26 | 16 | 26,2 | 9 (6) | 7 (8) | 72 % | 14 | 11 | 1,1 + 1,7 |
| Blutrausch | 91 | 0 | 0 | 100 | 0 | 13,7 | – (9) | – (2) | – | 10 | 3 | 4,0 + 2,9 |
| planlos | 91 | 0 | 0 | 4 | 96 | 9,0 | – (0) | – (6) | – | 1 | 1 | 0,8 + 0,6 |
| tut nichts | 91 | 0 | 0 | 8 | 92 | 13,3 | – (0) | – (6) | – | 1 | 2 | 5,8 + 3,9 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ·  ·  ▃  █  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ·  ·  ▅  █  ▃  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ·  ·  ▅  █  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▂  ▃  ▃  █  ▃  ·  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ·  ▁  █  ▃  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ·  ▄  █  █  ▁  ·  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ·  ·  █  ▂  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▁  ▁  ▃  ▇  █  ▃  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ·  ▁  █  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▃  ▂  █  ▅  ·  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  ·  ▆  █  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▁  ▄  █  ▇  ▂  ·  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ·  ·  ▃  █  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▂  ▂  █  ▆  ▅  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ·  ▄  ▆  █  ▂  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▁  ▂  ▆  █  █  ▂  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ▁  ▁  █  ▃  ▁  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  █  █  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ▁  ▃  █  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 5,8 | erschlagen 47 %, erschossen 16 %, verhungert 8 %, fortgegangen 7 %, Wurm 6 % |
| Neuling | 5,8 | erschlagen 40 %, erschossen 14 %, Wurm 11 %, erfroren 11 %, Hunde 9 % |
| gierig | 10,5 | erschlagen 38 %, verhungert 19 %, erfroren 17 %, erschossen 10 %, fortgegangen 6 % |
| Raser | 8,6 | erschlagen 40 %, erfroren 26 %, erschossen 10 %, Hunde 10 %, Wurm 4 % |
| nur die Stadt | 11,5 | erschlagen 49 %, Hunde 15 %, erschossen 13 %, verhungert 9 %, Wurm 5 % |
| Baumeister | 13,0 | erschlagen 55 %, verhungert 15 %, erschossen 11 %, erfroren 7 %, Wurm 5 % |
| kriegerisch | 5,6 | erschlagen 40 %, verhungert 16 %, erschossen 13 %, Wurm 8 %, fortgegangen 7 % |
| roter Weg | 8,3 | geopfert 25 %, erschlagen 20 %, Wurm 8 %, verschlungen 8 %, erschossen 7 % |
| Blutrausch | 3,0 | verhungert 33 %, erschlagen 20 %, geopfert 16 %, Hunde 11 %, Felsbrocken 9 % |
| planlos | 5,9 | verhungert 79 %, erschlagen 9 %, Hunde 4 %, erfroren 3 %, fortgegangen 3 % |
| tut nichts | 5,7 | verhungert 62 %, erschlagen 29 %, erschossen 6 %, Krähen 1 %, fortgegangen 1 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 87 % | 28,1 | 11,6 | 6,0 | 82 % | 0,1 |
| rastet nie | 29 % | 26,4 | 9,0 | 7,5 | 22 % | 2,1 |
| füttert nie | 4 % | 24,0 | 9,9 | 6,5 | 6 % | 1,0 |
| eilt immer | 11 % | 26,3 | 5,0 | 8,8 | 21 % | 1,1 |
| achtet nicht auf die Balance | 9 % | 26,1 | 9,8 | 6,9 | 7 % | 1,3 |
| baut keine Verteidigung | 40 % | 27,6 | 6,8 | 13,4 | 51 % | 0,5 |
| ruft nie jemanden zurück | 84 % | 28,2 | 11,1 | 7,2 | 81 % | 0,2 |
| nimmt immer den kurzen Weg | 52 % | 23,1 | 7,8 | 6,1 | 50 % | 0,9 |
| opfert ein Mal am Blutaltar | 88 % | 28,4 | 10,9 | 6,0 | 86 % | 0,1 |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 1,2 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 52 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien stirbt dort jemand.
- **Schläge des Tiers:** Stomp 5,4 je Partie (54 % treffen), Horn Toss 4,6 je Partie (93 % treffen), Roar 3,6 je Partie (73 % treffen), Shake them off 1,5 je Partie (82 % treffen).
- **Der Wurm** kommt in 679 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 37 von 78, Neuling 1 von 38, gierig 0 von 15, Raser 0 von 10, nur die Stadt 0 von 28, Baumeister 0 von 18, kriegerisch 12 von 73, roter Weg 6 von 52.

## Was vorgekommen ist

alle 23 Befehle, alle 15 Gebäude, alle 8 Angreifer, alle 18 Todesarten, alle 16 Begegnungen, alle 48 Antworten, alle 52 Ausgänge.
