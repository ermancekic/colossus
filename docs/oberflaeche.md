# Oberfläche

Skill: `design-taste-frontend`, Art `dashboard` (Werkzeug, nicht Webseite). Daraus übernommen: Werkzeuge am Rand, jede Änderung zeigt ihre Wirkung direkt daneben, Werte tragen Beschriftung und Einheit, keine Zierlinien, keine Plaketten, kein Leuchten.

## Leitidee

Die Oberfläche gehört dem Volk auf dem Rücken: **gewebtes Band, Holz, Leder, Horn**. Das wichtigste Stück ist das **Wegband** am oberen Rand, ein gewebter Gürtel, auf dem ein kleiner Koloss läuft. Vor ihm liegen die nächsten Fundstellen als Holzmarken, dann die Gabelung, am Ende die Sonnensenke. Von links kriecht der Frost über das Gewebe, ein blutroter Wimpel zeigt, woher ein Angriff kommt.

Die Mitte des Bildes gehört dem Koloss. Alles andere sitzt in den Ecken, über ihm im Himmel oder am unteren Rand.

Je röter das Tier, desto mehr weicht das Holz einem Tuch in der Farbe von getrocknetem Blut: ab Stufe 1 um das Tier, ab Stufe 2 überall, auf Stufe 3 fast schwarz.

## Aufteilung

Angaben in Oberflächenpixeln. Bei 1920×1080 ist einer davon 2×2 Bildschirmpixel groß.

| Ort | Inhalt | höchstens |
| --- | --- | --- |
| oben Mitte | Wegband mit Fundstellen (anklickbar), Begegnung, Gabelung, Frost, Wimpel, Ziel, darunter Frost und Wegstück in Worten | 460 × 46 |
| oben links | Koloss: Gesicht, Name, Laune mit den zwei stärksten Gründen, drei Werte, wie rot er ist (erst ab dem ersten Blut) | 190 × 136 |
| darunter | Füttern, Kraulen, Festhalten, mit Altar die drei Taten mit Wartezeit, dann der Wunsch und bis zu drei Sorgen | 236 × 126 |
| oben rechts | Vorräte mit Trend, Lagerplatz, Leute, Betten, Leute ohne Aufgabe | 176 × 84 |
| darunter | Auswahl: Gebäude, Bewohner, Fundstelle, Koloss, Vorräte, Leute. Nur solange etwas offen ist | bis zur unteren Leiste |
| unten Mitte | Balance und Last, Tempo des Tiers, Horn. Im Kampf an der Stelle der Balance die vier Schläge und „To arms!“ | 560 × 52 |
| unten rechts | Zeit: Pause, 1×, 2×, 3×, Menü, Dauer der Reise | 154 × 52 |
| unten links | Bauen, darüber die letzten Meldungen, die nach einigen Sekunden gehen | 216 × 76 |
| über der unteren Leiste | Gebäudekarten, nur offen: „To live“ und „To fight“, daneben für sich der Blutaltar. Beim Setzen schrumpfen sie auf eine Zeile, damit der Rücken frei ist | 850 × 124 |
| unter dem Wegband | immer nur das Dringendste: Schütteln, verlangtes Leben, Angriff, Gabelung (einklappbar) oder ein Tipp | 480 × 80 |
| dort, größer | Begegnung: gemalte Szene, Text, Antworten mit Preis und Chance, danach was daraus wurde | 564 × 235 |

Unter 800×430 Oberflächenpixeln (etwa 1366×768) wird das Band kürzer, Karten und Schläge verlieren ihren Namen, die Gebäudekarten liegen an der Stelle der unteren Leiste, die Begegnung rückt neben die Karte des Tiers, die Gabelung über die untere Leiste, damit die Stadt frei bleibt, und es erscheinen weniger Sorgen.

## Bausteine

