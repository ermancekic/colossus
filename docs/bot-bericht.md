# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: sorgfältig 84, kriegerisch 82, roter Weg 60, Neuling 37, Raser 26, nur die Stadt 20, gierig 19, Baumeister 8, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 82 auf bis zu 6 (»füttert nie«). Am ehesten verzeiht das Spiel »opfert ein Mal am Blutaltar«: 88 kommen an, mit 3,9 statt 3,1 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 100 % nach Minute 12 und nach im Mittel 12 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 84 | 0 | 14 | 2 | 28,8 | 15 (14) | 2 (2) | 96 % | 17 | 8 | 0,2 + 0,9 |
| Neuling | 91 | 37 | 0 | 56 | 7 | 25,1 | 11 (10) | 3 (3) | 77 % | 12 | 7 | 1,4 + 1,6 |
| gierig | 91 | 19 | 0 | 79 | 2 | 28,4 | 15 (12) | 2 (7) | 96 % | 18 | 8 | 1,0 + 1,4 |
| Raser | 91 | 26 | 0 | 68 | 5 | 28,5 | 9 (8) | 3 (5) | 79 % | 17 | 8 | 0,4 + 1,1 |
| nur die Stadt | 91 | 20 | 0 | 49 | 31 | 27,0 | 8 (4) | 6 (9) | 79 % | 4 | 7 | 3,6 + 2,6 |
| Baumeister | 91 | 8 | 0 | 70 | 22 | 27,1 | 11 (10) | 7 (7) | 90 % | 18 | 6 | 1,1 + 1,2 |
| kriegerisch | 91 | 82 | 0 | 15 | 2 | 28,3 | 15 (14) | 1 (2) | 92 % | 16 | 9 | 0,2 + 1,1 |
| roter Weg | 91 | 60 | 52 | 10 | 30 | 26,6 | 6 (3) | 8 (10) | 47 % | 14 | 9 | 1,2 + 2,2 |
| Blutrausch | 91 | 0 | 0 | 88 | 12 | 10,2 | – (6) | – (5) | – | 8 | 2 | 4,7 + 3,5 |
| planlos | 91 | 0 | 0 | 3 | 97 | 9,2 | – (0) | – (6) | – | 2 | 1 | 0,6 + 0,5 |
| tut nichts | 91 | 0 | 0 | 3 | 97 | 12,5 | – (0) | – (6) | – | 2 | 1 | 4,9 + 3,3 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ·  ·  ▁  █  ▃  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▂  ·  ▄  █  █  █  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ·  ▃  █  ▄  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ·  ▂  ▆  █  ▂  ·  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ·  ▂  ▄  █  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▁  ▂  ▃  ▃  █  ▆  ▁  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ·  ▂  █  ▄  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ·  ▁  ▂  ▇  █  ▅  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ·  ▂  █  ▂  ·  ·  ·  ·
                ·  ▁  ·  ▁  ▁  ▁  ▂  ▃  █  █  ▂  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  █  ▄  ·  ·  ·
                ·  ·  ·  ·  ▁  ·  ▁  ▄  █  ▇  ▄  ▁  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ·  ·  ▂  █  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▂  ▃  ▆  █  ▄  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ·  ▂  ▆  █  ▁  ·  ·  ·  ·
                ·  ·  ·  ▁  ·  ▂  ▄  ▃  █  ▃  ▂  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ▇  █  ▆  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  █  █  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  ·  ▃  █  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 3,1 | fortgegangen 20 %, erschlagen 20 %, erfroren 16 %, Wurm 14 %, verhungert 9 % |
| Neuling | 4,1 | erschlagen 39 %, erfroren 17 %, Wurm 12 %, erschossen 9 %, verhungert 9 % |
| gierig | 7,1 | erfroren 47 %, verhungert 16 %, fortgegangen 11 %, erschlagen 11 %, Hunde 6 % |
| Raser | 5,5 | erfroren 50 %, erschlagen 22 %, erschossen 9 %, Wurm 6 %, fortgegangen 5 % |
| nur die Stadt | 9,1 | erschlagen 51 %, erfroren 15 %, erschossen 11 %, fortgegangen 8 %, Hunde 5 % |
| Baumeister | 8,9 | erschlagen 54 %, erfroren 16 %, erschossen 9 %, verhungert 6 %, Verrat 6 % |
| kriegerisch | 2,5 | verhungert 21 %, fortgegangen 17 %, erfroren 14 %, Verrat 14 %, erschlagen 12 % |
| roter Weg | 9,8 | geopfert 48 %, erschlagen 19 %, verschlungen 9 %, erschossen 6 %, fortgegangen 5 % |
| Blutrausch | 5,7 | geopfert 59 %, erschlagen 17 %, Hunde 8 %, verhungert 5 %, Felsbrocken 3 % |
| planlos | 6,0 | verhungert 71 %, erschlagen 15 %, fortgegangen 6 %, erfroren 3 %, geopfert 2 % |
| tut nichts | 5,9 | verhungert 47 %, erschlagen 44 %, fortgegangen 5 %, erschossen 3 %, gestürzt 1 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 82 % | 28,9 | 12,8 | 3,1 | 77 % | 0,2 |
| rastet nie | 64 % | 28,4 | 12,7 | 3,0 | 40 % | 0,6 |
| füttert nie | 6 % | 22,9 | 11,5 | 3,5 | 5 % | 0,6 |
| eilt immer | 26 % | 28,3 | 7,7 | 6,0 | 26 % | 0,4 |
| achtet nicht auf die Balance | 10 % | 27,9 | 9,9 | 5,6 | 11 % | 0,8 |
| baut keine Verteidigung | 66 % | 28,2 | 7,6 | 11,3 | 81 % | 0,1 |
| ruft nie jemanden zurück | 88 % | 29,0 | 13,7 | 2,5 | 82 % | 0,1 |
| nimmt immer den kurzen Weg | 46 % | 21,4 | 6,9 | 5,2 | 45 % | 0,5 |
| opfert ein Mal am Blutaltar | 88 % | 28,2 | 10,9 | 3,9 | 83 % | 0,1 |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 1,9 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 80 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 5,5 je Partie (79 % treffen), Horn Toss 3,7 je Partie (91 % treffen), Roar 1,8 je Partie (77 % treffen), Shake them off 1,0 je Partie (72 % treffen).
- **Der Pechkessel:** In 128 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 61 % davon wird gegossen und trifft im Mittel 1,9 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 1,0, Neuling 0,1, gierig 3,7, Raser 0,9, Baumeister 2,4, kriegerisch 0,5, roter Weg 0,4, Blutrausch 0,1, planlos 0,3.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (91 von 91), Crimson auf Wegstück 4 (89 von 91), zum Red Colossus auf Wegstück 6 (78 von 91).
- **Der Wurm** kommt in 614 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 23 von 76, Neuling 2 von 34, gierig 3 von 17, Raser 3 von 24, nur die Stadt 2 von 18, Baumeister 0 von 7, kriegerisch 10 von 75, roter Weg 3 von 55.

## Was vorgekommen ist

alle 25 Befehle, alle 15 Gebäude, alle 8 Angreifer, 16 von 18 Todesarten (nie: Shaken, LeftBehind), alle 16 Begegnungen, alle 48 Antworten, alle 52 Ausgänge.
