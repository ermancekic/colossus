# Mitarbeit

Regeln für alle, die hier weiterbauen, Menschen und Agenten. Der Plan steht in [etappen.md](etappen.md).

## Was der Auftraggeber will

- Ein Aufbauspiel auf dem Rücken eines riesigen wandernden Tieres. **Spaß und Leben gehen vor Menge.**
- Spätere Wünsche haben Vorrang vor früheren. Diese kamen nach dem ersten Auftrag und gelten:
  - Das Spiel ist **komplett auf Englisch**, auch jeder Name.
  - Die Welt wirkt **groß und episch**: weiter Blick, viele Ebenen mit Parallaxe.
  - Es darf **düster und blutig** werden. Menschen können sterben, Angreifer sind brutal.
  - **Sehr viel Inhalt**, jeder mit eigenen Bildern.
  - Er will unterwegs **Bilder sehen**, was gerade entsteht.
- Sprich ihn auf Deutsch und mit du an. Frag nur, wenn eine Entscheidung wirklich seine ist und sich später schwer ändern lässt. Sonst entscheide und mach weiter.
- Entscheidungen kurz in [spielkonzept.md](spielkonzept.md) festhalten.

## Agenten und Modelle

- Agenten ausschließlich mit **Opus 5.6 (`claude-opus-5-6`) und Effort `xhigh`**. Beides bei jedem Agenten ausdrücklich angeben, auch bei eingebauten Typen und bei Agenten, die ein Agent startet. Lässt sich beides nicht festlegen, diesen Typ nicht nehmen.
- Ist das Modell nicht verfügbar oder ein Limit erreicht: nicht ausweichen, Bescheid sagen.
- Mehrere Agenten parallel über Workflows, jeder mit eigenem Bereich, damit niemand dieselben Dateien ändert.
- Nach einer Pause dieselben Agenten fortsetzen, keine neuen anfangen.

## Bilder

- Alle Sprites, Animationen und Icons **nur über den Pixelator-MCP**. Keine Bildgeneratoren, keine Skripte, die Pixel erzeugen. Vor dem Zeichnen `get_workflow` aufrufen und dem Artist Guide folgen, dann [grafikstil.md](grafikstil.md) lesen.
- Licht, Wetter, Teilchen und Schwanken entstehen im Code.
- `export_asset` mit `outputDir` direkt nach `web/public/assets`, Größe 1×, Animationen als `sheet`. Name, Größe, Ankerpunkt und Phasen zuerst in `web/src/assets/manifest.ts` eintragen.
- Ein neues Bild und der Code, der es benutzt, kommen **zusammen** auf `main`: `npm run check` scheitert an fehlenden und an unbenutzten Bildern.
- Das Spiel braucht Pixelator weder beim Bauen noch beim Spielen. In `/home/erman/repositories/Pixelator` nur lesen.
- Ein unabhängiger Agent sieht sich neue Bilder nebeneinander und im laufenden Spiel an und lässt schwache überarbeiten.

## Ton

Klänge und Musik **nur über die Codex-CLI**: `codex exec -m gpt-6.2-sol -c model_reasoning_effort=xhigh`. Das ist die einzige Ausnahme von der Modellregel oben und gilt nur für Ton. Ob das Sound-Modell über diesen Zugang wirklich Dateien liefert, hat noch niemand ausprobiert.

## Oberfläche

Für alles im Frontend, also Menüs, Anzeigen und Dialoge, den Skill `design-taste-frontend` laden, vor dem Entwurf und noch einmal für die Prüfung am Ende. Er gilt nicht für die Spielwelt. Die Oberfläche verdeckt möglichst wenig vom Koloss, Balance, Laune und Vorräte sind auf einen Blick lesbar. Wie sie aufgebaut ist: [oberflaeche.md](oberflaeche.md).

## Code

- Alle Spielregeln stehen in `crates/sim`, nichts davon im Frontend. Was die Oberfläche wissen muss, sagt ihr die Simulation.
- Nur ganze Zahlen und feste Reihenfolgen im Zustand, damit nativ und im Browser dasselbe herauskommt ([architektur.md](architektur.md)).
- **Ein neues Feld im Spielstand braucht eine neue `SAVE_VERSION`**, eine Ergänzung in `save::upgrade` und einen echten Stand der alten Version in `tests/fixtures/old`.
- Ein neuer Befehl muss auch in `tests/support/trace.ts` und in die Bots, sonst schlagen Typprüfung oder Tests an.
- Wer eine Zahl in `tuning.rs` ändert, spielt die tausend Partien neu.
- Code und Kommentare auf Englisch, Dokumente auf Deutsch, Spieltexte auf Englisch.
- Für PixiJS 8 und wasm-bindgen in die aktuelle Dokumentation schauen, nicht auf das Gedächtnis verlassen.

## Git

- Kleine, sinnvolle Schritte. **Auf `main` baut das Projekt immer, und die Tests laufen durch**: vorher `npm run check`.
- Arbeiten mehrere gleichzeitig, bekommt jeder einen eigenen `git worktree` mit eigenem Zweig. Vor dem Zusammenführen `main` holen und prüfen, und immer nur einer führt zusammen.
- Nach jedem fertigen Schritt zu `ermancekic/colossus` pushen. Das Repo **bleibt privat**: keine GitHub Pages, keine Releases, keine andere Veröffentlichung.
- Exportierte Bilder gehören ins Repo. Build-Ergebnisse, Abhängigkeiten und Zugangsdaten nicht.

## Der Laptop

8 Threads, 13 GB RAM, integrierte Radeon 610M. Immer nur ein `cargo`-Build zur Zeit, je Agent ein Browser. Headless Chrome nimmt die echte Grafikkarte nur mit den Schaltern aus `tests/support/chrome.ts`. Bildraten nur messen, wenn sonst nichts läuft, das Skript warnt.

## Prüfen

Bestandene Tests zeigen nicht, ob es gut aussieht und Spaß macht. Darum regelmäßig **spielen**, mit echten Eingaben, und die Bilder ansehen:

```sh
npm start -- --no-open
npm run play -- anna start
npm run play -- anna 'click 640 267' 'run 2' look
npm run play -- anna stop
```

`npm run play -- help` nennt alle Schritte. Zwischen zwei Aufrufen steht die Zeit im Spiel still. Die Bilder liegen in `tmp/play/<name>/`.

Am meisten gebracht haben **Testrunden mit unabhängigen Agenten**, die nichts ändern dürfen, ganze Reisen spielen und Befunde nach Schwere melden, mit Startwert, Zeitpunkt und Bild:

| Rolle | findet |
| --- | --- |
| Neuling, liest weder Dokumente noch Code | was das Spiel nicht erklärt |
| Stratege, liest alles | leere Entscheidungen, einen besten Weg, nutzlose Gebäude |
| Kämpfer auf dem roten Weg | ob Kampf und Drama tragen |
| Zerstörer | Fehler bei Größen, Spielständen, Tasten, zwei Dingen zugleich |
| Prüfer der Oberfläche, mit dem Skill | Lesbarkeit, Überdeckung, Stilbrüche |

Danach behebt je ein Agent einen Bereich, und ein Prüfer stellt jeden schweren Befund nach. Ein Befund gilt erst als behoben, wenn ihn jemand im laufenden Spiel nicht mehr sieht.
