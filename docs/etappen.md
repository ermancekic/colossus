# Etappen

Was gebaut ist, was noch kommt und wo es im Code andockt. Wie hier gearbeitet wird, steht in [mitarbeit.md](mitarbeit.md). Wer weiterbaut, liest zuerst beide.

| Etappe | Inhalt, wie vom Auftraggeber festgelegt | Stand |
| --- | --- | --- |
| 1 Spielbarer Kern | ein Koloss, zwei Landschaften, Gebäude, vier Rohstoffe, Gewicht und Balance, Bedürfnisse des Tiers, Berufe, ein Ziel, Niederlage, Speichern und Laden | **fertig** seit 25.12.2026 |
| 2 Volle Welt | Wüste, Pilzwald, Ruinen und flaches Meer, dazu Wetter, Tag und Nacht, Krankheiten, Ereignisse und Ausbaustufen | offen |
| 3 Andere Kolosse | Kolosse mit KI-Städten: Handel, Entern, Kampf | offen |
| 4 Feinschliff | Einführung ins Spiel, Sound, Balancing über Bot-Partien | offen, Ton darf auf Wunsch vorgezogen werden |

Festgelegt sind die Inhalte in dieser Tabelle. Alles, was unten **Vorschlag** heißt, darf anders gelöst werden.

**Rückmeldung geht vor.** Nach Etappe 1 war ein Halt vereinbart, damit der Auftraggeber spielen kann. Was er dazu sagt, kommt in den nächsten Abschnitt und wird vor allem anderen erledigt.

## Rückmeldung des Auftraggebers

Noch keine.

## Was schon da ist

Mehr als der ursprüngliche Kern, weil unterwegs Wünsche dazukamen: der rote Weg mit Blutaltar und drei Stufen, acht Arten von Angreifern samt Wurm, vier Schläge des Tiers, Verteidigung, Feuer, Wunden, Begräbnisse, das Buch der Namen, 16 Begegnungen, „Burn the road“, Weiterziehen nach der Ankunft. Einzelheiten: [spielkonzept.md](spielkonzept.md), [gefahren.md](gefahren.md), [simulation.md](simulation.md).

Bewusst weggelassen oder offen geblieben:

- Kein Ton, kein Code dafür.
- Nur zwei Landschaften. Das war in zwei Testrunden der häufigste Kritikpunkt.
- Noch kein Mensch hat eine ganze Reise gespielt, nur Testagenten und Bots. Für die Testagenten stand die Zeit beim Nachdenken still, Kämpfe sind in Wirklichkeit also hektischer.
- Getestet nur in Chrome. Die Bildrate ist ohne sichtbares Fenster gemessen, im sichtbaren steht sie aus: `npm run measure -- --headed`, der Bildschirm muss an sein.
- `Placement.weak_spots` sagt, wo Angreifer gern hochklettern. Beim Bauen zeichnet das noch niemand ein.
- Die Tabelle der Antworten in [simulation.md](simulation.md) (Begegnungen) wurde nach der letzten Abstimmung nicht neu gemessen.

## Etappe 2: Volle Welt

### Landschaften

Am dringendsten, weil am meisten vermisst. Jede neue Landschaft soll sich anders **spielen**, nicht nur anders aussehen, und jede Reise soll durch mindestens drei führen.

Vorschlag:

| Landschaft | gibt | macht schwer | eigenes Bild |
| --- | --- | --- | --- |
| Wüste | Stein, Wracks, wenig Holz | Durst, Hitze am Tag, Kälte in der Nacht | Dünen, Gerippe, Sandsturm |
| Pilzwald | viel Nahrung und Kräuter | Sporen, die krank machen, schlechte Sicht | Riesenpilze, Leuchten im Dunkeln |
| Ruinen | Stein, Funde, Leute | Hinterhalte, Fallen, Enge | überwucherte Stadt der Vorfahren |
| Flaches Meer | Fisch, Strandgut | kein Holz, Sammler brauchen Boote, Wellen, Tiefe | Spiegelung, der Koloss watet |

