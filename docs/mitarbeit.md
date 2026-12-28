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

**Bilder zeigen:** Auf seinem Laptop gibt es dafür die Seite `/home/erman/repositories/colossus/progress/index.html`, nicht im Repo. Auf dem PC zeigt `node progress/werkzeug/seite.mjs` unter <http://127.0.0.1:5460/> den Stand, die Bilder und einen spielbaren Zwischenstand; was dort steht, kommt aus `progress/seite/stand.json`. `python3 /home/erman/repositories/colossus/progress/add.py --now "<Stand>" --title "<Titel>" --text "<Text>" "<Bild>:<Vergrößerung>:<Bildtext>"` fügt einen Eintrag hinzu. Liest er von einem anderen Gerät mit, die wichtigsten Bilder zusätzlich direkt schicken.

## Agenten und Modelle

- Agenten ausschließlich mit **Opus 5.6 (`claude-opus-5-6`) und Effort `xhigh`**. Beides bei jedem Agenten ausdrücklich angeben, in Workflows wie bei einzelnen, auch bei eingebauten Typen und bei Agenten, die ein Agent startet. Lässt sich beides nicht festlegen, diesen Typ nicht nehmen.
- Ist das Modell nicht verfügbar oder ein Limit erreicht: nicht auf ein anderes ausweichen, Bescheid sagen. Nach dem Zurücksetzen des Limits von selbst weitermachen.
- Mehrere Agenten parallel über Workflows. **Vorher** legt einer fest, was alle brauchen: Befehle und Zustand in `crates/sim/src/api.rs`, Namen und Größen der Bilder im Manifest, einen kurzen Absatz im Spielkonzept. Das kommt auf einen gemeinsamen Zweig, zum Beispiel `ruinen`, von dem alle abzweigen, und erst zusammen mit Bildern und Code auf `main`: `npm run check` scheitert an jedem Namen ohne Bild. Dann bekommt jeder seinen eigenen Bereich, damit niemand dieselben Dateien ändert.
- Jeder Agent bekommt diese Datei als Pflichtlektüre genannt, nur der Neuling unter den Testern nicht. Was er zum Starten und Bedienen braucht, steht in seinem Auftrag.
- **Bist du Unteragent:** Bleib in deinem Bereich, starte keine weiteren Agenten, wenn dein Auftrag es nicht sagt, und richte Fragen und Bilder an den, der leitet. Nur er spricht mit dem Auftraggeber, füllt die Bilderseite, führt zusammen und pusht.
- **Leitest du:** Führ `progress/leitung.md` im Projektordner (nicht im Repo) mit Plan, Stand und zu jedem Workflow `scriptPath` und `runId`. Nach einem Limit oder einer Zusammenfassung des Gesprächs dort zuerst nachlesen. Damit es nach einem Limit von selbst weitergeht, zu Beginn mit `CronCreate` alle 20 bis 30 Minuten eine Nachschau einrichten, die abgebrochene Workflows fortsetzt, und sie am Ende löschen. Sie läuft nur, solange die Sitzung offen ist.
- Nach einer Pause dieselben Agenten fortsetzen, keine neuen anfangen: `Workflow({scriptPath, resumeFromRunId})`. Fertige kommen aus dem Zwischenspeicher, unterbrochene laufen weiter. Manche beginnen dabei doch von vorn. Dann hilft ein Protokoll aus ihrem gespeicherten Gespräch, es liegt unter `~/.claude/projects/-home-erman-repositories-colossus/<Sitzung>/subagents/workflows/<runId>/`.

## Bilder

- Alle Sprites, Tiles, Animationen und Icons **nur über den Pixelator-MCP**. Keine Bildgeneratoren, keine Skripte, die Pixel erzeugen. Vor dem Zeichnen `get_workflow` aufrufen und dem Artist Guide folgen, dann [grafikstil.md](grafikstil.md) lesen.
- Fehlen die Pixelator-Werkzeuge in deiner Sitzung, sag es dem Auftraggeber gleich am Anfang und arbeite so lange mit Platzhaltern am Code.
- Bis ein Bild fertig ist, sind einfarbige Platzhalter in Ordnung: `fill` im Manifest. `npm test` meldet fehlende Bilder nur, `npm run check` scheitert an fehlenden und an unbenutzten. Bild und Code kommen deshalb **zusammen** auf `main`, dort gibt es keine Platzhalter.
- Licht, Wetter, Teilchen und Schwanken entstehen im Code.
- `export_asset` mit `outputDir` direkt nach `web/public/assets`, Größe 1×, Animationen als `sheet`. Name, Größe, Ankerpunkt und Phasen zuerst in `web/src/assets/manifest.ts` eintragen.
- Das Spiel braucht Pixelator weder beim Bauen noch beim Spielen. In `/home/erman/repositories/Pixelator` nur lesen.
- Ein unabhängiger Agent sieht sich neue Bilder nebeneinander und im laufenden Spiel an und lässt schwache überarbeiten.

## Ton

Klänge und Musik **nur über die Codex-CLI**: `codex exec -m gpt-6.2-sol -c model_reasoning_effort=xhigh`. Das ist die einzige Ausnahme von der Modellregel oben und gilt nur für Ton. Seit Dezember 2026 hat Codex dafür das Plugin „Sound“ (`audiogen`) mit einem eigenen Tonmodell. Bestellt wird mit `scripts/sound/order.ts`, das diesen Befehl aufruft. Wie ein Klang entsteht und ins Spiel kommt: [ton.md](ton.md).

## Oberfläche

Für alles im Frontend, also Menüs, Anzeigen, Dialoge und Startbildschirm, den Skill `design-taste-frontend` laden, vor dem Entwurf und noch einmal für die Prüfung am Ende. Jeder Agent, der an der Oberfläche arbeitet, lädt ihn selbst. Er gilt nicht für die Spielwelt.

