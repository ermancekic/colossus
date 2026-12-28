# Etappen

Was gebaut ist, was noch kommt und wo es im Code andockt. Wie hier gearbeitet wird, steht in [mitarbeit.md](mitarbeit.md). Wer weiterbaut, liest zuerst beide.

| Etappe | Inhalt, wie vom Auftraggeber festgelegt | Stand |
| --- | --- | --- |
| 1 Spielbarer Kern | ein Koloss, zwei Landschaften, etwa zehn Gebäude, vier Rohstoffe, Gewicht und Balance, Bedürfnisse des Tiers, Bewohner mit Berufen, ein erstes Ziel, Niederlage, Speichern und Laden | **fertig** seit 25.12.2026 |
| 2 Volle Welt | Wüste, Pilzwald, Ruinen und flaches Meer, dazu Wetter, Tag und Nacht, Krankheiten, Ereignisse und Ausbaustufen | **fertig** seit 28.12.2026 |
| 3 Andere Kolosse | Kolosse mit KI-Städten: Handel, Entern, Kampf | **nur eine Idee**, wird vorerst nicht gebaut |
| 4 Feinschliff | Einführung ins Spiel, Sound, Balancing über Bot-Partien | **in Arbeit** seit 28.12.2026 |

**Festgelegt sind nur die Inhalte in dieser Tabelle und die Regeln in [mitarbeit.md](mitarbeit.md).** Alles Weitere auf dieser Seite sind Beobachtungen und Vorschläge der bisherigen Agenten und darf anders gelöst werden.

**Darf ich anfangen?** Nach jeder Etappe wird angehalten, damit der Auftraggeber spielen und Rückmeldung geben kann. So hat er es für Etappe 1 und für Etappe 2 festgelegt. Der Halt gilt, bis er sagt, dass es weitergeht. Wer von ihm den Auftrag für eine Etappe bekommt, hat diese Zusage und fängt an. Am 28.12.2026 hat er entschieden: Etappe 3 bleibt als Idee stehen, Etappe 4 wird gebaut. Seine Rückmeldung kommt in den nächsten Abschnitt und wird vor allem anderen erledigt.

## Rückmeldung des Auftraggebers

Noch keine.

## Was schon da ist

**Aus Etappe 1**, mehr als der ursprüngliche Kern, weil unterwegs Wünsche dazukamen: der rote Weg mit Blutaltar und drei Stufen, acht Arten von Angreifern samt Wurm, vier Schläge des Tiers, Verteidigung, Feuer, Wunden, Begräbnisse, das Buch der Namen, 16 Begegnungen, „Burn the road“, Weiterziehen nach der Ankunft.

**Aus Etappe 2:**

- vier Landschaften, jede mit eigener Regel, eigenen Gegnern und eigenen Begegnungen: Ruinen, Wüste, Pilzwald, flaches Meer. Eine Gabelung bietet zwei von sechs an und rechnet vor, was jede von unserer Stadt verlangt.
- Tag und Nacht, vier Arten Wetter und der Abendkreis am Feuer.
- das graue Fieber, vier Arten zu helfen, und jede kostet etwas anderes.
- sieben Ausbaustufen. Jedes ausgebaute Haus heißt nach einem Toten.
- 18 neue Begegnungen (jetzt 34) und sechs neue Gegner (jetzt 14).

Einzelheiten: [spielkonzept.md](spielkonzept.md), [gefahren.md](gefahren.md), [simulation.md](simulation.md).

Offen geblieben:

- Kein Ton, kein Code dafür.
- Noch kein Mensch hat eine ganze Reise gespielt, nur Testagenten und Bots. Für die Testagenten stand die Zeit beim Nachdenken still, Kämpfe sind in Wirklichkeit also hektischer.
- Die Bildrate auf dem Laptop des Auftraggebers ist nicht gemessen. Auf seinem PC (RTX 5070, ohne sichtbares Fenster) laufen alle 16 Szenen mit mehr als 140 Bildern je Sekunde. Am Laptop: andere Programme schließen, `npm run measure -- --headed`, der Bildschirm muss an sein.
- Gespielt und geprüft in Chrome. In Firefox laden die neuen Landschaften und liefen einige Minuten ohne Fehler, eine ganze Reise hat dort niemand gespielt. Safari ist nie geprüft worden.
- `Placement.weak_spots` sagt, wo Angreifer gern hochklettern. Beim Bauen zeichnet das noch niemand ein.
- Zwei Tabellen in [simulation.md](simulation.md) stammen aus der Zeit vor der letzten Abstimmung: die Antworten der Begegnungen und das Fieber.
- Der Pflegerin fehlt ein Tuch vor dem Mund, solange das Fieber umgeht. Das wären sechs neue Bögen, eine Tracht mit drei Gesichtern.
- Die Tiefe im Meer sieht von Weitem noch wie ein Hügel aus Wasser aus.