Wasser als fünfter Rohstoff war für diese Etappe vorgesehen und passt zu Wüste und Meer. `Goods` ist ein Feld mit vier Zahlen, ein fünfter Rohstoff zieht sich deshalb durch Regeln, Spielstand und Oberfläche.

Wo es andockt:

- `Biome` in `crates/sim/src/api.rs`, Zahlen je Landschaft in `crates/sim/src/tuning.rs` (`LEG_LENGTH`, `STEEP`, `RICHNESS`)
- `draw_fork` in `crates/sim/src/route.rs`: Eine Gabelung bietet heute genau einen Weg durch jede der beiden Landschaften. Mit sechs braucht sie eine Auswahl. Nie zweimal dieselbe anbieten, Tester empfanden das als leere Entscheidung.
- Gras in `beast.rs` und `tales/calf.rs`, Trolle nur in den Höhen in `raids.rs`, Begegnungen je Landschaft in `tuning/tales.rs`
- Bild: `BIOMES` und `VALLEY` in `web/src/world/land/land.ts` (gleiche Reihenfolge wie `Biome`), `props.ts`, Bilderliste `land(…)` in `web/src/assets/manifest.ts`: elf Ebenen und drei Wunder am Horizont je Landschaft
- Texte: `biomes` in `web/src/i18n/en.ts` und die Sätze, die heute nur die Meadowlands nennen
- Pixelator: ein eigenes Projekt mit 32 Farben je Landschaft, Aufbau wie bei den beiden vorhandenen ([grafikstil.md](grafikstil.md))

### Tag und Nacht, Wetter

Licht, Wetter und Teilchen entstehen im Code, nicht als Bilder (`web/src/world/light`, `land/sky.ts`, `land/dusk.ts`). Die Tageszeit gehört als Regel in die Simulation, weil Schlaf, Sicht und Angriffe davon abhängen.

Aufpassen: Der nahe Frost und der rote Weg färben den Himmel schon um. Nacht, Frost und Blutmond müssen auf einen Blick zu unterscheiden sein.

### Krankheiten

Einen Anfang gibt es: Die Arznei vom Pestkarren kann drei Leute krank machen (`fever` in `tales/legacy.rs`). Wunden, Kräuter und Pfleger sind da (`wounds.rs`). Es fehlen Ansteckung, eigene Krankheiten je Landschaft und eine Antwort, die eine Entscheidung ist.

### Ereignisse

16 Begegnungen sind da, die Tester mochten sie am meisten. Eine neue braucht: `Encounter` in `api.rs`, eine Zeile in `tuning/tales.rs`, Texte in `web/src/i18n/tales.ts`, eine gemalte Szene (`tales/<name>`, 192×108) und etwas am Weg (`wayside/<name>`). Jede neue Landschaft sollte mindestens drei eigene bekommen. Ton: ein Erzähler am Feuer, grimmig, warm, knapp.

### Ausbaustufen

Löst ein bekanntes Problem: Ab etwa Minute 10 ist der Rücken voll, dann gibt es wenig zu bauen und Holz wird Ballast. Ausbauen heißt mehr Wirkung auf demselben Platz, bezahlt mit Gewicht. Andockstellen: `BuildingSpec` in `tuning.rs`, `town.rs`, die Karte des Gebäudes in `web/src/ui/play/details.tsx`, ein Bild je Stufe.

### Wünsche der Tester, die hierher passen

- Reisen erzählen mehr eigene Geschichten: seltener dieselben Hunde, mehr verschiedene Gegner je Reise
- neue Arten von Wünschen des Tiers, etwa an einem Teich halten oder einen anderen Koloss ansehen
- beim Weiterziehen eine Wahl aus drei Geschenken des Tals und eine fremdere Straße
- Holz im letzten Drittel eintauschen oder verbauen können

## Etappe 3: Andere Kolosse

Kolosse mit KI-Städten, mit denen man handelt, die man entert oder gegen die man kämpft.