- **Größe:** `.surface` trägt CSS `zoom`. Darin ist ein CSS-Pixel ein Oberflächenpixel, alle Maße sind ganze Zahlen. `web/src/ui/scale.ts` wählt den Faktor: 2 bei 1080p, 3 bei 1440p, 4 bei 2160p.
- **Bilder:** `web/src/ui/art.ts` legt die Bilder der Oberfläche, die Gebäude, die Leute und die Szenen als CSS-Variable ab: `--art-<Datei>-<Tag>`, zum Beispiel `--art-ui-button-hover`. Rahmen sind Neunteiler über `border-image`, die in den Innenabstand hineinragen. Fehlt ein Bild, steht dort eine einfarbige Fläche.
- **Daten:** Bauteile lesen mit `useHud(auswahl)` nur den Teil der Zusammenfassung, den sie zeigen, und werden nur neu gezeichnet, wenn er sich ändert. Läufer und Bilder bewegt CSS.
- **Befehle:** `act(befehl)` schickt einen Befehl und sagt in den Meldungen, warum er abgelehnt wurde. Was etwas kostet, ob es passt und was es bewirkt, kommt immer aus der Simulation.
- **Texte:** Alle Wörter stehen auf Englisch in `web/src/i18n/en.ts`, die Begegnungen in `tales.ts`. Bauteile holen sie mit `import { t }`. Fehlt ein Text für ein Ereignis, eine Ablehnung oder eine Sorge, schlägt die Typprüfung fehl. Ton: ein Erzähler am Feuer, grimmig, warm, knapp. Im Gefecht nur das Nötigste.

## Schrift

**Ark Pixel 12px** (OFL) von TakWolf, verglichen mit Pixelify Sans, Jersey 10 und 15, VT323 und Departure Mono. Sie hat klare Ziffern, läuft schmal genug für kleine Knöpfe und sitzt bei 12 und 24 Pixeln genau im Raster. Pixelify Sans verwechselt 2 und S, Jersey ist im Raster zu groß, die anderen sind feste Breite.

Im Repo liegt ein Auszug mit lateinischen Zeichen als „Colossus Pixel“, zusammen 10 kB. Geändert sind ein schmaleres Leerzeichen, eine 0 ohne Strich und das Minuszeichen. Der fette Schnitt ist aus dem normalen abgeleitet: jeder Punkt einmal nach rechts verdoppelt, enge Stellen vorher geweitet.

## Verhalten

- Balance, Laune und Vorräte sind ohne Klick lesbar. Farbe ist nie der einzige Hinweis: Form, Zeichen oder Wort kommen dazu.
- Beim Setzen eines Gebäudes zeigt die Balance-Anzeige beide Zeiger und „5% back → 3% back“, die Last ebenso. Gesperrte Plätze nennen den Grund.
- Die Launen-Anzeige nennt die stärksten Gründe („carries too much“, „is hungry“), damit man weiß, was hilft. Jede Sorge sagt beim Draufzeigen, was hilft, die dringenden sagen es gleich.
- Meldungen derselben Art, die kurz nacheinander kommen, werden eine: „Wren, Hob, and Nell climb up and stay.“
- **Der rote Weg:** Jede Tat nennt am Altar und an ihrem Knopf, was sie bringt und kostet. Ein Leben zu geben geht nie mit einem Klick: wählen, wer und wofür, dann drei Sekunden vor einem Namen und einem Satz darüber, was dieser Mensch gerade tut. Der Knopf, der ihn verschont, ist sofort da. Verlangt das Tier ein Leben, läuft die Frist gut sichtbar.
- **Angriff:** Karte mit Art, Zahl, Richtung und Zeit und einem Satz, was hilft, mit Tasten. Danach nur noch, wer da ist und wie viele oben sind. Die Schläge zeigen Taste, Wartezeit und wie viele sie jetzt träfen; der goldene Rand heißt: jetzt. Der Wurm hat eine eigene Leiste und ruft den Moment aus, in dem man ihn treffen kann.
- **Begegnung:** Die Zeit läuft weiter, der Balken unten zeigt den restlichen Weg. Kosten, Gewinn und Chance kommen aus der Simulation. In der ersten Sekunde zählen Zifferntasten nicht, denn dieselben Tasten stellen die Geschwindigkeit ein. Woran man nur vorbeigeht, wird eine Meldung.
- **Vorsicht:** Kommt ein Angriff, eine Forderung oder eine Begegnung, fällt die Zeit auf 1× und danach auf die alte Geschwindigkeit zurück. Abschaltbar.
- Tipps erscheinen einmal, wenn etwas zum ersten Mal vorkommt: Fundstelle, Gabelung, Schieflage, Hunger, Wunsch, jemand fällt zurück. In den Einstellungen lassen sie sich zurückholen.
- Dialoge halten das Spiel an.
- Bei „weniger Bewegung“ entfallen Schwanken und Einblendungen. Die Oberfläche gibt den Wunsch über `view.calm` an die Welt weiter.
- Was gewählt ist, trägt überall denselben goldenen Rand: Tempo, Geschwindigkeit, Weg, Einstellung.