## Die Welt erweitern

So geht es am schnellsten, wenn noch eine Landschaft, ein Wetter, eine Krankheit, eine Begegnung oder eine Ausbaustufe dazukommen soll. Richtwert, damit es nicht ausufert: je Landschaft drei bis vier eigene Begegnungen und ein bis zwei eigene Gegner. Eine Reise bleibt bei acht Wegstücken und knapp einer halben Stunde. Lieber weniger, das trägt, als mehr, das sich gleich anfühlt.

### Landschaften

Jede soll sich anders **spielen**, nicht nur anders aussehen. Bewährt hat sich: Sie dreht ein System um, das man schon kennt, hat genau eine eigene Zahl, und ihr Rat steht immer an derselben Stelle.

- Wasser als fünfter Rohstoff ist teuer: `Goods` ist ein Feld mit vier Zahlen, ein fünfter zieht sich durch Regeln, Spielstand, Bots und Oberfläche. Durst und Tiefe gehen auch ohne.
- Achtung: Auf den ersten beiden Wegstücken erzwingt `route.rs` Holz (`WOOD_AT_FIRST`, `WOOD_WITHIN`). Eine Landschaft ohne Holz darf dort nicht vorkommen, sie bekommt `early: false`. Aber zwei neben den Meadowlands müssen `early` sein, sonst schlägt ein Test an.

Wo eine neue andockt:

| Bereich | Stellen |
| --- | --- |
| Regeln | `Biome` in `crates/sim/src/api.rs`, hinten anhängen · eine Zeile in `LANDS` in `tuning/lands.rs`: Länge, Steigung, Reichtum und die Fundstelle je Gut, Abstand, Lager, Gras, `early`, Angreifer. Gabelungen, Rast, Kalb und Angriffe lesen nur sie, der Compiler verlangt jedes Feld · `OMENS` in `tuning/tales.rs`: vorhandene Begegnungen, die dort auch passen, und eigene. `ANYWHERE` gilt von selbst auch für die neue, für ein Land ohne trockenen Boden also ändern |
| Eigene Regel | `Gauge` in `api.rs` und `gauge` in der Zeile von `LANDS` · eine Datei in `lands/` und eine in `tuning/`, ihr Gedächtnis in `Lands` (`lands/mod.rs`) · was sie zeigt, füllt `LandHud`, was sie an der Gabelung verlangt, `Catch` · ein neues Feld im Spielstand braucht eine neue Version |
| Gegner und Fundstellen | Schritte in [simulation.md](simulation.md) (Angriffe, Fundstellen) |
| Bots | `choose_route` in `crates/cli/src/player/beast.rs` und in `crates/sim/tests/pilot/mod.rs` kennen keinen Namen, sie wägen Zeit, Steigung, Gras, Ertrag und `Catch` ab · wie sie mit der Regel umgehen: eine Datei neben `hush.rs`, `shade.rs`, `bloom.rs` und `tide.rs` · der deutsche Name in `land_name` (`player/habits.rs`) · `LANDS` in `tests/support/trace.ts` |
| Weltbild | ein Eintrag in `LANDS` in `web/src/world/land/lands.ts` |
| Bilder | `land('<name>', …)` in `web/src/assets/manifest.ts`: elf Bilder und drei Wunder am Horizont · zwei Haine · ein Icon. Schritt für Schritt in [architektur.md](architektur.md), „Etwas dazustellen“ |
| Texte | `lands` und `gauges` in `web/src/i18n/lands.ts`, der Compiler verlangt jeden Satz |
| Pixelator | ein eigenes Projekt mit 32 Farben, Aufbau in [grafikstil.md](grafikstil.md) |

Einen Spielstand mitten in einer Landschaft liefert `colossus visit`, ob sie sich lohnt und anders spielt, sagt `colossus worth lands`, siehe [simulation.md](simulation.md) (Abstimmung).

### Wetter

