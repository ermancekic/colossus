# Spielregeln der Simulation

Die Regeln stehen nur im Crate `colossus-sim`. Diese Seite erklärt, wie sie zusammenspielen. Die Zahlen hier sind Startwerte, die gültigen stehen in `crates/sim/src/tuning.rs` und werden über Bot-Partien abgestimmt.

## Grundlagen

- **Zeit:** 10 Schritte je Sekunde. Alle Werte im Zustand sind ganze Zahlen, Gleitkomma ist im Crate verboten.
- **Längen:** Einheit = 1 Pixel bei 1×. Positionen in Tausendsteln davon. `x` wächst in Laufrichtung, 0 ist die Mitte des Tiers.
- **Werte des Tiers und der Leute:** intern 0 bis 1 000 000, nach außen Promille. Voll ist gut.
- **Zufall:** eigener Generator im Zustand, ein Strom für die Welt, einer für das Geschehen. Etappen, Fundstellen und Gabelungen folgen nur aus Startwert und Weg.
- **Rücken:** 20 Spalten zu je 16 Einheiten, Spalte 0 am Schwanz, also `x` von −160 bis 160. Schwanzende bei −200, Maul bei +275. Zwei Ebenen: Rücken (0) und Hochdeck (1).

## Tier

| | Rast | langsam | normal | Eile |
| --- | --- | --- | --- | --- |
| Tempo (Einheiten/s) | 0 | 12 | 20 | 32 |
| Sattheit, von voll bis leer | 16 min | 10 min | 8 min | 5,5 min |
| Kraft, von voll bis leer | füllt sich in 90 s | 13 min | 6 min | 2,3 min |

- Last erhöht Hunger und Kraftverbrauch, Schieflage und Steigung nur den Kraftverbrauch.
- Tempo sinkt durch Schieflage (bis −35 %), Überlast (bis −40 %), wenig Kraft (−25 %), großen Hunger (−20 %) und Steigung (−12 %).
- **Füttern:** bis zu 12 Nahrung auf einmal, je Stück 0,8 % Sattheit. Bei der Rast im Weideland grast es selbst (0,5 % je Sekunde).
- **Gesundheit** sinkt bei Sattheit unter 15 %, Kraft unter 8 %, Überlast über 120 % und Kälte. Sie heilt langsam, wenn nichts davon zutrifft, mit Kräutern der Pfleger deutlich schneller.
- **Laune** nähert sich mit etwa 25 Sekunden Trägheit einem Zielwert: 62 % plus und minus der Gründe aus `MoodCause`. Die stärksten Gründe gehen an die Oberfläche, damit nachvollziehbar bleibt, was das Tier stört.
- **Zorn** wächst unter 30 % Laune, bei Laune null in etwa 35 Sekunden bis zum Anschlag, und baut sich sonst ab. Voll: 7 Sekunden Anlauf (`Bristling`), dann 3,5 Sekunden Schütteln. Kraulen und Füttern senken den Zorn, unter 80 % ist es abgewendet.
- **Schütteln:** Jedes Gebäude verliert im Schnitt 38 % Zustand, auf dem Hochdeck das 1,7-Fache, zum Rand hin bis zum 1,5-Fachen, unfertige das 1,5-Fache. „Festhalten!“ senkt alles auf ein Viertel, aber solange ruht die Arbeit. Bei null fliegt ein Gebäude herunter. Fällt ein Hochdeck, fällt alles darauf mit. Leute, die draußen stehen, können hinunterfallen und müssen dem Tier hinterherlaufen. Danach ist der Zorn verflogen und die Laune etwas besser.
- **Eigener Wille:** Sattheit unter 12 % im Weideland: 20 Sekunden grasen. Kraft null: liegen bleiben bis 35 %.
- **Wünsche:** alle 70 bis 130 Sekunden, 30 Sekunden Zeit. Erfüllt +12 % Laune, ignoriert −6 %, beides verfliegt.

## Gewicht und Balance

- Behagliche Last 1000, sinkt mit der Gesundheit. Holz wiegt 2, Stein 5, Nahrung 1, Kräuter 1, ein Mensch 3.
- Vorräte verteilen sich nach Fassungsvermögen auf Feuerstelle und Lager und wiegen dort.
- Schieflage = Summe aus Gewicht × Abstand zur Mitte, geteilt durch (behagliche Last × 80 Einheiten), begrenzt auf ±100 %. Bis 12 % merkt das Tier nichts.
- Gewicht auf dem Hochdeck erhöht das Schwanken und den Schaden beim Schütteln.

## Gebäude

