# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: sorgfältig 87, kriegerisch 86, roter Weg 73, Neuling 42, gierig 37, Baumeister 15, Raser 9, nur die Stadt 1, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 87 auf bis zu 10 (»füttert nie«). Am ehesten verzeiht das Spiel »opfert ein Mal am Blutaltar«: 90 kommen an, mit 3,5 statt 2,8 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 100 % nach Minute 12 und nach im Mittel 13 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 87 | 0 | 12 | 1 | 30,1 | 14 (13) | 2 (2) | 95 % | 17 | 8 | 0,1 + 1,0 |
| Neuling | 91 | 42 | 0 | 53 | 5 | 25,7 | 12 (10) | 1 (2) | 79 % | 14 | 7 | 1,5 + 1,7 |
| gierig | 91 | 37 | 0 | 59 | 3 | 30,1 | 14 (13) | 2 (4) | 83 % | 17 | 9 | 0,9 + 1,2 |
| Raser | 91 | 9 | 0 | 90 | 1 | 26,3 | 10 (9) | 1 (4) | 64 % | 16 | 6 | 0,5 + 0,6 |
| nur die Stadt | 91 | 1 | 0 | 80 | 19 | 24,6 | 12 (5) | 1 (8) | 84 % | 5 | 6 | 3,5 + 2,7 |
| Baumeister | 91 | 15 | 0 | 77 | 8 | 27,3 | 12 (10) | 3 (5) | 89 % | 18 | 6 | 0,9 + 1,0 |
| kriegerisch | 91 | 86 | 0 | 12 | 2 | 29,0 | 12 (12) | 1 (1) | 92 % | 16 | 9 | 0,3 + 0,9 |
| roter Weg | 91 | 73 | 69 | 15 | 12 | 27,5 | 7 (6) | 7 (7) | 49 % | 14 | 10 | 0,9 + 1,9 |
| Blutrausch | 91 | 0 | 0 | 98 | 2 | 9,9 | – (8) | – (4) | – | 10 | 2 | 4,7 + 3,9 |
| planlos | 91 | 0 | 0 | 5 | 95 | 9,4 | – (0) | – (6) | – | 2 | 1 | 1,0 + 0,6 |
| tut nichts | 91 | 0 | 0 | 12 | 88 | 12,8 | – (0) | – (6) | – | 2 | 2 | 5,9 + 4,0 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ·  ·  ▁  ▇  █  ▁  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▂  ·  ▃  ▃  █  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ·  ▂  █  ▅  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▄  ▅  █  █  ▁  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ·  ▁  ▃  █  ▂  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▁  ▁  ▃  █  ▆  ▂  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ·  ·  █  ▆  ▂  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▂  ▆  █  ▆  ▂  ▁  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ·  ·  █  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▁  ▆  █  ▄  ▁  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  ·  ▃  █  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▂  ▅  █  ▆  ▅  ▁  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ·  ·  ▁  █  ▄  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ·  ·  ▄  █  ▄  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ·  ▁  ▅  █  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▃  ▃  ▃  █  ▃  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  █  █  ▄  ▂  ▁  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  █  █  ▃  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ▃  █  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 2,8 | erschlagen 31 %, fortgegangen 25 %, erschossen 10 %, gestürzt 7 %, Wurm 7 % |
| Neuling | 3,6 | erschlagen 41 %, erschossen 11 %, erfroren 11 %, Wurm 11 %, verhungert 9 % |
| gierig | 4,7 | erfroren 41 %, fortgegangen 19 %, verhungert 15 %, erschlagen 12 %, erschossen 5 % |
| Raser | 3,9 | erfroren 64 %, erschlagen 13 %, fortgegangen 8 %, Wurm 5 %, erschossen 4 % |
| nur die Stadt | 8,8 | erfroren 45 %, erschlagen 30 %, erschossen 8 %, fortgegangen 7 %, Verrat 3 % |
| Baumeister | 6,3 | erschlagen 44 %, erfroren 27 %, erschossen 8 %, verhungert 7 %, Wurm 5 % |
| kriegerisch | 1,9 | fortgegangen 29 %, verhungert 18 %, Verrat 11 %, erschlagen 9 %, erschossen 9 % |
| roter Weg | 8,0 | geopfert 65 %, erschlagen 11 %, verschlungen 6 %, fortgegangen 5 %, erschossen 5 % |
| Blutrausch | 4,9 | geopfert 87 %, verhungert 6 %, erschlagen 3 %, fortgegangen 1 %, Hunde 1 % |
| planlos | 5,9 | verhungert 74 %, erschlagen 10 %, fortgegangen 6 %, erfroren 3 %, geopfert 2 % |
| tut nichts | 5,8 | verhungert 53 %, erschlagen 34 %, erschossen 6 %, fortgegangen 5 %, Krähen 1 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 87 % | 30,0 | 12,1 | 2,8 | 81 % | 0,1 |
| rastet nie | 64 % | 29,5 | 11,4 | 2,6 | 38 % | 0,7 |
| füttert nie | 10 % | 19,2 | 12,9 | 0,8 | 9 % | 0,6 |
| eilt immer | 23 % | 28,8 | 8,9 | 4,6 | 18 % | 0,4 |
| achtet nicht auf die Balance | 44 % | 30,1 | 10,4 | 4,0 | 38 % | 0,4 |
| baut keine Verteidigung | 70 % | 28,8 | 7,1 | 9,9 | 77 % | 0,2 |
| verzichtet auf den Pechkessel | 86 % | 30,0 | 12,1 | 2,9 | 81 % | 0,1 |
| ruft nie jemanden zurück | 86 % | 30,0 | 12,6 | 2,4 | 77 % | 0,1 |
| nimmt immer den kurzen Weg | 20 % | 19,0 | 4,6 | 7,1 | 26 % | 0,8 |
| opfert ein Mal am Blutaltar | 90 % | 29,7 | 10,6 | 3,5 | 80 % | 0,1 |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 2,1 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 81 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 5,7 je Partie (78 % treffen), Horn Toss 3,6 je Partie (91 % treffen), Roar 1,6 je Partie (71 % treffen), Shake them off 0,8 je Partie (68 % treffen).
- **Der Pechkessel:** In 144 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 79 % davon wird gegossen und trifft im Mittel 1,6 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 2,9, Neuling 1,4, gierig 6,4, Raser 3,4, Baumeister 3,4, kriegerisch 2,1, roter Weg 1,5, Blutrausch 0,4, planlos 0,7.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (91 von 91), Crimson auf Wegstück 4 (91 von 91), zum Red Colossus auf Wegstück 7 (84 von 91).
- **Der Wurm** kommt in 560 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 31 von 79, Neuling 2 von 38, gierig 1 von 34, Raser 1 von 8, Baumeister 0 von 14, kriegerisch 22 von 78, roter Weg 3 von 66.

## Was vorgekommen ist

alle 25 Befehle, alle 15 Gebäude, alle 8 Angreifer, 16 von 18 Todesarten (nie: Shaken, LeftBehind), alle 16 Begegnungen, alle 48 Antworten, alle 52 Ausgänge.
