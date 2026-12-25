# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: sorgfältig 85, kriegerisch 79, roter Weg 67, Neuling 42, gierig 32, Raser 31, nur die Stadt 27, Baumeister 8, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 84 auf bis zu 10 (»füttert nie«). Am ehesten verzeiht das Spiel »opfert ein Mal am Blutaltar«: 87 kommen an, mit 4,0 statt 2,5 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 100 % nach Minute 12 und nach im Mittel 12 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 85 | 0 | 14 | 1 | 28,9 | 15 (15) | 1 (2) | 94 % | 17 | 8 | 0,2 + 1,1 |
| Neuling | 91 | 42 | 0 | 52 | 7 | 25,1 | 13 (10) | 2 (3) | 80 % | 13 | 7 | 1,2 + 1,7 |
| gierig | 91 | 32 | 0 | 65 | 3 | 28,9 | 15 (13) | 2 (5) | 80 % | 18 | 8 | 0,9 + 1,3 |
| Raser | 91 | 31 | 0 | 62 | 8 | 28,6 | 11 (8) | 2 (5) | 78 % | 17 | 8 | 0,5 + 1,0 |
| nur die Stadt | 91 | 27 | 0 | 40 | 33 | 26,9 | 9 (6) | 3 (8) | 91 % | 5 | 6 | 3,3 + 2,5 |
| Baumeister | 91 | 8 | 0 | 70 | 22 | 27,1 | 11 (10) | 7 (7) | 90 % | 18 | 6 | 1,1 + 1,2 |
| kriegerisch | 91 | 79 | 0 | 20 | 1 | 28,2 | 14 (12) | 1 (2) | 95 % | 17 | 9 | 0,2 + 0,9 |
| roter Weg | 91 | 67 | 59 | 12 | 21 | 26,9 | 6 (5) | 8 (9) | 47 % | 14 | 10 | 1,4 + 2,2 |
| Blutrausch | 91 | 0 | 0 | 89 | 11 | 10,1 | – (6) | – (5) | – | 8 | 2 | 4,6 + 3,4 |
| planlos | 91 | 0 | 0 | 3 | 97 | 9,2 | – (0) | – (6) | – | 2 | 1 | 0,6 + 0,5 |
| tut nichts | 91 | 0 | 0 | 3 | 97 | 12,5 | – (0) | – (6) | – | 2 | 1 | 4,9 + 3,3 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ·  ·  ▂  █  ▃  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▁  ·  ▃  █  ▂  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ·  ▂  █  ▄  ▂  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▁  ▁  ▆  █  ▂  ·  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ·  ·  ▄  █  ▁  ·  ·  ·
                ·  ·  ·  ·  ·  ▂  ▂  ▆  ▇  █  ▇  ▁  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ·  ▁  █  ▆  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ·  ▁  ▂  █  █  █  ·  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ·  ▂  █  ▂  ·  ·  ·  ·
                ·  ▁  ·  ▁  ▁  ▁  ▂  ▄  █  ▆  ▂  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  █  ▄  ·  ·  ·
                ·  ·  ·  ·  ▁  ·  ▁  ▄  █  ▇  ▄  ▁  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ·  ·  ▃  █  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ·  ▂  ▂  █  ▁  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ·  ▂  ▇  █  ▃  ▁  ·  ·  ·
                ·  ·  ·  ▁  ▁  ▂  ▇  ▄  █  ▆  ▁  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  █  █  ▇  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  █  █  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  ·  ▃  █  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 2,5 | fortgegangen 25 %, erfroren 17 %, verhungert 16 %, Wurm 11 %, erschlagen 10 % |
| Neuling | 3,9 | erschlagen 41 %, erfroren 15 %, erschossen 14 %, Wurm 12 %, Felsbrocken 6 % |
| gierig | 5,8 | erfroren 41 %, verhungert 20 %, erschlagen 14 %, fortgegangen 12 %, erschossen 5 % |
| Raser | 5,3 | erfroren 47 %, erschlagen 25 %, erschossen 9 %, fortgegangen 6 %, Wurm 5 % |
| nur die Stadt | 8,7 | erschlagen 53 %, erschossen 14 %, erfroren 12 %, fortgegangen 6 %, Wurm 4 % |
| Baumeister | 8,8 | erschlagen 53 %, erfroren 16 %, erschossen 9 %, Verrat 6 %, verhungert 5 % |
| kriegerisch | 2,5 | erfroren 22 %, verhungert 21 %, fortgegangen 19 %, erschossen 11 %, Wurm 10 % |
| roter Weg | 9,1 | geopfert 54 %, erschlagen 17 %, erschossen 7 %, verschlungen 7 %, fortgegangen 3 % |
| Blutrausch | 5,8 | geopfert 58 %, erschlagen 18 %, Hunde 9 %, verhungert 5 %, Felsbrocken 3 % |
| planlos | 6,0 | verhungert 71 %, erschlagen 15 %, fortgegangen 6 %, erfroren 3 %, geopfert 2 % |
| tut nichts | 5,9 | verhungert 47 %, erschlagen 44 %, fortgegangen 5 %, erschossen 3 %, gestürzt 1 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 84 % | 29,0 | 13,2 | 2,5 | 77 % | 0,2 |
| rastet nie | 74 % | 28,5 | 12,7 | 3,2 | 47 % | 0,5 |
| füttert nie | 10 % | 22,8 | 11,9 | 3,1 | 9 % | 0,5 |
| eilt immer | 39 % | 28,8 | 8,5 | 5,3 | 34 % | 0,3 |
| achtet nicht auf die Balance | 29 % | 28,6 | 10,5 | 5,3 | 25 % | 0,7 |
| baut keine Verteidigung | 66 % | 28,2 | 7,6 | 11,3 | 81 % | 0,1 |
| verzichtet auf den Pechkessel | 85 % | 29,0 | 13,2 | 2,5 | 79 % | 0,2 |
| ruft nie jemanden zurück | 85 % | 29,0 | 13,8 | 2,8 | 80 % | 0,1 |
| nimmt immer den kurzen Weg | 50 % | 21,4 | 6,8 | 5,5 | 50 % | 0,4 |
| opfert ein Mal am Blutaltar | 87 % | 28,1 | 11,1 | 4,0 | 84 % | 0,1 |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 1,9 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 80 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 5,4 je Partie (80 % treffen), Horn Toss 3,8 je Partie (91 % treffen), Roar 1,8 je Partie (76 % treffen), Shake them off 0,9 je Partie (71 % treffen).
- **Der Pechkessel:** In 139 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 62 % davon wird gegossen und trifft im Mittel 1,6 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 1,1, Neuling 0,1, gierig 4,0, Raser 0,7, Baumeister 2,4, kriegerisch 0,5, roter Weg 0,6, Blutrausch 0,1, planlos 0,3.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (91 von 91), Crimson auf Wegstück 4 (90 von 91), zum Red Colossus auf Wegstück 6 (78 von 91).
- **Der Wurm** kommt in 621 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 28 von 77, Neuling 0 von 38, gierig 0 von 29, Raser 1 von 28, nur die Stadt 3 von 25, Baumeister 0 von 7, kriegerisch 14 von 72, roter Weg 4 von 61.

## Was vorgekommen ist

alle 25 Befehle, alle 15 Gebäude, alle 8 Angreifer, 17 von 18 Todesarten (nie: LeftBehind), alle 16 Begegnungen, alle 48 Antworten, alle 52 Ausgänge.
