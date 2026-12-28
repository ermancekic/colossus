# Etappen

Was gebaut ist, was noch kommt und wo es im Code andockt. Wie hier gearbeitet wird, steht in [mitarbeit.md](mitarbeit.md). Wer weiterbaut, liest zuerst beide.

| Etappe | Inhalt, wie vom Auftraggeber festgelegt | Stand |
| --- | --- | --- |
| 1 Spielbarer Kern | ein Koloss, zwei Landschaften, etwa zehn Gebäude, vier Rohstoffe, Gewicht und Balance, Bedürfnisse des Tiers, Bewohner mit Berufen, ein erstes Ziel, Niederlage, Speichern und Laden | **fertig** seit 25.12.2026 |
| 2 Volle Welt | Wüste, Pilzwald, Ruinen und flaches Meer, dazu Wetter, Tag und Nacht, Krankheiten, Ereignisse und Ausbaustufen | in Arbeit seit 25.12.2026. Gebaut und auf `main` sind alle vier Landschaften, Tag und Nacht mit Wetter, die Ausbaustufen und das graue Fieber. Es fehlen ganze Reisen unabhängiger Tester |
| 3 Andere Kolosse | Kolosse mit KI-Städten: Handel, Entern, Kampf | offen |
| 4 Feinschliff | Einführung ins Spiel, Sound, Balancing über Bot-Partien | offen |

**Festgelegt sind nur die Inhalte in dieser Tabelle und die Regeln in [mitarbeit.md](mitarbeit.md).** Alles Weitere auf dieser Seite sind Beobachtungen und Vorschläge der bisherigen Agenten und darf anders gelöst werden.

**Darf ich anfangen?** Der Auftraggeber hat festgelegt, dass nach Etappe 1 angehalten wird, damit er spielen und Rückmeldung geben kann. Der Halt gilt, bis er sagt, dass es weitergeht. Wer von ihm den Auftrag für eine Etappe bekommt, hat diese Zusage und fängt an. Seine Rückmeldung kommt in den nächsten Abschnitt und wird vor allem anderen erledigt.

## Rückmeldung des Auftraggebers

Noch keine.

## Was schon da ist

Mehr als der ursprüngliche Kern, weil unterwegs Wünsche dazukamen: der rote Weg mit Blutaltar und drei Stufen, acht Arten von Angreifern samt Wurm, vier Schläge des Tiers, Verteidigung, Feuer, Wunden, Begräbnisse, das Buch der Namen, 16 Begegnungen, „Burn the road“, Weiterziehen nach der Ankunft. Einzelheiten: [spielkonzept.md](spielkonzept.md), [gefahren.md](gefahren.md), [simulation.md](simulation.md).

Offen geblieben:

- Kein Ton, kein Code dafür.
- Noch kein Mensch hat eine ganze Reise gespielt, nur Testagenten und Bots. Für die Testagenten stand die Zeit beim Nachdenken still, Kämpfe sind in Wirklichkeit also hektischer.
- Getestet nur in Chrome, in Firefox nur der Anfang. Die Bildrate ist ohne sichtbares Fenster gemessen, im sichtbaren steht sie aus: `npm run measure -- --headed`, der Bildschirm muss an sein.
- `Placement.weak_spots` sagt, wo Angreifer gern hochklettern. Beim Bauen zeichnet das noch niemand ein.
- Die Tabelle der Antworten in [simulation.md](simulation.md) (Begegnungen) wurde nach der letzten Abstimmung nicht neu gemessen.

## Etappe 2: Volle Welt

Der Auftraggeber hat den Halt nach Etappe 1 am 25.12.2026 aufgehoben. Vorschlag für die Reihenfolge, weil manches aufeinander aufbaut:

1. **Fertig:** Gabelungen mit Auswahl aus mehr als zwei Landschaften und die **Ruinen**, von der Regel bis zum Bild. Fünf unabhängige Tester haben sie gespielt, alle schweren Befunde sind behoben und nachgestellt.
2. **Fertig:** Tag und Nacht als Regel, Wetter und die **Wüste** (The Dune Sea). Ein Unabhängiger hat sie gespielt, seine schweren Befunde sind behoben.
3. **Fertig:** das graue Fieber und der **Pilzwald** (The Sporewood) mit seiner eigenen Krankheit, dem Glück. Ein Unabhängiger hat ihn gespielt, seine schweren Befunde sind behoben.
4. **Fertig:** das **flache Meer** (The Shallow Sea), in dem zählt, was wir wiegen. Auch das hat ein Unabhängiger gespielt, und ein weiterer hat den Code beider Landschaften gelesen. Danach alle sechs Landschaften gemeinsam abgestimmt: Wer immer dieselbe wählt, kommt je nach Landschaft in 81 bis 90 von 100 Reisen an.
5. **Fertig:** Ausbaustufen für sieben Gebäude.
6. Offen: ganze Reisen von unabhängigen Testern und was sie finden, die Bildrate am Laptop.

