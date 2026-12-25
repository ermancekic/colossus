# Oberfläche

Skill: `design-taste-frontend`, Art `dashboard` (Werkzeug, nicht Webseite). Daraus übernommen: Werkzeuge am Rand, jede Änderung zeigt ihre Wirkung direkt daneben, Werte tragen Beschriftung und Einheit, keine Zierlinien, keine Plaketten, kein Leuchten.

## Leitidee

Die Oberfläche gehört dem Volk auf dem Rücken: **gewebtes Band, Holz, Leder, Horn**. Das wichtigste Stück ist das **Wegband** am oberen Rand, ein gewebter Gürtel, auf dem ein kleiner Koloss läuft. Vor ihm liegen die nächsten Fundstellen als Holzmarken, dann die Gabelung, am Ende die Sonnensenke. Von links kriecht der Frost über das Gewebe.

Die Mitte des Bildes gehört dem Koloss. Alles andere sitzt in den Ecken, über ihm im Himmel oder am unteren Rand über dem Vordergrundgras.

## Aufteilung

Angaben in Oberflächenpixeln. Bei 1920×1080 ist einer davon 2×2 Bildschirmpixel groß.

| Ort | Inhalt | höchstens |
| --- | --- | --- |
| oben Mitte | Wegband mit Fundstellen (anklickbar), Gabelung, Frost, Ziel, darunter Frost und Wegstück in Worten | 460 × 46 |
| oben links | Koloss: Gesicht, Name, Laune mit den zwei stärksten Gründen, drei Werte | 190 × 118 |
| darunter | Füttern, Kraulen, Festhalten, dann der Wunsch und bis zu drei Sorgen | 236 × 100 |
| oben rechts | Vorräte mit Trend, Lagerplatz, Leute, Betten, Leute ohne Aufgabe | 176 × 84 |
| darunter | Auswahl: Gebäude, Bewohner, Fundstelle, Koloss, Vorräte, Leute. Nur solange etwas offen ist | 176 × 47 % der Höhe |
| unten Mitte | Balance und Last, Tempo des Tiers, Horn | 390 × 52 |
| unten rechts | Zeit: Pause, 1×, 2×, 3×, Menü, Dauer der Reise | 154 × 52 |
| unten links | Bauen, darüber die letzten Meldungen, die nach einigen Sekunden gehen | 270 × 76 |
| über der unteren Leiste | Gebäudekarten, nur offen. Beim Setzen schrumpfen sie auf eine Zeile, damit der Rücken frei ist | 771 × 124 |
| unter dem Wegband | Gabelung (einklappbar), Warnung vor dem Schütteln oder ein Tipp, immer nur eins davon | 400 × 110 |

Unter 800×430 Oberflächenpixeln (etwa 1366×768) wird das Band kürzer, die Karten verlieren ihren Namen (er steht in der Zeile darüber) und liegen an der Stelle der unteren Leiste, und es erscheinen weniger Sorgen.

## Bausteine

- **Größe:** `.surface` trägt CSS `zoom`. Darin ist ein CSS-Pixel ein Oberflächenpixel, alle Maße sind ganze Zahlen. `web/src/ui/scale.ts` wählt den Faktor: 2 bei 1080p, 3 bei 1440p, 4 bei 2160p.
- **Bilder:** `web/src/ui/art.ts` legt jedes Bild der Gruppe `ui`, die Gebäude und die Leute als CSS-Variable ab: `--art-<Datei>-<Tag>`, zum Beispiel `--art-ui-button-hover`. Rahmen sind Neunteiler über `border-image`, die in den Innenabstand hineinragen. Fehlt ein Bild, steht dort eine einfarbige Fläche.
- **Daten:** Bauteile lesen mit `useHud(auswahl)` nur den Teil der Zusammenfassung, den sie zeigen, und werden nur neu gezeichnet, wenn er sich ändert. Läufer und Bilder bewegt CSS.
- **Befehle:** `act(befehl)` schickt einen Befehl und sagt in den Meldungen, warum er abgelehnt wurde. Was etwas kostet, ob es passt und was es bewirkt, kommt immer aus der Simulation.
- **Texte:** Alle Wörter stehen auf Englisch in `web/src/i18n/en.ts`, Bauteile holen sie mit `import { t }`. Fehlt ein Text für ein Ereignis, eine Ablehnung oder eine Sorge, schlägt die Typprüfung fehl. Ton: ein Erzähler am Feuer, grimmig, warm, knapp. Im Gefecht nur das Nötigste.