## Tasten

| Taste | Wirkung |
| --- | --- |
| Leertaste, 1, 2, 3 | Pause und Geschwindigkeit. Bei offener Begegnung sind die Ziffern Antworten |
| Q, W, E, R | Rast, langsam, normal, Eile |
| A, D | zurück- und vorausschauen (macht die Welt) |
| F, S, H, X | füttern, kraulen, Horn, festhalten |
| C, V, T, G, M | Stomp, Toss, Roar, Shake off, To arms! |
| B, I, P | Bauen, Vorräte, Leute |
| Pfeile | Gebäude der Reihe nach. In den Karten: nächste Karte. Beim Setzen: Platz verschieben, Eingabe baut |
| Tab, Eingabe | alle Bedienelemente, auch die Marken auf dem Wegband |
| Esc, F1 | zurück oder Menü, Kurzanleitung |

Öffnet sich mit der Tastatur ein Feld neben dem Spiel, geht der Fokus hinein und danach dorthin zurück, wo er war. Nach einem Mausklick bleibt kein Fokus auf dem Knopf, sonst würde die Leertaste ihn drücken statt anzuhalten.

## Maus in der Welt

- **Schauen ist kein Umschalten.** Ein Klick auf eine Fundstelle öffnet ihre Karte und markiert sie, falls sie es noch nicht ist. Zurücknehmen kann man das nur mit dem Knopf in der Karte oder mit der rechten Taste.
- Ein Klick auf den Kopf krault, ein Klick auf die Marke darüber erfüllt den Wunsch.
- **Setzen:** Freie Plätze leuchten strohgelb zwischen zwei Pflöcken, der gewählte ist golden und so breit wie das Gebäude. Es rückt von selbst an seinen Nachbarn, wenn sonst eine Spalte verloren ginge. Lässt sich das nicht vermeiden, ist sie rot markiert. Was nur auf den Rücken passt, landet dort, egal wie hoch die Maus steht.
- Kreidestrich und Pflöcke zeigen beim Setzen und in der Auswahl, wie weit Pechkessel, Nest, Wachhaus und Ballista reichen.
- Über einem Gebäude, in dem niemand arbeitet, steht nach einigen Sekunden ein kleines Zeichen.

## Blick und Kamera

`view.shot` sagt, was die Kamera erzählt. Die Oberfläche setzt `title` hinter dem Menü, `opening` beim Aufbruch und `arrival` am Ziel. Solange nicht `play` gilt, warten alle Bedienelemente jenseits des Randes (`.play.away`). Aufbruch und Ende enden von selbst oder mit jeder Taste und jedem Klick, erst danach kommt der Endbildschirm.

Im Spiel lehnt sich die Kamera von selbst zur Gefahr. Wer noch draußen ist, steht auf einem kleinen Brett am Rand, mit Bild und Zahl, rot bei Butcher, Karren, Troll und Wurm.

Beginnt ein Wegstück, steht der Name der Landschaft einige Sekunden groß im Himmel. Die untere Leiste ist mit ihrem Abstand 54 Oberflächenpixel hoch (`BAR` in `scale.ts`), danach richtet sich, wie hoch die Straße im Bild steht.

## Bildschirme

Start (Koloss läuft vor den Bergen, Logo und Menü im Himmel darüber) · Neue Reise (Name des Tiers, Startwert) · Flug aus den Wolken mit dem Namen der Reise · Spiel · Pausenmenü · Spielstände (laden, benennen, exportieren, importieren, löschen) · Einstellungen (Zoom mit den Stufen, die es auf diesem Bildschirm gibt, Vorsicht, Bewegung, Tipps) · Kurzanleitung · Ein Leben geben · Ende mit Wertung, Zahlen und dem **Buch der Namen**: alle, die mitgezogen sind, wer ankam und wie die anderen starben, darunter in einem Satz jede Begegnung. Kommt der rote Koloss an, ist die Seite schwarz und der Ton ein anderer.
