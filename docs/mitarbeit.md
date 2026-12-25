# Mitarbeit

Regeln für alle, die hier weiterbauen. Der Plan steht in [etappen.md](etappen.md). Was der Auftraggeber in einem neuen Auftrag sagt, geht vor.

## Was der Auftraggeber will

- Ein Aufbauspiel auf dem Rücken eines riesigen wandernden Tieres, das Spaß macht und lebendig wirkt.
- Diese Wünsche kamen nach dem ersten Auftrag und gehen vor:
  - Das Spiel ist **komplett auf Englisch**, auch jeder Name.
  - Die Welt wirkt **groß und episch**: weiter Blick, viele Ebenen mit Parallaxe.
  - Es darf **düster und blutig** werden. Menschen können sterben, Angreifer sind brutal.
  - **Sehr viel Inhalt**, mit eigenen Bildern.
  - Er will unterwegs **Bilder sehen**, was gerade entsteht.
- Zusammen heißt das: viel Inhalt, aber nichts Lebloses und keine Funktion nur der Zahl wegen.
- Sprich ihn auf Deutsch und mit du an. Frag nur, wenn eine Entscheidung wirklich seine ist und sich später schwer ändern lässt. Sonst entscheide und mach weiter.
- Entscheidungen kurz in [spielkonzept.md](spielkonzept.md) festhalten.

**Bilder zeigen:** Auf seinem Laptop gibt es dafür die Seite `/home/erman/repositories/colossus/progress/index.html`, nicht im Repo. `python3 progress/add.py --now "<Stand>" --title "<Titel>" --text "<Text>" "<Bild>:<Vergrößerung>:<Bildtext>"` fügt einen Eintrag hinzu. Liest er von einem anderen Gerät mit, die wichtigsten Bilder zusätzlich direkt schicken. Nichts davon veröffentlichen.

## Agenten und Modelle

- Agenten ausschließlich mit **Opus 5.6 (`claude-opus-5-6`) und Effort `xhigh`**. Beides bei jedem Agenten ausdrücklich angeben, in Workflows wie bei einzelnen, auch bei eingebauten Typen und bei Agenten, die ein Agent startet. Lässt sich beides nicht festlegen, diesen Typ nicht nehmen.
- Ist das Modell nicht verfügbar oder ein Limit erreicht: nicht auf ein anderes ausweichen, Bescheid sagen. Nach dem Zurücksetzen des Limits von selbst weitermachen.
- Mehrere Agenten parallel über Workflows. **Vorher** legt einer fest und bringt auf `main`, was alle brauchen: Befehle und Zustand in `crates/sim/src/api.rs`, Namen und Größen der Bilder, einen kurzen Absatz im Spielkonzept. Dann bekommt jeder seinen eigenen Bereich, damit niemand dieselben Dateien ändert.
- Jeder Agent bekommt diese Datei als Pflichtlektüre genannt.
- Nach einer Pause dieselben Agenten fortsetzen, keine neuen anfangen: `Workflow({scriptPath, resumeFromRunId})`. Fertige kommen aus dem Zwischenspeicher, unterbrochene laufen weiter. Manche beginnen dabei doch von vorn. Dann hilft ein Protokoll aus ihrem gespeicherten Gespräch.

## Bilder

- Alle Sprites, Tiles, Animationen und Icons **nur über den Pixelator-MCP**. Keine Bildgeneratoren, keine Skripte, die Pixel erzeugen. Vor dem Zeichnen `get_workflow` aufrufen und dem Artist Guide folgen, dann [grafikstil.md](grafikstil.md) lesen.
- Fehlen die Pixelator-Werkzeuge in deiner Sitzung, sag es dem Auftraggeber gleich am Anfang und arbeite so lange mit Platzhaltern am Code.
- Bis ein Bild fertig ist, sind einfarbige Platzhalter in Ordnung: `fill` im Manifest. `npm test` meldet fehlende Bilder nur, `npm run check` scheitert an fehlenden und an unbenutzten. Bild und Code kommen deshalb **zusammen** auf `main`, dort gibt es keine Platzhalter.
- Licht, Wetter, Teilchen und Schwanken entstehen im Code.
- `export_asset` mit `outputDir` direkt nach `web/public/assets`, Größe 1×, Animationen als `sheet`. Name, Größe, Ankerpunkt und Phasen zuerst in `web/src/assets/manifest.ts` eintragen.
- Das Spiel braucht Pixelator weder beim Bauen noch beim Spielen. In `/home/erman/repositories/Pixelator` nur lesen.
- Ein unabhängiger Agent sieht sich neue Bilder nebeneinander und im laufenden Spiel an und lässt schwache überarbeiten.

## Ton

Klänge und Musik **nur über die Codex-CLI**: `codex exec -m gpt-6.2-sol -c model_reasoning_effort=xhigh`. Das ist die einzige Ausnahme von der Modellregel oben und gilt nur für Ton. Ob das Sound-Modell über diesen Zugang wirklich Dateien liefert, hat noch niemand ausprobiert.

## Oberfläche

Für alles im Frontend, also Menüs, Anzeigen, Dialoge und Startbildschirm, den Skill `design-taste-frontend` laden, vor dem Entwurf und noch einmal für die Prüfung am Ende. Jeder Agent, der an der Oberfläche arbeitet, lädt ihn selbst. Er gilt nicht für die Spielwelt.