Ereignisse kommen mit jeder Landschaft.

Richtwert, damit es nicht ausufert: je Landschaft drei bis vier eigene Begegnungen und ein bis zwei eigene Gegner, eine Ausbaustufe für die Gebäude, bei denen sie eine echte Entscheidung ist. Eine Reise bleibt bei acht Wegstücken und knapp einer halben Stunde. Lieber weniger, das trägt, als mehr, das sich gleich anfühlt.

### Landschaften

Jede neue Landschaft soll sich anders **spielen**, nicht nur anders aussehen.

| Landschaft | gibt | macht schwer | eigenes Bild |
| --- | --- | --- | --- |
| Ruinen | Stein, Funde, Leute | Hinterhalte, Fallen, Enge | überwucherte Stadt der Vorfahren |
| Wüste | Stein, Wracks, wenig Holz | Durst, Hitze am Tag, Kälte in der Nacht | Dünen, Gerippe, Sandsturm |
| Pilzwald | Nahrung und Kräuter von unseren eigenen Dächern | wer die Sporen atmet, ist glücklich und will am Waldrand bleiben, schlechte Sicht | Riesenpilze, Leuchten im Dunkeln |
| Flaches Meer | Fisch, Treibgut, wenig Holz | zwei Tiefen lassen nur so viel durch, wie wir wiegen dürfen, Räuber auf Stelzen angeln nach den Hochdecks | Spiegelung, der Koloss watet und schwimmt |

- Eine Gabelung bietet zwei verschiedene Landschaften an, am besten nie die, durch die man gerade geht. Tester empfanden zwei gleiche Wege als leere Entscheidung. Ein Test über viele Startwerte prüft, dass jede Reise durch mindestens drei führt.
- Wasser als fünfter Rohstoff würde zu Wüste und Meer passen, ist aber teuer: `Goods` ist ein Feld mit vier Zahlen, ein fünfter zieht sich durch Regeln, Spielstand, Bots und Oberfläche. Durst geht auch ohne, etwa als höherer Verbrauch von Nahrung und Kraft.
- Achtung: Auf den ersten beiden Wegstücken erzwingt `route.rs` Holz (`WOOD_AT_FIRST`, `WOOD_WITHIN`). Eine Landschaft ohne Holz darf dort nicht vorkommen, sie bekommt `early: false`. Aber zwei neben den Meadowlands müssen `early` sein, sonst schlägt ein Test an.

Wo eine neue Landschaft andockt:

| Bereich | Stellen |
| --- | --- |
| Regeln | `Biome` in `crates/sim/src/api.rs`, hinten anhängen · eine Zeile in `LANDS` in `tuning/lands.rs`: Länge, Steigung, Reichtum und die Fundstelle je Gut, Abstand, Lager, Gras, `early`, Angreifer. Gabelungen, Rast, Kalb und Angriffe lesen nur sie, der Compiler verlangt jedes Feld · `OMENS` in `tuning/tales.rs`: vorhandene Begegnungen, die dort auch passen, und eigene. `ANYWHERE` gilt von selbst auch für die neue, für ein Land ohne trockenen Boden also ändern · eigene Regeln (Durst, Sporen, Boote) fehlen noch ganz |
| Gegner und Fundstellen | Schritte in [simulation.md](simulation.md) (Angriffe, Fundstellen) |
| Bots | `choose_route` in `crates/cli/src/player/beast.rs` und in `crates/sim/tests/pilot/mod.rs` kennen keinen Namen, sie wägen Zeit, Steigung, Gras und Ertrag ab. Eigene Gefahren der Landschaft (Durst, Sporen) fehlen ihnen, bis der Wegweiser sie nennt · der deutsche Name in `land_name` (`player/habits.rs`) · `LANDS` in `tests/support/trace.ts` |
| Weltbild | ein Eintrag in `LANDS` in `web/src/world/land/lands.ts` |
| Bilder | `land('<name>', …)` in `web/src/assets/manifest.ts`: elf Bilder und drei Wunder am Horizont · zwei Haine · ein Icon. Schritt für Schritt in [architektur.md](architektur.md), „Etwas dazustellen“ |
| Texte | `biomes` in `web/src/i18n/en.ts` und die Sätze, die heute nur die Meadowlands nennen |
| Pixelator | ein eigenes Projekt mit 32 Farben, Aufbau in [grafikstil.md](grafikstil.md) |

