# Bot-Bericht

Geschrieben von `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md`. Nicht von Hand ändern. Jede Spielweise bekommt dieselben Welten. Die Spieler sehen nur, was die Oberfläche zeigt, schauen alle ein bis sieben Sekunden hin, übersehen manches und brauchen für jeden Klick einen Moment (`crates/cli/src/player`).

## Was die Zahlen sagen

Von 100 Partien kommen an: sorgfältig 91, kriegerisch 85, roter Weg 74, Neuling 38, Raser 30, gierig 21, nur die Stadt 12, Baumeister 5, Blutrausch 0, planlos 0, tut nichts 0.
Eine einzige schlechte Angewohnheit bringt den sorgfältigen Spieler von 89 auf bis zu 7 (»füttert nie«). Am ehesten verzeiht das Spiel »ruft nie jemanden zurück«: 92 kommen an, mit 2,1 statt 2,4 Toten.
Verlieren der sorgfältige Spieler oder der Neuling, dann zu 100 % nach Minute 12 und nach im Mittel 12 Rückschlägen, nicht durch einen einzigen Schlag.

## Spielweisen

Anteile in Prozent, sonst Mediane. »Leute«, »Tote« und »Zustand« (Gesundheit des Tiers) gelten für angekommene Partien, in Klammern über alle. »Fast« zählt, wie oft der Zorn über 70 % stand und wieder verflog.

| Spielweise | Partien | Ankunft | rot | Tier tot | verlassen | Minuten | Leute | Tote | Zustand | Gebäude | Kämpfe | Schütteln + fast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sorgfältig | 91 | 91 | 0 | 8 | 1 | 28,6 | 15 (15) | 2 (2) | 94 % | 17 | 8 | 0,1 + 1,0 |
| Neuling | 91 | 38 | 0 | 57 | 4 | 25,5 | 10 (10) | 3 (3) | 70 % | 11 | 6 | 1,5 + 1,8 |
| gierig | 91 | 21 | 0 | 76 | 3 | 27,9 | 15 (12) | 3 (5) | 78 % | 17 | 8 | 1,1 + 1,4 |
| Raser | 91 | 30 | 0 | 65 | 5 | 28,2 | 10 (9) | 2 (3) | 75 % | 16 | 7 | 0,4 + 0,9 |
| nur die Stadt | 91 | 12 | 0 | 67 | 21 | 26,1 | 10 (6) | 4 (8) | 84 % | 5 | 6 | 3,8 + 2,8 |
| Baumeister | 91 | 5 | 0 | 80 | 14 | 26,0 | 9 (10) | 15 (7) | 88 % | 18 | 5 | 1,2 + 1,1 |
| kriegerisch | 91 | 85 | 0 | 10 | 5 | 28,0 | 14 (13) | 1 (1) | 92 % | 16 | 9 | 0,3 + 1,1 |
| roter Weg | 91 | 74 | 71 | 7 | 20 | 26,4 | 6 (4) | 9 (9) | 44 % | 13 | 10 | 1,4 + 2,1 |
| Blutrausch | 91 | 0 | 0 | 93 | 7 | 10,1 | – (5) | – (5) | – | 8 | 2 | 5,0 + 3,9 |
| planlos | 91 | 0 | 0 | 3 | 97 | 9,4 | – (0) | – (6) | – | 1 | 1 | 0,7 + 0,5 |
| tut nichts | 91 | 0 | 0 | 8 | 92 | 13,0 | – (0) | – (6) | – | 2 | 2 | 5,3 + 3,6 |

## Wann Partien enden

Je Säule 3 Minuten, obere Zeile Ankunft, untere Zeile Niederlage.

```
Minute          0  3  6  9 12 15 18 21 24 27 30 33 36 39 42
sorgfältig      ·  ·  ·  ·  ·  ·  ·  ·  ▁  █  ▂  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▂  ▂  ▂  █  ▂  ·  ·  ·  ·
Neuling         ·  ·  ·  ·  ·  ·  ▁  ▂  █  ▄  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▂  ▃  ▆  █  ▃  ·  ·  ·  ·  ·
gierig          ·  ·  ·  ·  ·  ·  ·  ·  ▂  ▅  █  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▁  ▂  ▃  ▆  █  ▅  ▂  ·  ·  ·
Raser           ·  ·  ·  ·  ·  ·  ·  ·  ▃  █  ▇  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ·  ·  ▂  █  █  ▅  ▁  ·  ·  ·
nur die Stadt   ·  ·  ·  ·  ·  ·  ·  ·  ▂  █  ·  ·  ·  ·  ·
                ·  ·  ·  ·  ▁  ▁  ▃  ▃  █  █  ▁  ·  ·  ·  ·
Baumeister      ·  ·  ·  ·  ·  ·  ·  ·  ·  █  ▂  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▁  ▂  ▆  █  ▄  ▄  ▁  ·  ·  ·
kriegerisch     ·  ·  ·  ·  ·  ·  ·  ·  ▄  █  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ·  ▂  ▂  █  █  ▄  ·  ·  ·  ·
roter Weg       ·  ·  ·  ·  ·  ·  ·  ▂  ▇  █  ▁  ·  ·  ·  ·
                ·  ·  ·  ·  ·  ▄  ▂  ▆  █  ▃  ·  ·  ·  ·  ·
Blutrausch      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▂  ▇  █  █  ▂  ·  ·  ·  ·  ·  ·  ·  ·  ·
planlos         ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ▁  ▆  █  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
tut nichts      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
                ·  ·  ·  ▃  █  ▁  ·  ·  ·  ·  ·  ·  ·  ·  ·
```