## Schrift

**Ark Pixel 12px** (OFL) von TakWolf, verglichen mit Pixelify Sans, Jersey 10 und 15, VT323 und Departure Mono. Sie hat klare Ziffern, läuft schmal genug für kleine Knöpfe und sitzt bei 12 und 24 Pixeln genau im Raster. Pixelify Sans verwechselt 2 und S, Jersey ist im Raster zu groß, die anderen sind feste Breite.

Im Repo liegt ein Auszug mit lateinischen Zeichen als „Colossus Pixel“, zusammen 10 kB. Geändert sind ein schmaleres Leerzeichen, eine 0 ohne Strich und das Minuszeichen. Der fette Schnitt ist aus dem normalen abgeleitet: jeder Punkt einmal nach rechts verdoppelt, enge Stellen vorher geweitet.

## Verhalten

- Balance, Laune und Vorräte sind ohne Klick lesbar. Farbe ist nie der einzige Hinweis: Form, Zeichen oder Wort kommen dazu.
- Beim Setzen eines Gebäudes zeigt die Balance-Anzeige beide Zeiger und „5% back → 3% back“, die Last ebenso. Gesperrte Plätze nennen den Grund.
- Die Launen-Anzeige nennt die stärksten Gründe („carries too much“, „is hungry“), damit man weiß, was hilft. Jede Sorge sagt beim Draufzeigen, was hilft, die dringenden sagen es gleich.
- Meldungen derselben Art, die kurz nacheinander kommen, werden eine: „Wren, Hob, and Nell climb up and stay.“
- Tipps erscheinen einmal, wenn etwas zum ersten Mal vorkommt: Fundstelle, Gabelung, Schieflage, Hunger, Wunsch, jemand fällt zurück. In den Einstellungen lassen sie sich zurückholen.
- Dialoge halten das Spiel an.
- Bei „weniger Bewegung“ entfallen Schwanken und Einblendungen. Die Oberfläche gibt den Wunsch über `view.calm` an die Welt weiter.
- Was gewählt ist, trägt überall denselben goldenen Rand: Tempo, Geschwindigkeit, Weg, Einstellung.

## Tasten

| Taste | Wirkung |
| --- | --- |
| Leertaste, 1, 2, 3 | Pause und Geschwindigkeit |
| Q, W, E, R | Rast, langsam, normal, Eile |
| F, S, H, X | füttern, kraulen, Horn, festhalten |
| B, I, P | Bauen, Vorräte, Leute |
| Pfeile | Gebäude der Reihe nach. In den Karten: nächste Karte. Beim Setzen: Platz verschieben |
| Tab, Eingabe | alle Bedienelemente, auch die Marken auf dem Wegband |
| Esc, F1 | zurück oder Menü, Kurzanleitung |

Öffnet sich mit der Tastatur ein Feld neben dem Spiel, geht der Fokus hinein und danach dorthin zurück, wo er war. Nach einem Mausklick bleibt kein Fokus auf dem Knopf, sonst würde die Leertaste ihn drücken statt anzuhalten.

## Blick und Kamera

`view.shot` sagt, was die Kamera erzählt. Die Oberfläche setzt `title` hinter dem Menü, `opening` beim Aufbruch und `arrival` am Ziel. Solange nicht `play` gilt, warten alle Bedienelemente jenseits des Randes (`.play.away`). Aufbruch und Ende enden von selbst oder mit jeder Taste und jedem Klick, erst danach kommt der Endbildschirm.

Beginnt ein Wegstück, steht der Name der Landschaft einige Sekunden groß im Himmel. Die untere Leiste ist höchstens 55 Oberflächenpixel hoch, damit die Füße des Tiers darüber zu sehen sind.

## Bildschirme

Start (Koloss läuft vor den Bergen, Logo und Menü im Himmel darüber) · Neue Reise (Name des Tiers, Startwert) · Flug aus den Wolken mit dem Namen der Reise · Spiel · Pausenmenü · Spielstände (laden, benennen, exportieren, importieren, löschen) · Einstellungen (Bewegung, Zoom, Tipps) · Kurzanleitung · Ende mit Wertung und dem, was unterwegs geschah.
