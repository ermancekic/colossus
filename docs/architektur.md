# Architektur

```
crates/sim     alle Spielregeln, ohne Browser, Dateien, Grafik, Gleitkomma
crates/wasm    dünne Hülle für den Browser (wasm-bindgen)
crates/cli     Bots, Protokolle und Berichte ohne Grafik
crates/xtask   baut das wasm-Paket und die TypeScript-Typen
web/src/sim    lädt wasm, Zeitschritte, Interpolation, Ereignisse
web/src/world  Spielwelt mit PixiJS 8
web/src/ui     Menüs und Anzeigen mit React 19
web/src/save   Spielstände in IndexedDB, Export und Import
web/src/i18n   Texte auf Deutsch und Englisch
web/public/assets  aus Pixelator exportierte Grafiken
```

Im Frontend liegen keine Spielregeln. Was erlaubt ist, was es kostet und was es bewirkt, fragt es bei der Simulation ab.

## Schnittstelle

Alle Typen stehen in `crates/sim/src/api.rs`, das Bildformat in `crates/sim/src/frame.rs`. `cargo xtask wasm` erzeugt daraus `web/src/generated/`: wasm-Paket, `types.ts` und `layout.ts`. Der Ordner ist ein Build-Ergebnis und nicht im Repo.

| Richtung | Aufruf | Form | Wann |
| --- | --- | --- | --- |
| hinein | `command(json)` → `Answer` | JSON | bei jeder Handlung |
| hinein | `step(ticks)` | Zahl | je Zeitschritt |
| heraus | `frame_ptr()`, `frame_len()` | `i32`-Puffer im wasm-Speicher | nach jedem Schritt |
| heraus | `take_events()` | JSON-Liste, leer = `""` | nach jedem Schritt |
| heraus | `hud()` | JSON | fünfmal je Sekunde und nach Befehlen |
| heraus | `building(id)`, `resident(id)`, `site(id)`, `placement(kind, moving)` | JSON | nur bei Bedarf |
| heraus | `catalog()` | JSON | einmal |
| beides | `save()`, `Game.load(json)` | JSON-Text | beim Speichern und Laden |
| heraus | `hash()` | Text | in Tests |

Befehle wirken sofort zwischen zwei Schritten. Startwert plus Liste aus (Schritt, Befehl) legt eine Partie vollständig fest.

## Zeit

Die Simulation läuft mit festen 100 ms je Schritt. Die Bildschleife sammelt echte Zeit × Geschwindigkeit (0, 1, 2, 3) und führt fällige Schritte aus, höchstens acht je Bild. Die Grafik behält den vorigen und den aktuellen Puffer und interpoliert Positionen gleicher IDs. Reine Bewegungszierde (Gang, Atmen, Fell, Partikel) rechnet die Grafik selbst mit echter Zeit und zurückgelegtem Weg.

## Gleichheit nativ und wasm

- Nur ganze Zahlen im Zustand, `clippy::float_arithmetic` ist im Crate ein Fehler.
- Keine Hash-Maps (`clippy.toml`), kein `usize` in gespeicherten oder gehashten Daten.
- Der Zustands-Hash ist FNV-1a über den gespeicherten JSON-Text. Er deckt damit auch auf, wenn im Spielstand etwas fehlt.
- Test: `colossus trace` spielt nativ Bot-Partien und schreibt Befehle und Hashes auf, Vitest spielt sie mit dem wasm-Paket nach und vergleicht. Playwright macht dasselbe kürzer im echten Browser.

## Grafik

- Weltpixel werden ganzzahlig vergrößert (bei 1080p 3-fach), ohne Weichzeichnen. Mausrad wechselt zwischen den Stufen.
- Hintergrundebenen, Boden und alles am Boden zeichnet die Grafik direkt und auf Bildschirmpixel gerundet, damit der langsame Lauf weich wirkt.
- Der Koloss mit Stadt wird zuerst in eine kleine Textur in 1× gezeichnet und dann vergrößert. Gedrehte Teile bleiben so im selben Pixelraster.
- Der Rumpf besteht aus senkrechten Streifen, die eine Welle aus Gang, Neigung und Atem verschiebt. Gebäude und Leute folgen derselben Kurve und bleiben aufrecht und scharf.
- Beine: Zwei-Knochen-IK mit Fußpunkten, die am Boden haften. Hals, Kopf und Schwanz: gefederte Ketten.

## Oberfläche

- React liest einen Store, der fünfmal je Sekunde aktualisiert wird. Nichts in React läuft je Bild.
- Auswahl, Baumodus und Zoom liegen in `web/src/game/view-state.ts`, damit Welt und Oberfläche sie teilen.

## Spielstände

Format `{ format, version, savedAt, beastName, tick, hash, state }`. Laden prüft `format` und `version` und hebt ältere Versionen schrittweise an. In IndexedDB: ein automatischer Stand je Minute und beim Verlassen, dazu benannte Stände. Export und Import als `.colossus.json`.

## Befehle

| | |
| --- | --- |
| `npm start` | installiert, was fehlt, baut, startet und öffnet das Spiel |
| `npm run dev` | Entwicklungsserver |
| `npm run check` | Formatierung, Lints, alle Tests |
| `cargo run --release -p colossus-cli -- bots` | Bot-Partien und Bericht |