Einen Spielstand mitten in einer Landschaft liefert `colossus visit`, ob sie sich lohnt und anders spielt, sagt `colossus worth lands`, siehe [simulation.md](simulation.md) (Abstimmung).

### Tag und Nacht, Wetter

Licht, Wetter und Teilchen entstehen im Code, nicht als Bilder (`web/src/world/light`, `land/sky.ts`, `land/dusk.ts`). Wetter gibt es bisher nur als Bild beim nahen Frost (`light/chill.ts`, `light/snow.ts`), Regeln dafür fehlen ganz.

- Die Tageszeit gehört in die Simulation, wenn Schlaf, Sicht und Angriffe davon abhängen sollen.
- Regen, Sturm, Nebel und Sandsturm als Zustand der Simulation, je Landschaft verschieden häufig, vorher am Himmel und auf dem Wegband angekündigt. Jedes sollte eine Entscheidung verlangen: Sturm lässt Hochdecks stärker schwanken, Nebel verkürzt die Sicht des Ausgucks, Regen löscht Feuer und macht das Seil langsam.
- Aufpassen: Der nahe Frost, der rote Weg und das letzte Wegstück (`land/wake.ts`) färben den Himmel schon um. Nacht, Frost und Blutmond müssen auf einen Blick zu unterscheiden sein.

### Krankheiten

Das graue Fieber ist da ([simulation.md](simulation.md), Das graue Fieber): Ansteckung, vier Arten zu helfen, und jede kostet etwas anderes. Weitere Krankheiten bekommen eine Zeile in `Ailment` (`api.rs`) und in `AILMENTS` (`tuning/illness.rs`). Der Pflegerin fehlt noch ein Tuch vor dem Mund: Das wären sechs neue Bögen, eine Tracht mit drei Gesichtern.

### Ereignisse

16 Begegnungen sind da, ihre Texte und Bilder wurden in allen Testrunden gelobt. Jede neue Landschaft sollte eigene bekommen. Ton: ein Erzähler am Feuer, grimmig, warm, knapp. Eine neue braucht:

- `Encounter` und je Ausgang ein `Ending` in `api.rs`
- in `tuning/tales.rs` eine Zeile in `OMENS` mit ihren Landschaften, eine Tabelle ihrer Antworten und einen Zweig in `choices()`; was keine Zahl ist, in `tales/mod.rs` oder `tales/legacy.rs`
- Texte in `web/src/i18n/tales.ts`
- den Namen in `ENCOUNTERS` im Manifest und die gemalte Szene `tales/<name>` (192×108)
- etwas am Weg unter `wayside/` und in `web/src/world/war/tales.ts` einen Eintrag in `SCENERY` und je Ausgang einen in `REMAINS`
- eine Zeile in [gefahren.md](gefahren.md)

### Ausbaustufen

Sechs sind da ([simulation.md](simulation.md), Ausbau). Sie lösen ein bekanntes Problem: Ab etwa Minute 10 ist der Rücken voll, und Holz wird Ballast. Eine weitere braucht eine Zeile in `IMPROVED` (`tuning/upgrades.rs`), ihre Wirkung dort, wo die des Grundgebäudes steht, einen Eintrag in `improved` (`web/src/i18n/en.ts`) und ein Bild auf derselben Leinwand mit denselben Marken (`improvedArt` im Manifest).

### Wünsche der Tester, die hierher passen

- mehr verschiedene Gegner je Reise, seltener dieselben Hunde
- neue Arten von Wünschen des Tiers, etwa an einem Teich halten oder einen anderen Koloss ansehen
- beim Weiterziehen eine Wahl aus drei Geschenken des Tals und eine fremdere Straße
- Holz im letzten Drittel eintauschen oder verbauen können

## Etappe 3: Andere Kolosse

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

Vorschlag: Das gilt auch für jede weitere Etappe, zusammen mit ihren Inhalten aus der Tabelle ganz oben. Bewährt hat sich zusätzlich:

- Spielstände der Vorversionen lassen sich laden.
- `npm run measure` hat Szenen für das Neue.
- Unabhängige Tester haben ganze Reisen gespielt, und ihre schweren Befunde sind behoben.
