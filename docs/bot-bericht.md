# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: sorgfältig 88, kriegerisch 80, roter Weg 71, Neuling 40, Raser 19, nur die Stadt 13, Baumeister 11, gierig 10, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 86 auf bis zu 5 (»füttert nie«). Am ehesten verzeiht das Spiel »ruft nie jemanden zurück«: 88 kommen an, mit 6,9 statt 5,4 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 100 % nach Minute 12 und nach im Mittel 14 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 88 | 0 | 10 | 2 | 27,7 | 12 (12) | 5 (5) | 99 % | 17 | 8 | 0,1 + 0,9 |
| Neuling | 91 | 40 | 0 | 52 | 9 | 24,6 | 11 (8) | 4 (5) | 92 % | 12 | 8 | 1,5 + 1,4 |
| gierig | 91 | 10 | 0 | 79 | 11 | 26,3 | 14 (11) | 11 (11) | 98 % | 17 | 9 | 1,3 + 1,1 |
| Raser | 91 | 19 | 0 | 68 | 13 | 26,6 | 9 (6) | 6 (7) | 78 % | 16 | 8 | 1,0 + 1,2 |
| nur die Stadt | 91 | 13 | 0 | 38 | 48 | 25,1 | 5 (1) | 8 (11) | 86 % | 1 | 8 | 5,1 + 3,7 |
| Baumeister | 91 | 11 | 0 | 69 | 20 | 26,9 | 5 (6) | 11 (12) | 75 % | 18 | 7 | 1,3 + 1,1 |
| kriegerisch | 91 | 80 | 0 | 16 | 3 | 27,6 | 12 (11) | 3 (3) | 98 % | 16 | 9 | 0,4 + 0,9 |
| roter Weg | 91 | 71 | 30 | 20 | 9 | 26,0 | 8 (7) | 6 (8) | 79 % | 15 | 10 | 1,0 + 1,6 |
| Blutrausch | 91 | 0 | 0 | 98 | 2 | 13,0 | – (9) | – (2) | – | 10 | 3 | 3,6 + 2,7 |
| planlos | 91 | 0 | 0 | 7 | 93 | 9,0 | – (0) | – (6) | – | 2 | 1 | 0,7 + 0,5 |
| tut nichts | 91 | 0 | 0 | 5 | 95 | 13,3 | – (0) | – (6) | – | 2 | 2 | 5,7 + 3,8 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ·  ·  ▄  █  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▃  ▃  █  █  █  ·  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ·  ▁  █  ▆  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▂  ▃  █  ▇  ▁  ·  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ·  ▃  █  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▁  ▃  █  ▅  ▁  ·  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ·  ▁  █  ▂  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▁  ▃  █  ▅  ▁  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ·  ▂  █  ▂  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▃  ▅  █  ▄  ·  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  ·  █  ▂  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▂  ▃  █  █  ▂  ·  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ·  ·  ▃  █  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ·  ▆  ▇  █  ·  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ·  ▅  ▆  █  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▇  ▄  █  ▆  ·  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ▁  ▁  █  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  █  ▇  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ▃  █  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 5,3 | erschlagen 32 %, erschossen 24 %, verhungert 12 %, fortgegangen 12 %, Wurm 8 % |
| Neuling | 5,6 | erschlagen 36 %, erschossen 16 %, erfroren 13 %, Wurm 13 %, verhungert 10 % |
| gierig | 11,4 | erschlagen 35 %, verhungert 21 %, erfroren 19 %, erschossen 10 %, fortgegangen 6 % |
| Raser | 7,4 | erschlagen 34 %, erfroren 32 %, erschossen 14 %, Wurm 6 %, verhungert 4 % |
| nur die Stadt | 10,6 | erschlagen 37 %, Hunde 17 %, erschossen 13 %, erfroren 9 %, verhungert 8 % |
| Baumeister | 12,0 | erschlagen 42 %, verhungert 18 %, erschossen 13 %, erfroren 12 %, Wurm 6 % |
| kriegerisch | 4,4 | verhungert 26 %, erschlagen 20 %, erschossen 16 %, erfroren 13 %, fortgegangen 9 % |
| roter Weg | 7,3 | geopfert 33 %, erschlagen 15 %, verschlungen 9 %, fortgegangen 8 %, erschossen 8 % |
| Blutrausch | 3,0 | erschlagen 28 %, verhungert 20 %, geopfert 20 %, Hunde 11 %, Felsbrocken 5 % |
| planlos | 5,9 | verhungert 80 %, erschlagen 9 %, erfroren 4 %, Hunde 3 %, erschossen 2 % |
| tut nichts | 5,8 | verhungert 62 %, erschlagen 27 %, erschossen 8 %, fortgegangen 1 %, Felsbrocken 1 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 86 % | 27,7 | 11,1 | 5,4 | 85 % | 0,1 |
| rastet nie | 59 % | 27,7 | 9,8 | 6,3 | 41 % | 0,7 |
| füttert nie | 5 % | 21,7 | 10,4 | 4,9 | 5 % | 0,8 |
| eilt immer | 10 % | 26,0 | 5,0 | 7,7 | 19 % | 1,0 |
| achtet nicht auf die Balance | 9 % | 25,5 | 8,9 | 6,5 | 12 % | 1,3 |
| baut keine Verteidigung | 42 % | 27,3 | 6,7 | 11,6 | 51 % | 0,5 |
| ruft nie jemanden zurück | 88 % | 27,4 | 11,6 | 6,9 | 85 % | 0,1 |
| nimmt immer den kurzen Weg | 38 % | 22,4 | 5,8 | 6,8 | 45 % | 1,0 |
| opfert ein Mal am Blutaltar | 87 % | 27,3 | 10,3 | 5,4 | 87 % | 0,2 |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 1,2 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 51 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 5,3 je Partie (53 % treffen), Horn Toss 4,4 je Partie (92 % treffen), Roar 2,9 je Partie (66 % treffen), Shake them off 1,4 je Partie (82 % treffen).
- **Der Wurm** kommt in 661 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 34 von 80, Neuling 1 von 36, gierig 0 von 9, Raser 0 von 17, nur die Stadt 0 von 12, Baumeister 0 von 10, kriegerisch 19 von 73, roter Weg 5 von 65.

## Was vorgekommen ist

alle 23 Befehle, alle 15 Gebäude, alle 8 Angreifer, 17 von 18 Todesarten (nie: LeftBehind), alle 16 Begegnungen, alle 48 Antworten, alle 52 Ausgänge.
