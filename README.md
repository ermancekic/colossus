# Colossus

Ein Pixelart-Aufbauspiel für den Browser. Ein kleines Volk lebt auf dem Rücken eines Hochlandrinds, das so groß ist wie ein Berg, und zieht mit ihm vor dem Winter her. Du baust die Stadt, schickst Sammler hinunter, hältst das Tier bei Laune und entscheidest, was am Wegrand geschieht. Unterwegs kommen Angreifer, und in der Not gibt es den roten Weg. Eine Reise dauert eine knappe halbe Stunde. Das Spiel selbst ist auf Englisch.

**[Im Browser spielen](https://ermancekic.github.io/colossus/)**, am Rechner mit Maus und Tastatur, in Chrome oder Firefox.

## Selbst starten

```sh
npm start
```

Das installiert, was fehlt, baut das Spiel und öffnet es im Browser: beim ersten Mal in ein bis zwei Minuten, danach in wenigen Sekunden. Beendet wird es mit Strg+C.

Nötig sind [Node.js](https://nodejs.org) ab 24, [Rust](https://rustup.rs), ein C-Compiler und ein Browser mit WebGL 2. Es läuft unter Linux und Windows.

## Tasten

Alles geht auch mit der Maus.

| | |
| --- | --- |
| Leertaste, 1, 2, 3 | Pause, Geschwindigkeit. Fragt eine Begegnung, sind die Ziffern Antworten |
| Q, W, E, R | Rast, langsam, normal, Eile |
| A, D | zurück- und vorausschauen |
| F, S, X, H | füttern, kraulen, festhalten, alle heimrufen |
| C, V, T, G, M | im Kampf: stampfen, mit den Hörnern werfen, brüllen, abschütteln, zu den Waffen |
| L | die Straße hinter uns verbrennen: kostet Holz, hält den Frost und Verfolger auf |
| B, I, P | bauen, Vorräte, Leute |
| Pfeile, Eingabe | Gebäude auswählen, beim Bauen verschieben und setzen |
| Esc, F1 | zurück oder Menü, Kurzanleitung |

## Entwickeln

| | |
| --- | --- |
| `npm run dev` | Entwicklungsserver, vorher einmal `npm run wasm` |
| `npm run wasm` | Simulation neu bauen, nach jeder Änderung in `crates/` |
| `npm run check` | alles, was auf main grün sein muss (`-- --quick` ohne Browser). Braucht Google Chrome |
| `npm run measure` | Bildrate in acht Szenen (`-- --headed` auf dem echten Bildschirm) |
| `npm run play -- help` | das Spiel mit echter Maus und Tastatur steuern, während die Zeit zwischen zwei Aufrufen stillsteht. Für Agenten |

**Weiterbauen:** zuerst [Etappen](docs/etappen.md) (was fertig ist und was kommt) und [Mitarbeit](docs/mitarbeit.md) (wie hier gearbeitet wird) lesen.

Mehr dazu: [Spielkonzept](docs/spielkonzept.md) · [Gefahren](docs/gefahren.md) · [Spielregeln](docs/simulation.md) · [Architektur](docs/architektur.md) · [Oberfläche](docs/oberflaeche.md) · [Grafikstil](docs/grafikstil.md)