Regeln und Häufigkeit stehen in `tuning/sky.rs`, das Bild entsteht im Code (`web/src/world/light`), nicht als Bild. Ein neues Wetter bekommt eine Zeile in `Weather` (`api.rs`) und in jeder Tabelle dort, seine Texte in `web/src/i18n/sky.ts`. Es sollte eine Entscheidung verlangen und sich vorher am Himmel und auf dem Wegband ankündigen. Nacht, Frost und Blutmond müssen auf einen Blick zu unterscheiden bleiben.

### Krankheiten

Eine weitere bekommt eine Zeile in `Ailment` (`api.rs`) und in `AILMENTS` (`tuning/illness.rs`). Ansteckung, Pflege und die Karte an der Tür gibt es schon.

### Begegnungen

Ton: ein Erzähler am Feuer, grimmig, warm, knapp. Eine neue braucht:

- `Encounter` und je Ausgang ein `Ending` in `api.rs`
- in `tuning/tales.rs` eine Zeile in `OMENS` mit ihren Landschaften, eine Tabelle ihrer Antworten und einen Zweig in `choices()`; was keine Zahl ist, in `tales/mod.rs` oder `tales/legacy.rs`
- Texte in `web/src/i18n/tales.ts`
- den Namen in `ENCOUNTERS` im Manifest und die gemalte Szene `tales/<name>` (192×108)
- etwas am Weg unter `wayside/` und in `web/src/world/war/tales.ts` einen Eintrag in `SCENERY` und je Ausgang einen in `REMAINS`
- eine Zeile in [gefahren.md](gefahren.md)

### Ausbaustufen

Sie lösen ein bekanntes Problem: Ab etwa Minute 10 ist der Rücken voll, und Holz wird Ballast. Eine weitere braucht eine Zeile in `IMPROVED` (`tuning/upgrades.rs`), ihre Wirkung dort, wo die des Grundgebäudes steht, einen Eintrag in `improved` (`web/src/i18n/en.ts`) und ein Bild auf derselben Leinwand mit denselben Marken (`improvedArt` im Manifest).

### Wünsche der Tester, die noch offen sind

- neue Arten von Wünschen des Tiers, etwa an einem Teich halten oder einen anderen Koloss ansehen
- beim Weiterziehen eine Wahl aus drei Geschenken des Tals und eine fremdere Straße

## Etappe 3: Andere Kolosse (nur eine Idee)

**Nicht bauen, solange der Auftraggeber es nicht sagt.** Er will die Idee behalten, aber vorerst keine zweite Stadt im Spiel.

Kolosse mit KI-Städten, mit denen man handelt, die man entert oder gegen die man kämpft.

Schon da: Riesen, die ab und zu am Horizont vorbeiziehen (`Giants` in `web/src/world/land/wonders.ts`, reine Zierde). Davon getrennt die Antwort auf das große Horn (`giants_answer` in `web/src/world/war/index.ts`): Der Boden bebt, unser Tier brüllt, die Riesen selbst tun nichts. Dazu ein toter Koloss mit leerer Stadt als Begegnung und auf der eigenen Seite Kletterer, Haken, Ketten, Ballisten und Brand.

Vorschlag für den Aufbau:

- Die fremde Stadt benutzt dieselben Regeln wie die eigene, damit Schieflage und Zorn dort genauso gefährlich sind. Heute hält `Sim` genau ein Tier und eine Stadt. Das zu trennen ist der größte Umbau dieser Etappe und kommt zuerst.
- Ein Treffen dauert zwei bis vier Minuten: Der andere kommt aus dem Dunst, man läuft nebeneinander, dann trennt sich der Weg wieder.
- Drei Arten: **Handel** über Seile und Körbe, **Entern** mit den eigenen Leuten über Haken, **Kampf** mit Geschossen und Hörnern. Jede Stadt hat einen Charakter, und sie erinnert sich.
- Andere Tierarten: Auf den Steinen des Tors zur Sunvale ist ein Zug von Kolossen gemalt, darunter ein Langhals und ein Mammut. Das kann die Vorlage sein.
- Leistung im Blick behalten: Ein zweiter voller Rücken verdoppelt Leute und Gebäude im Bild.

## Etappe 4: Feinschliff

### Einführung ins Spiel

