# Oberfläche

Skill: `design-taste-frontend`, Art `dashboard` (Werkzeug, nicht Webseite). Daraus übernommen: Werkzeuge am Rand, jede Änderung zeigt ihre Wirkung direkt daneben, Werte tragen Beschriftung und Einheit, keine Zierlinien, keine Plaketten, kein Leuchten.

## Leitidee

Die Oberfläche gehört dem Volk auf dem Rücken: **gewebtes Band, Holz, Leder, Horn**. Das wichtigste Stück ist das **Wegband** am oberen Rand, ein gewebter Gürtel, auf dem ein kleiner Koloss läuft. Vor ihm liegen die nächsten Fundstellen als Holzmarken, dann die Gabelung, am Ende die Sonnensenke. Von links kriecht der Frost über das Gewebe.

Die Mitte des Bildes gehört dem Koloss. Alles andere sitzt in den Ecken und am unteren Rand über dem Vordergrundgras.

## Aufteilung bei 1920×1080

| Ort | Inhalt | höchstens |
| --- | --- | --- |
| oben Mitte | Wegband mit Fundstellen (anklickbar), Gabelung, Frost, Ziel | 920 × 64 |
| oben links | Koloss: Gesicht mit Laune, Name, vier Werte als Balken, Wunsch, darunter Füttern, Kraulen, Festhalten | 340 × 170 |
| oben rechts | Vorräte mit Trend, Lagerplatz, Leute und Betten | 300 × 150 |
| unten Mitte | Balance und Last, Tempo des Tiers, Horn | 560 × 84 |
| unten rechts | Zeit: Pause, 1×, 2×, 3×, Menü | 220 × 56 |
| unten links | Bauen öffnet eine Leiste mit Gebäudekarten am unteren Rand | 1180 × 150, nur offen |
| rechts | Auswahl: Gebäude, Bewohner, Fundstelle. Nur solange etwas gewählt ist | 320 × 340 |
| unter dem Wegband | Gabelung: zwei Wege nebeneinander, erscheint rechtzeitig vorher | 640 × 180 |
| links über Bauen | die letzten vier Meldungen, verblassen | 420 × 110 |

## Verhalten

- Balance, Laune und Vorräte sind ohne Klick lesbar. Farbe ist nie der einzige Hinweis: Form, Zeichen oder Wort kommen dazu.
- Beim Setzen eines Gebäudes zeigt die Balance-Anzeige den Zeiger jetzt und danach. Gesperrte Plätze nennen den Grund.
- Die Launen-Anzeige nennt die stärksten Gründe („zu schwer beladen“, „hat Hunger“), damit man weiß, was hilft.
- Tasten: Leertaste Pause, 1/2/3 Geschwindigkeit, Q/W/E/R Rast/langsam/normal/Eile, H Horn, F füttern, K kraulen, G festhalten, B bauen, Esc zurück, F1 Kurzanleitung.
- Alles geht auch nur mit der Tastatur. Bei „weniger Bewegung“ entfallen Schwanken und Einblendungen.
- Oberflächenpixel sind ein ganzzahliges Vielfaches, bei 1080p zweifach.
- Schrift: eine Pixelschrift mit OFL-Lizenz und Umlauten, liegt im Repo.
- Texte in einfachem Deutsch mit „du“ und in Englisch, alle in `web/src/i18n/`.

## Bildschirme

Start (Koloss läuft im Hintergrund, Logo, Neue Reise, Weiter, Spielstände, Einstellungen, Kurzanleitung) · Neue Reise (Name des Tiers, Startwert) · Spiel · Pausenmenü · Spielstände (laden, benennen, exportieren, importieren, löschen) · Einstellungen (Sprache, Bewegung, Zoom) · Kurzanleitung · Ende mit Wertung und dem, was unterwegs geschah.
