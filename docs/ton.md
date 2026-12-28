# Ton

Alle Klänge und die Musik macht das Tonmodell von Codex, siehe [mitarbeit.md](mitarbeit.md). Im Repo liegen die Bestellungen, die Werkzeuge und die fertigen MP3s, nicht die Rohaufnahmen.

```
scripts/sound/orders.ts   jeder Klang als Bestellung: Name, Länge, was man hören soll
scripts/sound/order.ts    lässt Codex bestellen und holt jede fertige Aufnahme ab
scripts/sound/cut.ts      trennt Varianten, gleicht die Lautheit an, schließt Schleifen, schreibt MP3s und cuts.ts
scripts/sound/listen.ts   schneidet mit, was aus dem gebauten Spiel wirklich herauskommt, und misst es
web/public/sound          die MP3s
web/src/sound             Klangmaschine: Mischpult, Bibliothek, Dauergeräusche, Musik
web/src/world/life/ear.ts          was man von jedem Ereignis der Simulation hört
web/src/world/life/soundscape.ts   was man ohne Ereignis hört: Schritte, Atem, Wind, Feuer, Leben in der Stadt
```

## Was man hören soll

- Die Welt klingt handgemacht: Holz, Seil, Fell, Stein. Nah und trocken aufgenommen, nichts Elektronisches, keine Sprache. Die Musik spielen wenige Leute auf alten Instrumenten, als säßen sie am Feuer.
- **Ein Motiv** hält alles zusammen: fünf steigende Töne, D F G A C, die auf das tiefe D zurückfallen. Es kommt in jedem Stück vor, in den Ruinen auf dem Kopf, auf dem roten Weg verzerrt, bei der Ankunft zum ersten Mal in Dur.
- **Zwischen zwei Stücken ist rund eine Minute Ruhe.** Dann hört man das Land. Musik ohne Pause nutzt sich ab, denn eine Reise dauert eine halbe Stunde.
- Was man hört, sagt etwas: Die Stadt knarrt lauter, je schiefer und schwerer sie sitzt. Jedes Land hat seinen eigenen Tritt. Jede Lampe, die angeht, ist jemand von uns.

## Welche Musik wann

Die Regeln stehen als reine Funktionen in `web/src/sound/score.ts`, was die Musik vom Spiel wissen will, in `accompany.ts`.

| Was geschieht | Stück |
| --- | --- |
| Titelbild, Aufbruch | `title`, `begin` |
| Der Wurm ist da | `wyrm` |
| Kampf: mehrere Gegner oder ein großer sind nah | `battle` und `battle-2` im Wechsel |
| Jemand ist da, den man nicht bekämpfen soll, oder der Frost ist näher als 20 Sekunden | `frost`, höchstens 75 Sekunden am Stück |
| Das Tier ist rot | `red-1` bis `red-3` |
| Alle sitzen am Feuer | `fire` |
| Letztes Wegstück | `last`, einmal |
| Nacht | `night` und `night-2` im Wechsel, danach das Stück des Landes |
| sonst | das Stück des Landes. Für Wiesen und Berge, wo man am längsten ist, gibt es zwei |
| Ende | `arrival` oder `defeat`, einmal |

Von oben nach unten: Das Obere verdrängt das Untere. `battle`, `wyrm` und `frost` laufen im Kreis, solange ihr Grund besteht, und noch vier Sekunden länger. Danach ist erst einmal Ruhe.

## Mischung

- `cut.ts` bringt alles auf dieselbe Lautheit nach ITU-R BS.1770: einzelne Klänge auf −18 LUFS im lautesten Zehntel einer Sekunde, Dauergeräusche auf −23 und Musik auf −20 im Ganzen. Wie laut etwas im Spiel ist, steht allein in `web/src/sound/mix.ts`, in Dezibel dazu.
- Drei Regler: Musik, Welt, Oberfläche. Dazu ein Schalter, Taste N. Bei Pause klingen Welt und Musik wie durch eine Wand. Vor großen Augenblicken treten Musik, Wind und Feuer zurück (`ducks`).
- Musik wird leicht verdichtet: Was gezupft wird, steht sonst weit über allem, was man daneben hören will.
- **Was immer wiederkommt, macht müde.** Darum sind die Schritte nach einer Rast schwer und werden leiser, je länger man geht. Dauergeräusche enthalten keine Rufe, sonst kommt derselbe Vogel alle vierzig Sekunden: Lerche, Falke, Eule und Möwe rufen einzeln, aus einer zufälligen Richtung (`CALLS` in `soundscape.ts`).
- `every` und `most` in `mix.ts` verhindern, dass bei dreifacher Geschwindigkeit alles auf einmal klingt.
- Geladen wird erst, was gebraucht wird, und nichts vor dem ersten Klick: Vorher erlaubt kein Browser Ton. Wer den Ton oder einen Regler ganz abstellt, lädt davon nichts (`hears` in `sound/index.ts`). Ein Musikstück, das sich nicht laden lässt, wird nach 20 Sekunden wieder versucht. Was zu spät kommt, bleibt weg. Höchstens rund 170 MB Ton liegen entpackt im Speicher (`library.ts`).
- **MP3, weil es jeder Browser kann.** Opus wäre kleiner, aber Safari ist damit unzuverlässig.

## Einen Klang dazustellen

1. In `orders.ts` eine Zeile: `takes` für mehrere Varianten auf einer Aufnahme, `one` für einen einzelnen Klang, `air` für etwas ohne Ende, `music`, `roundAndRound` für Musik im Kreis, `sting` für ein paar Töne.
2. `node scripts/sound/order.ts <Name>`, danach `node scripts/sound/cut.ts <Name>`. Eine Aufnahme dauert etwa sieben Sekunden.
3. Eine Zeile in `mix.ts`, der Compiler verlangt sie.
4. Benutzen: in `ear.ts` für ein Ereignis, sonst dort, wo das Bild den genauen Augenblick kennt, mit `scene.sound(name, x)`. Ein Klang, den niemand benutzt, lässt `sound.test.ts` scheitern.
5. `npx vite build` und mit `listen.ts` mitschneiden.

Was sich gezeigt hat:

- Varianten hält das Modell erst ab drei Sekunden Abstand auseinander. `takes` sorgt dafür.
- Klingt eine Aufnahme zu dumpf oder zu scharf, hilft `tone` in der Bestellung: ein paar Dezibel um eine Frequenz. `from` lässt den Anfang weg.
- Eine misslungene Aufnahme bekommt `again: 1`: Eine andere Zahl ist ein anderer Versuch. „Endet in Stille“ nimmt es wörtlich, dann ist nach einem Viertel Schluss.
- Lehnt das Modell etwas ab, nicht umformulieren, sondern weglassen oder einen anderen Klang nehmen.
- Codex darf dabei nur in seinen eigenen Ordner schreiben und braucht kein Netz. Die Dateien holt `order.ts` mit dem Hilfsprogramm des Plugins. Die Links gelten zehn Minuten.
- `gpt-6.2-sol` bestellt, hören kann es nicht. Zum Abhören eignet sich `gpt-6.3-astra`: Dateien mit Namen ohne Bedeutung in einen Ordner legen und fragen, was es hört.