Die Oberfläche folgt dem Grafikstil und muss sichtbar dazu passen, Icons und Zierelemente kommen aus Pixelator. Sie verdeckt möglichst wenig vom Koloss, Balance, Laune und Vorräte sind auf einen Blick lesbar. Wie sie aufgebaut ist: [oberflaeche.md](oberflaeche.md).

## Code

- Alle Spielregeln stehen in `crates/sim`, nichts davon im Frontend. Was die Oberfläche wissen muss, sagt ihr die Simulation.
- Nur ganze Zahlen und feste Reihenfolgen im Zustand, damit nativ und im Browser dasselbe herauskommt ([architektur.md](architektur.md)).
- **Ein neues Feld im Spielstand braucht eine neue `SAVE_VERSION`**, einen Schritt in `save::upgrade` und einen echten Stand der **neuen** Version in `tests/fixtures/old`, zum Beispiel `cargo run --release -p colossus-cli -- fixture full-town > tests/fixtures/old/version-11.colossus.json`. Alte Stände dort nie neu schreiben. Arbeiten mehrere am Zustand, vergibt der die Nummer, der zusammenführt.
- Ein neuer Befehl muss auch in `tests/support/trace.ts` und in die Bots, sonst schlagen Typprüfung oder Tests an.
- Neue Typen für das Frontend in `crates/xtask/src/main.rs` eintragen: in `declare!`, und Aufzählungen, die als Zahl im Bildpuffer stehen, zusätzlich in `orders!`.
- Wer eine Regel oder eine Zahl in `tuning.rs` ändert, spielt die tausend Partien neu.
- Code und Kommentare auf Englisch, Dokumente auf Deutsch, die README und Spieltexte auf Englisch.
- Für PixiJS 8 und wasm-bindgen in die aktuelle Dokumentation schauen, nicht auf das Gedächtnis verlassen.

## Git

- Kleine, sinnvolle Schritte. **Auf `main` baut das Projekt immer, und die Tests laufen durch**: vorher `npm run check`.
- Arbeiten mehrere gleichzeitig, bekommt jeder einen eigenen Worktree **außerhalb** des Projektordners, daneben unter `colossus-wt`: `git worktree add ../colossus-wt/<name> -b <name> <Basiszweig>`. Er braucht gut 2 GB und baut beim ersten Mal alles neu. Vor dem Zusammenführen `main` holen und prüfen, und immer nur einer führt zusammen. Fertige Worktrees wieder entfernen.
- Der Projektordner selbst bleibt sauber auf `main` und Port 5198 frei, damit der Auftraggeber jederzeit mit `npm start` spielen kann.
- Nach jedem fertigen Schritt zu `ermancekic/colossus` pushen.
- Das Repo ist seit dem 25.12.2026 **öffentlich**, vom Auftraggeber so eingestellt. Nichts Privates in Dateien, Bilder oder Commit-Nachrichten. Commits enden nur mit der Zeile `Co-Authored-By`, **nie mit einem Link zur Sitzung**.
- **Jeder Stand auf `main` geht von selbst online:** <https://ermancekic.github.io/colossus/>. GitHub prüft vorher alles außer den Browser-Tests (`.github/workflows/pages.yml`). Scheitert etwas, bleibt der alte Stand online. Auf `main` gehört deshalb nur, was man spielen kann. Keine Releases.
- Exportierte Bilder gehören ins Repo. Build-Ergebnisse, Abhängigkeiten und Zugangsdaten nicht.

## Die Rechner

| | Projektordner | |
| --- | --- | --- |
| Laptop, Linux | `/home/erman/repositories/colossus` | 8 Threads, 13 GB RAM, integrierte Radeon 610M. Für ihn gilt das Ziel von 60 Bildern je Sekunde |
| PC, Windows 11 | `C:\Repositories\colossus` | 12 Threads, 15 GB RAM, davon oft nur 5 frei, GeForce RTX 5070. Bildraten von hier sagen nichts über den Laptop |

- Immer nur ein `cargo`-Build zur Zeit, über alle Worktrees hinweg, und je Agent ein Browser. Von selbst erzwingt das nichts, darum davorsetzen: `node scripts/alone.mjs npm run check`, ebenso vor `cargo …`, `npm run wasm` und den Bot-Partien. Das wartet, bis kein anderer mehr baut. Nie vor `npm start`, sonst wartet jeder, solange das Spiel läuft.
- Findet die Shell `cargo` nicht: `. ~/.cargo/env`. Die `npm`-Befehle finden es selbst.
- Headless Chrome nimmt die echte Grafikkarte nur mit den Schaltern aus `tests/support/chrome.ts`.
- Bildraten nur messen, wenn sonst nichts läuft. Das Skript warnt.
- Eigene Server und Browser am Ende beenden.
- **Nur auf dem PC:** Dort fehlt der Linker von Visual Studio, darum baut Rust mit der GNU-Toolchain. Sie wird je Ordner festgelegt, auch für jeden neuen Worktree: `rustup override set 1.101-x86_64-pc-windows-gnu`. Den passenden Linker setzen die `npm`-Befehle selbst, für `cargo` von Hand steht er in `colossus-wt/.cargo/config.toml`, nicht im Repo.
- Die Pixelator-Projekte der ersten Etappe liegen nur auf dem Laptop, die der zweiten nur auf dem PC. Was fehlt, holt `import_png` aus `web/public/assets`.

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

Jede Runde findet etwas Neues, darum gibt es ein Ende: eine kleine Runde nach jedem großen Stück, eine große am Schluss der Etappe. Schwere Befunde beheben und nur diese nachprüfen lassen. Kleinere dürfen als offen in den Abschlussbericht.