| Art | Spalten | Holz | Stein | Kräuter | Gewicht | Wirkung |
| --- | --- | --- | --- | --- | --- | --- |
| `hearth` | 3 | – | – | – | 60 | Lager 140, Essen, Geselligkeit, einmalig |
| `tent` | 2 | 10 | – | – | 20 | 2 Betten |
| `house` | 3 | 18 | 14 | – | 80 | 5 Betten |
| `store` | 3 | 16 | 4 | – | 35 | Lager +120 |
| `lift` | 2 | 14 | – | – | 25 | 3 Sammler, nur Ebene 0 |
| `garden` | 4 | 14 | – | 2 | 60 | 2 Gärtner, etwa 8 Nahrung je Minute |
| `kitchen` | 3 | 14 | 10 | – | 50 | 1 Koch, Mahlzeiten halten 50 % länger |
| `lodge` | 3 | 16 | 6 | 4 | 40 | 2 Pfleger |
| `drum` | 2 | 12 | 2 | – | 30 | 1 Trommler, −20 % Kraftverbrauch, Eile ärgert weniger |
| `lookout` | 2 | 10 | – | – | 15 | 1 Späher, Sicht 900 → 2200 Einheiten, zeigt Erträge an Gabelungen |
| `deck` | 4 | 16 | – | – | 25 | trägt Ebene 1, nur Ebene 0; darunter bleibt Platz für Gebäude |

- Ein Hochdeck belegt keinen Bauplatz auf dem Rücken. Es braucht 4 freie Spalten auf Ebene 1 und steht über dem, was dort ist.
- Material wird beim Setzen bezahlt. Freie Hände bauen und reparieren (1 Holz je 15 % Zustand). Mehr Hände bauen schneller, höchstens drei zugleich.
- Abreißen gibt die Hälfte zurück. Versetzen kostet nichts, dauert aber ein Drittel der Bauzeit, und solange wirkt das Gebäude nicht.
- Neue Gebäude nehmen sich freie Hände als Arbeiter, solange mindestens eine übrig bleibt.

## Fundstellen und Ernte

- Abstand 220 bis 380 Einheiten, Art nach Landschaft gewichtet. Beeren, Hain, Fels, Kräuter, Reisende.
- Markiert der Spieler eine Stelle, gehen freie Sammler los, sobald sie von ihrem Aufzug aus in Reichweite ist und sie es zurückschaffen können. Sind mehrere markiert, teilen sie sich auf.
- Ablauf: Seil hinab (3 s), hinlaufen, ernten bis die Hände voll sind, zurück zum erreichbaren Aufzug, hinauf (4 s), ins nächste Lager tragen. Traglast: Holz 5, Stein 3, Nahrung 6, Kräuter 4.
- Laufen unten 46 Einheiten/s, beladen 38, nach 25 Sekunden außer Atem nur noch 24.
- Sie kehren um, wenn sie das Tier beim aktuellen Tempo in etwa 8 Sekunden gerade noch einholen. Danach zu beschleunigen ist die Gefahr.
- Mehr als 120 Einheiten hinter dem letzten Aufzug: Warnung. Mehr als 420 hinter dem Schwanz oder im Frost: verloren.
- Reisende (1 bis 3) kommen nur mit, wenn Betten frei sind.

## Leute

- **Satt:** Essen an Feuerstelle oder Küche, etwa alle 40 Sekunden 1 Nahrung, mit Küche alle 60. Ohne Essen hungern sie, nach etwa 75 Sekunden stirbt jemand.
- **Ausgeruht:** nach etwa 5 Minuten Arbeit schlafen sie 30 Sekunden, ohne Bett am Feuer doppelt so lang und schlechter.
- **Stimmung:** steigt durch Essen, Bett, Feuer und Feste nach guten Nachrichten, sinkt durch Hunger, Kälte, Obdachlosigkeit, Schütteln und Verluste. Müde und mutlose Leute arbeiten bis zu 40 % langsamer. Bei null gibt jemand auf und geht.

## Weg, Frost, Ende

- 8 Wegstücke. Weideland 3600 bis 4400 Einheiten, flach. Felsenhöhen 2600 bis 3200, steil (+40 % Kraftverbrauch), kein Gras. Das erste ist immer Weideland mit leichtem Anfang.
- An jeder Gabelung zwei Wege. Meist einer durch jede Landschaft, mit unterschiedlichen Erträgen.
- **Frost:** startet 2400 Einheiten hinter dem Tier, 13 Einheiten/s, alle vier Minuten 1 schneller. Unter 600 Einheiten Abstand wird es kalt: Hunger und Müdigkeit steigen, Gärten ruhen. Ist er da, verliert das Tier schnell Gesundheit, und Leute erfrieren.
- **Ankunft:** Punkte für Menschen, Zustand des Tiers, Gebäude, Vorräte und Vorsprung, daraus ein bis drei Blätter. Danach kann man weiterwandern.
- **Niederlage:** Tier tot oder niemand mehr da.