## Woran Menschen sterben

Verluste je Partie und ihre häufigsten Gründe.

| Spielweise | je Partie | Gründe |
| --- | --- | --- |
| sorgfältig | 2,4 | fortgegangen 25 %, erschlagen 17 %, Wurm 13 %, Verrat 12 %, verhungert 12 % |
| Neuling | 3,8 | erschlagen 38 %, erschossen 14 %, verhungert 12 %, Wurm 11 %, erfroren 7 % |
| gierig | 6,5 | erfroren 28 %, verhungert 25 %, fortgegangen 14 %, erschlagen 14 %, erschossen 8 % |
| Raser | 3,8 | erfroren 35 %, erschlagen 28 %, Wurm 8 %, fortgegangen 8 %, erschossen 7 % |
| nur die Stadt | 8,6 | erschlagen 41 %, erfroren 24 %, fortgegangen 11 %, erschossen 11 %, Hunde 4 % |
| Baumeister | 8,7 | erschlagen 49 %, erfroren 20 %, erschossen 12 %, fortgegangen 4 %, verhungert 4 % |
| kriegerisch | 2,4 | verhungert 32 %, fortgegangen 21 %, erschossen 11 %, erschlagen 10 %, Wurm 8 % |
| roter Weg | 9,4 | geopfert 57 %, erschlagen 15 %, verschlungen 9 %, erschossen 6 %, fortgegangen 4 % |
| Blutrausch | 5,3 | geopfert 63 %, Hunde 9 %, erschlagen 9 %, verhungert 6 %, verschlungen 5 % |
| planlos | 6,0 | verhungert 74 %, erschlagen 10 %, fortgegangen 5 %, erfroren 3 %, geopfert 2 % |
| tut nichts | 5,7 | verhungert 53 %, erschlagen 35 %, fortgegangen 5 %, erschossen 5 %, Krähen 1 % |

## Einzelne Entscheidungen

Der sorgfältige Spieler mit genau einer geänderten Gewohnheit, in denselben 100 Welten.

| Er … | Ankunft | Minuten | Leute | Tote | Zustand | Schütteln |
| --- | --- | --- | --- | --- | --- | --- |
| ändert nichts | 89 % | 28,6 | 13,6 | 2,4 | 80 % | 0,1 |
| rastet nie | 62 % | 28,4 | 11,7 | 4,0 | 41 % | 0,9 |
| füttert nie | 7 % | 23,6 | 12,4 | 2,4 | 7 % | 0,9 |
| eilt immer | 44 % | 28,9 | 9,6 | 4,2 | 38 % | 0,4 |
| achtet nicht auf die Balance | 27 % | 28,5 | 10,6 | 4,4 | 24 % | 0,9 |
| baut keine Verteidigung | 66 % | 28,1 | 8,0 | 10,1 | 73 % | 0,2 |
| verzichtet auf den Pechkessel | 89 % | 28,6 | 13,6 | 2,4 | 79 % | 0,2 |
| ruft nie jemanden zurück | 92 % | 28,9 | 13,7 | 2,1 | 82 % | 0,1 |
| nimmt immer den kurzen Weg | 45 % | 21,0 | 5,9 | 6,1 | 47 % | 0,5 |
| opfert ein Mal am Blutaltar | 88 % | 28,2 | 10,8 | 3,9 | 83 % | 0,1 |

## Spannung

- **Leerlauf** bei sorgfältigem Spieler und Neuling: Länger als 40 Sekunden passiert nichts, was man entscheiden oder ansehen müsste, 1,9 Mal in zehn Minuten. Die längste Lücke einer Partie dauert im Mittel 80 Sekunden. Fundstellen, die alle 15 Sekunden kommen, sind dabei nicht mitgezählt.
- **Die ersten drei Minuten:** In 0 von 1001 Partien verliert man dort jemanden, Opfer am Blutaltar nicht mitgezählt.
- **Schläge des Tiers:** Stomp 5,7 je Partie (79 % treffen), Horn Toss 3,8 je Partie (91 % treffen), Roar 1,6 je Partie (75 % treffen), Shake them off 1,0 je Partie (71 % treffen).
- **Der Pechkessel:** In 132 Angriffen klettert jemand hoch, während ein besetzter Kessel steht. In 74 % davon wird gegossen und trifft im Mittel 1,7 Kletterer.
- **Die brennende Straße**, Feuer je Partie: sorgfältig 1,9, Neuling 1,0, gierig 5,4, Raser 2,7, Baumeister 2,9, kriegerisch 1,4, roter Weg 1,3, Blutrausch 0,4, planlos 0,7.
- **Der rote Weg:** Stained wird das Tier im Mittel auf Wegstück 2 (91 von 91), Crimson auf Wegstück 4 (90 von 91), zum Red Colossus auf Wegstück 6 (86 von 91).
- **Der Wurm** kommt in 611 von 1001 Partien.

## Die zweite Reise

Wer angekommen ist, zieht mit derselben Stadt weiter. Es schaffen: sorgfältig 28 von 83, Neuling 1 von 35, gierig 2 von 19, Raser 2 von 27, nur die Stadt 2 von 11, Baumeister 2 von 5, kriegerisch 14 von 77, roter Weg 1 von 67.

## Was vorgekommen ist

alle 25 Befehle, alle 15 Gebäude, alle 8 Angreifer, 16 von 18 Todesarten (nie: Shaken, LeftBehind), alle 16 Begegnungen, alle 48 Antworten, alle 52 Ausgänge.
