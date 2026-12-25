# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: sorgfältig 91, kriegerisch 90, roter Weg 69, Neuling 41, gierig 38, Baumeister 13, Raser 7, nur die Stadt 2, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 92 auf bis zu 11 (»füttert nie«). Am ehesten verzeiht das Spiel »opfert ein Mal am Blutaltar«: 92 kommen an, mit 3,7 statt 2,0 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 100 % nach Minute 12 und nach im Mittel 13 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 91 | 0 | 9 | 0 | 29,9 | 14 (14) | 1 (2) | 94 % | 17 | 8 | 0,1 + 1,1 |
| Neuling | 91 | 41 | 0 | 55 | 4 | 26,1 | 11 (11) | 1 (3) | 80 % | 15 | 7 | 1,4 + 1,6 |
| gierig | 91 | 38 | 0 | 62 | 0 | 30,5 | 15 (13) | 2 (3) | 84 % | 17 | 9 | 0,6 + 1,4 |
| Raser | 91 | 7 | 0 | 92 | 1 | 27,1 | 12 (9) | 1 (3) | 97 % | 17 | 6 | 0,5 + 0,9 |
| nur die Stadt | 91 | 2 | 0 | 80 | 18 | 25,2 | 10 (5) | 1 (6) | 42 % | 6 | 5 | 3,4 + 2,4 |
| Baumeister | 91 | 13 | 0 | 67 | 20 | 27,9 | 7 (8) | 9 (9) | 85 % | 18 | 6 | 0,9 + 0,9 |
| kriegerisch | 91 | 90 | 0 | 10 | 0 | 29,8 | 13 (13) | 1 (1) | 92 % | 16 | 9 | 0,1 + 1,0 |
| roter Weg | 91 | 69 | 63 | 9 | 22 | 27,4 | 6 (4) | 8 (10) | 48 % | 14 | 10 | 1,2 + 2,0 |
| Blutrausch | 91 | 0 | 0 | 91 | 9 | 9,4 | – (5) | – (5) | – | 10 | 2 | 4,4 + 3,6 |
| planlos | 91 | 0 | 0 | 2 | 98 | 9,2 | – (0) | – (6) | – | 2 | 1 | 0,9 + 0,5 |
| tut nichts | 91 | 0 | 0 | 0 | 100 | 12,9 | – (0) | – (6) | – | 2 | 2 | 5,1 + 3,4 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ·  ·  ▁  █  █  ▁  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ·  ·  ·  ▆  █  ▂  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ·  ▃  ▄  █  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▂  ▅  █  ▅  ▁  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ·  ▁  ▃  █  ▃  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ·  ▁  ▅  █  ▇  ▃  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ·  ▂  ▂  █  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▁  ▄  █  ▇  ▄  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ·  ·  █  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▁  ▆  █  ▃  ·  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  ·  ▆  █  ▃  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▁  ▄  █  ▇  ▅  ▁  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ·  ·  ▁  █  ▇  ▁  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ·  ·  ▂  ▃  █  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ·  ▁  ▆  █  ▃  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▃  ▃  ▁  █  ▇  ▂  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  █  ▆  ▅  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  █  █  ▃  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ▁  ▂  █  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 2,1 | fortgegangen 32 %, erschlagen 21 %, Verrat 11 %, erfroren 10 %, Wurm 10 % |
| Neuling | 3,2 | erschlagen 32 %, erfroren 16 %, Wurm 16 %, erschossen 13 %, verhungert 6 % |
| gierig | 4,1 | erfroren 47 %, fortgegangen 19 %, erschlagen 12 %, erschossen 6 %, gestürzt 4 % |
| Raser | 3,8 | erfroren 51 %, erschlagen 21 %, fortgegangen 8 %, erschossen 7 %, Wurm 4 % |
| nur die Stadt | 7,5 | erfroren 44 %, erschlagen 31 %, fortgegangen 7 %, erschossen 7 %, Hunde 4 % |
| Baumeister | 8,7 | erschlagen 58 %, erfroren 15 %, erschossen 13 %, fortgegangen 5 %, verhungert 3 % |
| kriegerisch | 1,3 | fortgegangen 34 %, Verrat 15 %, erschossen 12 %, Wurm 12 %, erfroren 10 % |
| roter Weg | 9,3 | geopfert 56 %, erschlagen 17 %, verschlungen 10 %, erschossen 5 %, fortgegangen 4 % |
| Blutrausch | 5,5 | geopfert 71 %, erschlagen 10 %, Hunde 6 %, verschlungen 6 %, verhungert 3 % |
| planlos | 6,1 | verhungert 69 %, erschlagen 12 %, fortgegangen 7 %, geopfert 3 %, erfroren 3 % |
| tut nichts | 6,0 | verhungert 61 %, erschlagen 30 %, fortgegangen 5 %, erschossen 3 %, Krähen 1 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 92 % | 29,9 | 12,6 | 2,0 | 82 % | 0,1 |
| rastet nie | 60 % | 29,4 | 11,3 | 3,4 | 37 % | 0,8 |
| füttert nie | 11 % | 23,6 | 12,0 | 2,4 | 10 % | 0,7 |
| eilt immer | 19 % | 28,8 | 9,0 | 4,9 | 16 % | 0,6 |
| achtet nicht auf die Balance | 39 % | 30,2 | 10,3 | 4,2 | 35 % | 0,3 |
| baut keine Verteidigung | 63 % | 28,6 | 7,5 | 10,0 | 76 % | 0,2 |
| verzichtet auf den Pechkessel | 90 % | 29,9 | 12,5 | 2,1 | 81 % | 0,1 |
| ruft nie jemanden zurück | 92 % | 30,0 | 12,5 | 2,3 | 82 % | 0,1 |
| nimmt immer den kurzen Weg | 24 % | 19,6 | 5,0 | 6,3 | 27 % | 0,7 |
| opfert ein Mal am Blutaltar | 92 % | 29,4 | 10,6 | 3,7 | 85 % | 0,1 |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 2,0 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 83 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 5,6 je Partie (80 % treffen), Horn Toss 3,7 je Partie (91 % treffen), Roar 1,6 je Partie (73 % treffen), Shake them off 0,9 je Partie (69 % treffen).
- **Der Pechkessel:** In 149 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 66 % davon wird gegossen und trifft im Mittel 1,5 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 2,6, Neuling 1,7, gierig 6,9, Raser 3,1, Baumeister 3,6, kriegerisch 2,2, roter Weg 1,3, Blutrausch 0,3, planlos 0,7.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (91 von 91), Crimson auf Wegstück 4 (91 von 91), zum Red Colossus auf Wegstück 6 (84 von 91).
- **Der Wurm** kommt in 588 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 49 von 83, Neuling 2 von 37, gierig 4 von 35, Raser 0 von 6, Baumeister 0 von 12, kriegerisch 41 von 82, roter Weg 0 von 63.

## Was vorgekommen ist

alle 25 Befehle, alle 15 Gebäude, alle 8 Angreifer, 16 von 18 Todesarten (nie: Shaken, LeftBehind), alle 16 Begegnungen, alle 48 Antworten, alle 52 Ausgänge.
