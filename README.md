# Colossus

2D-Pixelart-Aufbauspiel für den Browser: eine Stadt auf dem Rücken eines riesigen Wandertiers, das vor dem Winter herzieht.

## Starten

```sh
npm start
```

Installiert fehlende Pakete, baut Simulation und Spiel, startet einen lokalen Server und öffnet den Browser. Beim ersten Mal dauert das ein bis zwei Minuten, danach wenige Sekunden.

Voraussetzungen: [Node.js](https://nodejs.org) ab 24, [Rust](https://rustup.rs) und ein C-Compiler.

## Entwickeln

| | |
| --- | --- |
| `npm run wasm` | Simulation neu bauen |
| `npm run dev` | Entwicklungsserver |
| `npm run check` | Formatierung, Lints und alle Tests (`-- --quick` ohne Browser) |
| `npm run measure` | Bildrate einer voll bebauten Stadt |

## Mehr dazu

[Spielkonzept](docs/spielkonzept.md) · [Spielregeln](docs/simulation.md) · [Architektur](docs/architektur.md) · [Oberfläche](docs/oberflaeche.md) · [Grafikstil](docs/grafikstil.md)