Die Oberfläche folgt dem Grafikstil und muss sichtbar dazu passen, Icons und Zierelemente kommen aus Pixelator. Sie verdeckt möglichst wenig vom Koloss, Balance, Laune und Vorräte sind auf einen Blick lesbar. Wie sie aufgebaut ist: [oberflaeche.md](oberflaeche.md).

## Code

- Alle Spielregeln stehen in `crates/sim`, nichts davon im Frontend. Was die Oberfläche wissen muss, sagt ihr die Simulation.
- Nur ganze Zahlen und feste Reihenfolgen im Zustand, damit nativ und im Browser dasselbe herauskommt ([architektur.md](architektur.md)).
- **Ein neues Feld im Spielstand braucht eine neue `SAVE_VERSION`**, einen Schritt in `save::upgrade` und einen echten Stand der **neuen** Version in `tests/fixtures/old`, zum Beispiel `cargo run --release -p colossus-cli -- fixture full-town > tests/fixtures/old/version-10.colossus.json`. Alte Stände dort nie neu schreiben.
- Ein neuer Befehl muss auch in `tests/support/trace.ts` und in die Bots, sonst schlagen Typprüfung oder Tests an.
- Neue Typen für das Frontend in `crates/xtask/src/main.rs` eintragen: in `declare!`, und Aufzählungen, die als Zahl im Bildpuffer stehen, zusätzlich in `orders!`.
- Wer eine Regel oder eine Zahl in `tuning.rs` ändert, spielt die tausend Partien neu.
- Code und Kommentare auf Englisch, Dokumente auf Deutsch, Spieltexte auf Englisch.
- Für PixiJS 8 und wasm-bindgen in die aktuelle Dokumentation schauen, nicht auf das Gedächtnis verlassen.

## Git

- Kleine, sinnvolle Schritte. **Auf `main` baut das Projekt immer, und die Tests laufen durch**: vorher `npm run check`.
- Arbeiten mehrere gleichzeitig, bekommt jeder einen eigenen `git worktree` mit eigenem Zweig. Vor dem Zusammenführen `main` holen und prüfen, und immer nur einer führt zusammen. Ein Worktree braucht gut 2 GB und baut beim ersten Mal alles neu.
- Nach jedem fertigen Schritt zu `ermancekic/colossus` pushen. Das Repo **bleibt privat**: keine GitHub Pages, keine Releases, keine andere Veröffentlichung.
- Exportierte Bilder gehören ins Repo. Build-Ergebnisse, Abhängigkeiten und Zugangsdaten nicht.

## Der Laptop

- 8 Threads, 13 GB RAM, integrierte Radeon 610M. Immer nur ein `cargo`-Build zur Zeit, über alle Worktrees hinweg, und je Agent ein Browser. Das erzwingt nichts, also einteilen.
- Findet die Shell `cargo` nicht: `. ~/.cargo/env`. Die `npm`-Befehle finden es selbst.
- Headless Chrome nimmt die echte Grafikkarte nur mit den Schaltern aus `tests/support/chrome.ts`.
- Bildraten nur messen, wenn sonst nichts läuft. Das Skript warnt.
- Eigene Server und Browser am Ende beenden.

## Prüfen

Bestandene Tests zeigen nicht, ob es gut aussieht und Spaß macht. Darum regelmäßig **spielen**, mit echten Eingaben, und die Bilder ansehen:

```sh
PORT=5401 npm start -- --no-open &      # läuft, bis man es beendet
export PORT=5401
npm run play -- anna start
npm run play -- anna 'click 640 267' 'run 2' look
npm run play -- anna stop
```

- `npm run play -- help` nennt alle Schritte. Zwischen zwei Aufrufen steht die Zeit im Spiel still. Die Bilder liegen in `tmp/play/<name>/`.
- **Jeder Worktree braucht eigene Ports.** Ohne `PORT` benutzen alle Spiele 5198, und wer als Zweiter startet, spielt den Stand des Ersten. Die Browser-Tests starten einen eigenen Server: `PORT=5402 npm run check`, also nicht der Port, auf dem gerade das Spiel läuft.
- Jede Sitzung beginnt mit leerem Browser, Spielstände überleben `stop` nicht. Vor jedem Klick mit `look` nachsehen, wo der Knopf liegt: Sobald es einen Spielstand gibt, steht „Continue“ davor.
- An eine bestimmte Stelle springen: mit `colossus stop` einen Stand erzeugen ([simulation.md](simulation.md), Abstimmung), dann `'file <absoluter Pfad>'`, im Spiel „Saved journeys“, „Open a file“, „Load“.

Am meisten gebracht haben **Testrunden mit unabhängigen Agenten**, die nichts ändern dürfen, ganze Reisen spielen und Befunde nach Schwere melden, mit Startwert, Zeitpunkt und Bild:

| Rolle | findet |
| --- | --- |
| Neuling, liest weder Dokumente noch Code | was das Spiel nicht erklärt |
| Stratege, liest alles | leere Entscheidungen, einen besten Weg, nutzlose Gebäude |
| Kämpfer auf dem roten Weg | ob Kampf und Drama tragen |
| Zerstörer | Fehler bei Größen, Spielständen, Tasten, zwei Dingen zugleich |
| Prüfer der Oberfläche, mit dem Skill | Lesbarkeit, Überdeckung, Stilbrüche |

Danach behebt je ein Agent einen Bereich, und ein Prüfer stellt jeden schweren Befund nach. Ein Befund gilt erst als behoben, wenn ihn jemand im laufenden Spiel nicht mehr sieht.