Schon da: Tipps, die einmal erscheinen (`web/src/ui/play/Hints.tsx`), eine Kurzanleitung (`web/src/ui/screens/Guide.tsx`), Gründe an jeder Anzeige. Es fehlt eine geführte erste Reise. Aus den Tests: Neulinge lernen am besten an der Vorschau beim Bauen und an den Zahlen auf den Schlägen, und sie übersehen, was nur in der Anleitung steht.

### Sound und Musik

Nur über Codex, siehe [mitarbeit.md](mitarbeit.md). Hängt an keiner anderen Etappe und lässt sich vorziehen, wenn der Auftraggeber das will.

- Zuerst wenige Probestücke zum Anhören, erst danach alles.
- Musik: weit und ruhig für die Meadowlands, karger für die High Fells, düster in drei Stufen für den roten Weg, dazu Kampf, Wurm, naher Frost, Ankunft, Niederlage. Sie soll ineinander übergehen, nicht umschalten.
- Der Koloss klingt groß: Schritte, Schnauben, Brüllen, Schütteln, zufriedenes Brummen beim Kraulen.
- Auslöser sind die Ereignisse der Simulation (`Event` in `api.rs`). Schritte und Trommelschlag kennt nur das Bild: `beast.footfall` in `web/src/world/scene.ts`, der Takt in `web/src/world/life/town.ts`.
- Lautstärke für Musik, Welt und Oberfläche in die Einstellungen. Browser erlauben Ton erst nach dem ersten Klick.
- Dateien ins Repo unter `web/public/sound`, nicht unter `web/public/assets`: Dort lässt `tests/unit/assets.test.ts` nur Bilder aus dem Manifest zu. Dazu eine eigene Liste mit Test.

### Balancing

Läuft schon mit und gehört zu jeder Etappe: elf Spielweisen, tausend Partien, Ziele in [simulation.md](simulation.md) (Abstimmung), Ergebnis in [bot-bericht.md](bot-bericht.md).

## Wann eine Etappe fertig ist

Für Etappe 1 hat der Auftraggeber festgelegt:

- Ein einziger Befehl startet das Spiel und steht in der README.
- Eine Partie trägt mindestens 20 Minuten, und gute wie schlechte Entscheidungen haben spürbare Folgen.
- Ein automatischer Test zeigt, dass die Simulation nativ und in WebAssembly gleich läuft.
- Bots haben 1.000 Partien ohne Absturz gespielt, und ein kurzer Bericht zeigt, wie und wann sie enden.
- Eine voll bebaute Stadt läuft auf seinem Laptop bei 1920×1080 mit 60 Bildern pro Sekunde, gemessen.
- Alle sichtbaren Grafiken stammen aus Pixelator, keine Platzhalter sind übrig.
- Alles ist gepusht.
- Am Ende erfährt er, wie er das Spiel startet, worauf er beim Spielen achten soll und was unfertig oder ungetestet ist.

Für Etappe 2 hat er dieselbe Liste verlangt, und sie gilt vermutlich für jede weitere, zusammen mit ihren Inhalten aus der Tabelle ganz oben. Dazu gehören seit Etappe 2:

- Spielstände der Vorversionen lassen sich laden.
- `npm run measure` hat Szenen für das Neue.
- Unabhängige Tester haben ganze Reisen gespielt, und ihre schweren Befunde sind behoben.

So stand es bei Etappe 2 am 28.12.2026:

| Punkt | Ergebnis |
| --- | --- |
| Ein Befehl | `npm start` in einem frischen Klon: ein bis drei Minuten bis zum Titelbild, danach Sekunden |
| Dauer | angekommene Reisen dauern bei den Bots im Mittel 25 Minuten, bei den Testern 28 bis 33 |
| nativ gleich WebAssembly | `trace.test.ts` und `trace.spec.ts`, beide in `npm run check` |
| 1.000 Partien | ohne Absturz, [bot-bericht.md](bot-bericht.md) |
| Bildrate | auf seinem PC alle 16 Szenen über 140, **auf dem Laptop noch offen**: Das kann nur er messen |
| Grafiken | nichts fehlt, kein Platzhalter (`assets.test.ts`, in `npm run check` streng) |
| Alte Stände | jede Version seit der ersten lädt (`saves.test.ts`) |
| Tester | drei unabhängige Testagenten haben ganze Reisen bis ins Tal gespielt, ein vierter hat nur auf Bild und Oberfläche geachtet. Noten 7,5 bis 8 von 10, kein schwerer Befund offen |
