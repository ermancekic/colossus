# Grafikstil

Festgelegt nach der Stilprobe vom 24.12.2026. Referenz: `docs/bilder/stilprobe.png` und in Pixelator die Assets `probe-ruecken`, `zelt`, `haus`, `seilaufzug`, `probe-bewohner` und `probe-weideland`.

![Stilprobe](bilder/stilprobe.png)

## Grundsätze

- **Alles kommt aus Pixelator**, gezeichnet mit den Zeichenoperationen. Keine Bildgeneratoren, keine Skripte, die Pixel erzeugen, keine nachträgliche Bildbearbeitung.
- **Handgemacht und warm.** Holz, Stroh, Seil, gewebtes Tuch, Zottelfell. Ein kleines Volk hat alles selbst gebaut. Nichts ist glatt, neu oder technisch.
- **Große, saubere Flächen.** 3 bis 4 Töne je Material, klare Cluster, kein Rauschen. Einzelne Pixel nur für Augen, Glanz, Blüten.
- **Der Koloss ist der Blickfang.** Er hat die sattesten Farben. Je weiter hinten eine Ebene liegt, desto blasser und ruhiger ist sie.

- **Die Welt ist groß und episch.** Rückmeldung vom 24.12.2026. Bei 1080p sind 960×540 Weltpixel zu sehen, also doppelte Vergrößerung. Der Koloss überragt Bäume und Hügel, aber hinter ihm stehen Berge, die ihn klein aussehen lassen. Zwölf Ebenen ziehen unterschiedlich schnell vorbei, von der Riesenwand am Horizont bis zu dunklen Halmen direkt vor dem Auge. Ab und zu zieht etwas Unvergessliches vorbei: ein Baum so groß wie ein Berg, eine versunkene Statue, ein anderer Koloss im Dunst.

## Festlegungen

| | |
| --- | --- |
| Licht | von rechts oben, warm. Schatten fallen nach links unten und werden kühler (Pflaume, Blaugrün). Rechts liegt das warme Tal, links kommt der Frost |
| Maßstab | 1 Weltpixel = 1 Grafikpixel. Mensch 14 px, Tür 13 px, Spalte auf dem Rücken 16 px, Ebene 0 höchstens 48 px hoch, Rücken 160 px über dem Boden, Bäume 50 bis 70 px |
| Umrisse | Gebäude, Koloss und Fundstellen: 1 px, dunkelster Ton des angrenzenden Materials, zur Lichtseite hin heller oder ganz weg. Bewohner, getragene Lasten und Symbole: durchgehend `ink`, damit sie vor allem lesbar bleiben. Hintergrund: keine |
| Ansicht | reine Seitenansicht, alles läuft nach rechts |
| Größen, Namen, Ankerpunkte | verbindlich in `web/src/assets/manifest.ts` |

## Paletten

- Projekt **Colossus** (`project_81c62d8a-93a6-4b63-ba2d-5b36b7fe19cb`): 32 Farben für Koloss, Stadt, Leute, Fundstellen, Effekte und Oberfläche. Rampen: `fur`, `moss`, `wood`, `stone`, `horn`, `red`, `teal`, `gold`.
- Projekt **Colossus Weideland** (`project_84e1157e-1905-412f-a61f-843d307874ec`): 32 Farben für den Hintergrund der Meadowlands.
- Projekt **Colossus Felsenhoehen** (`project_f9c1ec64-82b2-4ce6-b290-baebcba6be69`): 32 Farben für den Hintergrund der High Fells.
- Projekt **Colossus Red Way** (`project_82427b29-b17c-4c60-a97f-cb39bdd8a812`): roter Himmel und Blutmond, jedes Bild mit eigener Palette. `red-view` darin ist nur eine Vorschau.

Alle Farben stehen als Listen in `tests/fixtures/palettes.json`: `main`, `red`, `night` und eine für jede Landschaft. Ein Test liest jeden Pixel und lässt nur Farben der Liste zu, zu der das Bild gehört, und nichts halb Durchsichtiges. Was direkt unter `land/` liegt, gehört zur Wiese, nur `land/frost` zum Hauptprojekt.

Jede weitere Landschaft bekommt ein eigenes Projekt mit höchstens 32 Farben im selben Aufbau, von fern nach nah immer kräftiger, und ihre Liste unter ihrem Namen in dieser Datei:

| Rampe | Töne |
| --- | --- |
| Himmel | 5, der letzte ist das Leuchten am Horizont, das mit dem hellsten Wolkenton endet |
| Wolken oder Schnee | 3 |
| ferne Berge, blass und dunstig | 2 bis 4 |
| Hügel oder Grate | 3 |
| Bäume, Nadeln oder was dort wächst | 3 bis 4 |
| zweite Pflanze als Farbakzent (Herbstlaub, Heide) | 3 |
| Bodenbewuchs | 5 bis 6 |
| Weg und Erde oder Fels | 5 |

Die Paletten der Landschaften und des Hauptprojekts sind gesperrt. Mit höchstens 32 Farben passt jeder Pixel in ein Zeichen (`1`-`9`, `a`-`w`).

## Ebenen einer Landschaft

Alle Ebenen außer den `props` wiederholen sich waagrecht: Wo der rechte Rand auf den linken trifft, darf nichts abbrechen. Unter der letzten Zeile geht eine Ebene mit dieser Zeile weiter, dort also ruhige Flächen. Ab diesen Zeilen darf kein Pixel durchsichtig sein, sonst sieht man ein Loch:

| Ebene | `dome` | `range` | `hills` | `pasture` | `ground` | `fore` |
| --- | --- | --- | --- | --- | --- | --- |
| dicht ab Zeile | 0 | 55 | 41 | 26 | 2 | 23, die letzte |

Beides prüft `tests/unit/assets.test.ts`. Fehlt eine Ebene noch, zeigt das Spiel so lange die der Wiese. Haine gehören zu jeder Landschaft mit Holz (`grove-<landschaft>-0` und `-1`). Alle anderen Fundstellen sind für alle Landschaften gleich, bis es unter demselben Muster eigene gibt, dann immer beide.

## Icons

16×16, `ink`-Umriss, eine Farbfamilie je Icon. Sie liegen auf Bögen, deren Marken in der Reihenfolge des Manifests stehen, und zwei Leute am selben Bogen überschreiben sich. Neue kommen deshalb auf **neue** Bögen mit je einem Zeichner: `ui/icons-lands` für Landschaften, Wetter, Tageszeit und Krankheiten, `ui/icons-foes` für neue Gegner. Eingetragen wird ein Bogen in `iconSheets` im Manifest.

## Technik, die sich bewährt hat

- **Pinsel statt Polygone.** Fell, Stroh, Laub und Bäume entstehen aus wenigen von Hand gesetzten Formen, die mit `stamp` wie Schindeln übereinanderliegen: untere Reihe zuerst und dunkel, nach oben und rechts heller. Fellsträhnen liegen fertig in `pinsel-fell` (`asset_a8535543-0d72-4cfd-8a13-0682d11c94c5`), ferne Bäume in `pinsel-weideland` (`asset_cf79f72c-d558-43fa-845c-d6654f17e55d`).

  | Strähne in `pinsel-fell` | x | Breite × Höhe |
  | --- | --- | --- |
  | A lang | 0 | 14 × 31 |
  | B schmal | 15 | 9 × 24 |
  | C breit, zwei Spitzen | 25 | 20 × 34 |
  | D geschwungen | 46 | 12 × 28 |
  | E kurz | 60 | 16 × 19 |

  Helligkeit je Reihe: `y` 0 mittel, 36 dunkler, 72 dunkel, 108 hell. Das Strohdach des Hauses ist derselbe Pinsel, danach mit `replace` in die Holzrampe umgefärbt.
- **`rows` für alles unter 48 px**, Zeilen höchstens etwa 24 Zeichen breit, sonst schleichen sich falsche Längen ein. Größere Formen aus mehreren kleinen Motiven zusammensetzen.
- **Wiederholung mit `copy`:** Motiv von 80 px zeichnen und verdoppeln.
- **Polygone** mit flachen Schrägen hinterlassen gepunktete Löcher am Rand. Danach nachsehen und füllen.
- **Falten und Schatten** auf Tuch mit `replace` in schmalen Rechtecken entlang der Rampe.

## Unterbrochene Arbeit

Vor dem Zeichnen nachsehen, was es schon gibt: Dateien in `web/public/assets/<Ordner>` und in Pixelator mit `inspect_assets` (`q` = Dateiname). Fertig exportierte Bilder nicht neu zeichnen. Angefangene Assets mit demselben Namen weiterführen statt neue anzulegen.