Schon da: Riesen am Horizont, die auf das Horn antworten (`web/src/world/land/wonders.ts`), die Reste einer toten Stadt auf einem toten Koloss als Begegnung, Kletterer, Haken, Ketten, Ballisten und Brand auf der eigenen Seite.

Vorschlag für den Aufbau:

- Die fremde Stadt benutzt dieselben Regeln wie die eigene (`Town`, `Resident`, Balance, Laune), damit Schieflage und Zorn dort genauso gefährlich sind. Heute hält `Sim` genau ein Tier und eine Stadt. Das zu trennen ist der größte Umbau dieser Etappe und kommt zuerst.
- Ein Treffen dauert zwei bis vier Minuten: Der andere kommt aus dem Dunst, man läuft nebeneinander, dann trennt der Weg sich wieder.
- Drei Arten: **Handel** über Seile und Körbe, **Entern** mit den eigenen Leuten über Haken, **Kampf** mit Geschossen und Hörnern. Jede Stadt hat einen Charakter, und sie erinnert sich.
- Andere Tierarten: Auf den Steinen des Tors zur Sunvale ist ein Zug von Kolossen gemalt, darunter Langhals und Mammut. Das ist die Vorlage.
- Leistung im Blick behalten: Ein zweiter voller Rücken verdoppelt Leute und Gebäude im Bild.

## Etappe 4: Feinschliff

### Einführung ins Spiel

Schon da: Tipps, die einmal erscheinen (`web/src/ui/play/Hints.tsx`), eine Kurzanleitung (`web/src/ui/screens/Guide.tsx`), Gründe an jeder Anzeige. Es fehlt eine geführte erste Reise. Aus den Tests: Neulinge lernen am besten an der Vorschau beim Bauen und an den Zahlen auf den Schlägen, und sie übersehen alles, was nur in der Anleitung steht.

### Sound und Musik

Nur über Codex, siehe [mitarbeit.md](mitarbeit.md). Vorschlag:

- Zuerst wenige Probestücke zum Anhören, erst danach alles.
- Musik: weit und ruhig für die Meadowlands, karger für die High Fells, düster in drei Stufen für den roten Weg, dazu Kampf, Wurm, naher Frost, Ankunft, Niederlage. Sie soll ineinander übergehen, nicht umschalten.
- Der Koloss klingt groß: Schritte, Schnauben, Brüllen, Schütteln, zufriedenes Brummen beim Kraulen.
- Auslöser sind die Ereignisse der Simulation (`Event` in `api.rs`), nicht Bilder. Die Oberfläche bekommt eigene, leise Klänge.
- Lautstärke für Musik, Welt und Oberfläche in die Einstellungen, stumm beim ersten Laden, bis jemand klickt: Browser verlangen das.
- Dateien ins Repo unter `web/public/assets/sound`, dazu eine Liste mit Test wie bei den Bildern.

### Balancing

Läuft schon mit und gehört zu jeder Etappe: elf Spielweisen, tausend Partien, Ziele in [simulation.md](simulation.md) (Abstimmung), Ergebnis in [bot-bericht.md](bot-bericht.md).

## Wann eine Etappe fertig ist

Für Etappe 1 hat der Auftraggeber das festgelegt. Vorschlag: Diese Punkte gelten weiter, dazu alle Inhalte der Etappe aus der Tabelle oben.

- Ein Befehl startet das Spiel, aus einem frischen Klon.
- `npm run check` ist grün, damit auch: nativ und im Browser gleich, jedes Bild da und benutzt.
- 1.000 Bot-Partien ohne Absturz, der Bericht ist neu, die Ziele stimmen.
- 60 Bilder pro Sekunde bei 1920×1080 in allen Szenen auf dem ruhigen Laptop, neue Szenen für neue Inhalte.
- Spielstände der Vorversionen lassen sich laden.
- Alle sichtbaren Grafiken stammen aus Pixelator, keine Platzhalter.
- Unabhängige Tester haben ganze Reisen gespielt, ihre schweren Befunde sind behoben.
- Alles ist im privaten Repo, und der Auftraggeber weiß, worauf er achten soll und was unfertig ist.
