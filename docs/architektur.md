# Architektur

```
crates/sim     alle Spielregeln, ohne Browser, Dateien, Grafik, Gleitkomma
crates/wasm    dünne Hülle für den Browser (wasm-bindgen)
crates/cli     Bots, Protokolle, Berichte und Spielstände für Tests, ohne Grafik
crates/xtask   baut das wasm-Paket und die TypeScript-Typen
web/src/sim    was Welt und Oberfläche vom laufenden Spiel erwarten dürfen
web/src/game   lädt wasm, Zeitschritte, Ereignisse; Auswahl, Bauen, Zoom, Kamera
web/src/world  Spielwelt mit PixiJS 8
web/src/sound  Klangmaschine mit Web Audio, siehe ton.md
web/src/ui     Menüs und Anzeigen mit React 19
web/src/save   Spielstände in IndexedDB, Export und Import
web/src/i18n   alle Texte des Spiels
web/src/assets Liste aller Bilder mit Größe, Ankerpunkt und Animationen
web/public/assets  aus Pixelator exportierte Bilder
web/public/sound   Klänge und Musik
```

Im Frontend liegen keine Spielregeln. Was erlaubt ist, was es kostet und was es bewirkt, fragt es bei der Simulation ab.

## Schnittstelle

Alle Typen stehen in `crates/sim/src/api.rs`, das Bildformat in `crates/sim/src/frame.rs`. `cargo xtask wasm` erzeugt daraus `web/src/generated/`: wasm-Paket, `types.ts` und `layout.ts`. Welche Typen das sind, steht in `crates/xtask/src/main.rs`: jeder in `declare!`, Aufzählungen aus dem Bildpuffer zusätzlich in `orders!`. Der Ordner ist ein Build-Ergebnis und nicht im Repo.

| Richtung | Aufruf | Form | Wann |
| --- | --- | --- | --- |
| hinein | `command(json)` → `Answer` | JSON | bei jeder Handlung |
| hinein | `step(ticks)` | Zahl | je Zeitschritt |
| heraus | `frame_ptr()`, `frame_len()` | `i32`-Puffer im wasm-Speicher | nach jedem Schritt |
| heraus | `take_events()` | JSON-Liste, leer = `""` | nach jedem Schritt |
| heraus | `hud()` | JSON | fünfmal je Sekunde und nach Befehlen |
| heraus | `building(id)`, `resident(id)`, `site(id)`, `placement(kind, moving)`, `improvement(id)` | JSON | nur bei Bedarf |
| heraus | `book()` | JSON, das Buch der Namen | nur bei Bedarf |
| heraus | `catalog()` | JSON | einmal |
| beides | `save()`, `Game.load(json)` | JSON-Text | beim Speichern und Laden |
| heraus | `hash()` | Text | in Tests |

Befehle wirken sofort zwischen zwei Schritten. Startwert plus Liste aus (Schritt, Befehl) legt eine Partie vollständig fest.

## Zeit

Die Simulation läuft mit festen 100 ms je Schritt. Die Bildschleife sammelt echte Zeit × Geschwindigkeit (0, 1, 2, 3) und führt fällige Schritte aus, höchstens acht je Bild. Die Grafik behält den vorigen und den aktuellen Puffer und interpoliert Positionen gleicher IDs. Reine Bewegungszierde (Gang, Atmen, Fell, Partikel) rechnet die Grafik selbst mit echter Zeit und zurückgelegtem Weg.

## Gleichheit nativ und wasm

- Nur ganze Zahlen im Zustand, `clippy::float_arithmetic` ist im Crate ein Fehler.
- Keine Hash-Maps (`clippy.toml`), kein `usize` in gespeicherten oder gehashten Daten.
- Der Zustands-Hash ist FNV-1a über den gespeicherten JSON-Text. Er deckt damit auch auf, wenn im Spielstand etwas fehlt.
- Test: `colossus trace` spielt nativ acht Partien, fünf planlos mit allen Befehlen, eine auf dem roten Weg, eine vernünftig bis über das Ziel hinaus, eine durch möglichst viele Landschaften, und schreibt Befehle und Hashes auf. Vitest und Playwright spielen sie mit dem wasm-Paket nach, einmal in Node, einmal in Chrome, speichern und laden dabei auf halbem Weg und vergleichen alle 100 Schritte. Der Test besteht nur, wenn jeder Befehl angenommen wurde, jede Landschaft und jedes System vorkam: Angriffe, Wurm, Feuer, Wunden, Begräbnis, Hunde, Begegnungen, roter Weg, Schütteln, Ende.

## Grafik

- Weltpixel werden ganzzahlig vergrößert, ohne Weichzeichnen, so dass 430 bis 600 davon in die Höhe passen (2-fach bei 1080p, also 960×540 sichtbar). Unter 800 Bildschirmpixeln Höhe gilt 1-fach, weil Band und Leisten dort sonst die Stadt verdecken. Das Mausrad wechselt zwischen den Stufen. Die ferne Stufe gibt es nur, wo sie mehr zeigt als leeren Himmel, also erst ab etwa 1440p, die nahe nur, wo noch 340 Weltpixel in die Höhe passen: `view.zooms` nennt der Oberfläche, welche Stufen es gerade gibt.
- Hintergrundebenen, Boden und alles am Boden zeichnet die Grafik direkt und auf Bildschirmpixel gerundet, damit der langsame Lauf weich wirkt.
- Der Koloss mit Stadt wird zuerst in eine kleine Textur in 1× gezeichnet und dann vergrößert. Gedrehte Teile bleiben so im selben Pixelraster.
- Der Rumpf besteht aus senkrechten Streifen, die eine Welle aus Gang, Neigung und Atem verschiebt. Gebäude und Leute folgen derselben Kurve und bleiben aufrecht und scharf.
- Beine: Zwei-Knochen-IK mit Fußpunkten, die am Boden haften. Hals, Kopf und Schwanz: gefederte Ketten.
- **Ein Fehler hält das Bild nicht an** (`mishaps.ts`): Jeder Teil des Bildes läuft durch `attempt`. Scheitert er, fehlt nur er in diesem Bild, der Rest geht weiter, und das nächste Bild versucht es wieder. Die Konsole hört von jedem Fehler einmal. Scheitert derselbe Teil sechzig Bilder lang, setzt die Welt `view.broken`: Die Oberfläche hält das Spiel an, speichert und bittet darum, die Seite neu zu laden.
- **Wer verschwindet:** `town.update` nimmt verlorene Gebäude als Erstes aus dem Bild. Wer sich ein Gebäude merkt, muss danach mit `root.destroyed` rechnen oder die Stadt neu fragen (`town.get`, `town.all`).
- **Ausbau:** Ein Gebäude behält dabei sein Objekt und wechselt nur das Bild (`Building.become`), denn Flammen, Pfeile, Flecken und Girlanden hängen an ihm. `artOf(kind, grade)` im Manifest sagt, welches. Das bessere Bild (`improvedArt`) hat dieselbe Leinwand, denselben Anker, dieselben Marken und dieselben Punkte für Rauch, Haken, Laterne und Vögel, das prüft `assets.test.ts`. Solange umgebaut wird (`BuildingSlot::Flags`, Bit 4), bleibt das alte Bild stehen, und davor kommen vom Gerüst nur die Teile ohne eigene Wände (`POLES` in `life/building-points.ts`). Ist es fertig, nagelt `life/signs.ts` ein Brett mit dem Namen darunter, das nach fünf Sekunden echter Zeit wieder verschwindet, egal wie schnell das Spiel läuft.

### Kamera und Tiefe

- `camera.ts` hat eine Lage in beiden Richtungen, gemessen von der Ruhelage am Tier. Jede Ebene folgt ihr mit zwei eigenen Anteilen: einem für die Seite (derselbe wie beim Laufen) und einem für die Höhe. Ferne Ebenen sinken weniger, aber nie so wenig, dass eine Lücke aufgeht.
- Die Lage ist die Summe aus `look.ts` (Maus am Rand, A und D, Ziehen), `watch.ts` (Gefahr und was sonst Aufmerksamkeit braucht) und `shots.ts` (Titel, Anfang, Ankunft, gesteuert über `view.shot`). Die Welt setzt nach der Anfangsfahrt selbst `play`. Nach unten schaut die Kamera nie, unter dem vordersten Gras ist nichts. Auf kleinen Bildschirmen steht das Tier weiter rechts, damit die Ecke der Oberfläche die Stadt nicht verdeckt.
- **Die Straße bleibt frei:** Die Oberfläche sagt über `view.bar`, wie viel die untere Leiste verdeckt (`BAR` in `ui/scale.ts`, ein Browser-Test misst nach). Die Lauflinie steht zwölf Einheiten darüber, damit auch die vorderste Spur zu sehen ist, auf der Hunde und Räuber laufen. Liegt eine breite Karte auf der Straße, sagt `view.road`, wie viel sie verdeckt, und `Camera.over` hebt das Bild so weit, dass das Gesicht des Tiers darüber schaut, ohne dass die Dächer oben anstoßen. `view.sunk` senkt es am Meer, wenn eine Karte neben der Stadt sonst auf dem Kopf läge.
- **Das Bild spricht allein:** Holt sich das Tier ein Leben, hält die Welt das Spiel an und meldet es über `view.hushed`. Die Oberfläche nimmt Karten und Schildchen weg und sagt erst zwei Sekunden danach ein Wort.
- **Blick zur Gefahr** (`watch.ts`): Die Kamera lehnt sich zu dem, der am weitesten draußen ist, höchstens so weit, dass die Stadt im Bild bleibt, und kommt mit ihm zurück. Wer aufgibt, davonläuft oder frisst, zählt nicht mehr (`FoeSlot::Hostile`): Heißt es „They are gone“, geht die Kamera sofort heim, auch wenn der Karren noch davonrollt oder der Troll stehen bleibt. Der Wurm geht vor, sonst die nähere Seite. Solange der Spieler selbst schaut, tut sie nichts, beim Setzen eines Gebäudes steht sie still, bei weniger Bewegung springt sie in wenigen Stufen. `scene.attend(x)` holt etwas am Wegesrand näher zur Mitte, die Wand des Frosts kommt von selbst ins Bild. Brennt die Straße hinter uns, geht das Feuer viereinhalb Sekunden lang allem vor und wird danach noch gezeigt, solange keine Gefahr da ist: Es steht im Bild still, und das Tier geht davon.
- Wer trotzdem draußen ist, bekommt ein Brett am Rand (`edge-marks.ts`): der Schlimmste und wie viele. Ein Klick darauf schaut für drei Sekunden hin.
- `fit` ordnet nach jeder Größenänderung sofort alles neu, ohne dass Zeit vergeht. Sonst stünden die Ebenen ein Bild lang noch an der alten Stelle.
- Die Umrechnung der Maus benutzt dieselben gerundeten Werte wie das Zeichnen. Darum trifft ein Klick auch mitten in der Fahrt. Der Maus folgt die Kamera im Spiel nur um ein paar Einheiten, und gar nicht, solange etwas ausgewählt ist, gebaut wird, das Spiel steht oder die Maus über der Oberfläche liegt.
- Ein Stoß läuft von vorn nach hinten durch die Ebenen: nahe stark und sofort, ferne schwach und später.

### Ebenen der Landschaft

Von hinten nach vorn: Himmel, Mond, Wolkentürme, Gipfel, Dunst, Gebirge, Wunder und ferne Kolosse, Hügel, dünner Dunst, Wolkenbank am Übergang, Baumgruppen, Lichtstrahlen, Weide, Boden, Tier, zwei Reihen Gras, dunkle Halme vor dem Auge. Tempo und Höhe stehen als Tabellen in `land/backdrop.ts` und `land/land.ts`.

- Eine Ebene ist ein einziges Rechteck. Ihr Shader (`land/layer.ts`) wiederholt das Bild und legt Dunst, Wolkenschatten, Frost und das Zittern unter den Füßen darüber. Nur was eine Ebene braucht, wird übersetzt.
- **Was auffällt, kennt man schnell auswendig.** Einzelne Dinge in der Ebene vor dem Auge stehen darum nur in jeder dritten Wiederholung, höchstens drei je Landschaft (`near.rare` in `land/lands.ts`: Spalten im Bild, links und rechts davon muss es leer sein, ein Test prüft das). `near.lower` senkt die Ebene auf niedrigen Fenstern und solange das Tier liegt, damit sie niemanden auf der Straße und nicht sein Gesicht verdeckt.
- Was das ganze Bild füllt, ist teuer und ändert sich kaum: Himmel, roter Himmel, Lichtstrahlen, das Licht über allem und die Dunkelheit des roten Wegs. Es wird in 1× gemalt, nur wenn sich etwas ändert, und dann vergrößert (`painting.ts`). Was nähere Ebenen sicher verdecken, wird gar nicht gezeichnet, zum Beispiel der Tageshimmel unter dem roten.
- **Übergang zweier Landschaften:** Am Boden liegt die Grenze an einer festen Stelle (`land/border.ts`). Die fernen Ebenen bewegen sich dafür zu langsam, deshalb zieht dort eine Wolkenbank quer durchs Bild (`land/passage.ts`), vor ihr die alte, hinter ihr die neue Landschaft. Ebenso öffnet sich das Tal am Ende.
- **Wunder** hängen nur an der Position: je 2100 Einheiten Weg eines, das aus dem Dunst auftaucht und wieder darin verschwindet. Ferne Kolosse und Vogelzüge folgen der Uhr.
- **Der Atem des Frosts** (`light/chill.ts`): Aus dem Vorsprung, den die Simulation nennt, wird ein Wert von 0 (gut eine Minute) bis 1 (eine Viertelminute). An ihm hängen Dunkelheit und Kälte, Schnee und Böen, Reif in Flecken vor der Wand, Eis am linken Rand (`light/ice.ts`) und der Atem von Tier und Leuten. Er folgt träge, das Wetter springt nicht.
- **Das letzte Wegstück** hat einen eigenen Himmel: Hinten wird er dunkel, vorn wächst das Licht des Tals, und am Horizont steht der Frost als Welle, so hoch wie die Berge (`land/wake.ts`).
- **Das Tor zur Sunvale** (`life/gate.ts`) steht 590 Einheiten vor dem Ziel, und wo die Reise endet, liegt es gerade hinter dem Schwanz. Es ist wie jeder Bogen über der Straße gebaut (`life/arch.ts`): der nahe Stein vor dem Tier, der ferne dahinter, der Sturz hoch darüber. Tier und Stadt gehen hindurch. Der nahe Stein wird durchsichtig, sobald er etwas verdeckt, das man sehen muss: das Gesicht des Tiers immer, die Stadt, wenn gebaut wird oder das Tier steht, und alles, solange jemand da ist, der uns Böses will. Sind wir angekommen, steht das Tor wieder ganz da. Wer auf der Straße geht, geht vor ihm vorbei.
- **Hinter dem Tor beginnt das Tal** (`land/valley.ts`): Dort wächst das Gras der Wiese, gleich durch welches Land der Weg geführt hat, und Häuser der Fallen City stehen dort nicht. `moment.goal` ist das Ende des letzten Wegstücks und bleibt bekannt, wenn man nach der Ankunft weiterzieht. Sonst wechselte der Boden unter den Füßen des Tiers.
- **Was eine Landschaft ausmacht**, steht in einer Tabelle (`land/lands.ts`): Bilder, Luft, Licht auf den Wolken, gefrorener Boden, kleine Tiere, Laub, wie dunkel der Zierrat am Weg ist (`litter`) und wie viel von ihr unter dem roten Mond noch leuchtet (`shine`). Alle lesen von dort, ihre Reihenfolge ist die von `Biome`. Das Tal am Ende ist keine Landschaft und steht in der Liste der Hintergründe dahinter.
- **Fehlt ein Bild noch**, geht das Spiel trotzdem: Eine Ebene leiht sich das der Wiese (`planeOf`), ein Wunder bleibt weg, und für alles andere steht ein einfarbiger Kasten da. So können Regeln, Code und Bilder getrennt entstehen.
- **Fundstellen** (`pictureOf` in `life/sites.ts`) nehmen zuerst ihr eigenes Bild in dieser Landschaft, `<art>-<landschaft>-<0|1>`, sonst `<art>-<0|1>` für alle. Welche es gibt, sagt allein das Manifest.
- Ist eine Reise zu Ende und das Spiel angehalten, läuft die Uhr der Grafik weiter, damit das Tier sich legt und Laub oder Schnee darauf fallen kann.

### Der rote Weg

Alles dazu liegt in `web/src/world/red`. Die Regeln und Stufen kommen aus der Simulation, die Grafik zeigt nur, was sie meldet.

- `tide.ts` macht aus den drei Stufen drei Werte von 0 bis 1, die in 9 bis 30 Sekunden Spielzeit steigen und ebenso langsam fallen. Jede Veränderung hängt an ihnen, darum springt nichts um. Neue Bilder breiten sich in Flecken aus (`BLOTCHES` in `pixels.ts`).
- `blood.ts` ist das Blut des ganzen Spiels, auch für Kämpfe: `splash`, `spurt`, `drip`, `pool`, `smear`, `stain`. Tropfen fallen in Bögen und hinterlassen Flecken auf Weg, Fell und Dächern, die trocknen; hinter dem Frost bleiben sie hell. Alles sind wiederverwendete Teilchen (`specks.ts`), solange keines zu sehen ist, kostet es nichts. Auf dem Tier färbt die Mischart `on-top.ts` nur Pixel, die schon da sind, so hängt nie ein Fleck in der Luft.
- `deeds.ts` erzählt die Taten als kurze Szenen auf einer Zeitleiste (`timeline.ts`). `omens.ts` sind Himmel, Mond, Glut und das Licht über dem Bild, `land/dusk.ts` die Dunkelheit, die sich alle Ebenen der Landschaft teilen. Dort stehen auch die Farben, mit denen einfache Bilder darin getönt werden (`tints`: Wolken, Wegesrand, Staub, Rauch). `setDusk` setzt alles einmal je Bild, bevor jemand etwas zeichnet. Berge dürfen darin zu Schatten werden, Gebautes nicht: Mit `shine` in `land/lands.ts` behalten die hellen Seiten einer Ferne rotes Licht, sonst schmolzen Kuppel, Turm und Gebirge zu einem Fleck.
- `beast.perform(…)` lässt den Kopf eine kurze Szene spielen (`beast/acts.ts`): zusammenzucken, brüllen, mit den Hörnern schleudern, jemanden nehmen, trinken. Beim Schleudern wirft es sich mit dem ganzen Leib nach vorn, die Stadt mit ihm, und der Treffer liegt im Aufschwung. Das rote Tier hat dafür eigene Bilder mit denselben Marken. Hals und Ohr wechseln zusammen mit dem Kopf.

- **Nimmt es ein Leben**, wendet es den Kopf über die Stadt (`Part.face` dreht das Bild um seine Hochachse). `scene.hush` hält so lange das Spiel an, während die Grafik weiterläuft: Alle stehen, wo sie sind, und es wird dunkel.
- Welches Gesicht es macht, entscheidet `beast/temper.ts`. Im Alltagsgesicht und im Schlaf steckt ein Lächeln, darum zeigt es beides nie, solange es getrieben, verwundet, angegriffen, angekettet oder außer sich ist, jemand auf seinem Rücken zum Altar geht oder dort gerade gestorben ist oder die Stadt brennt. Dann liegt es mit halb offenem Auge da.

### Tag, Nacht und Wetter

- `light/hours.ts` liest die Uhrzeit und sagt, wie dunkel es ist: `night` ohne den roten Mond, `dark` für alles, was in jeder Dunkelheit leuchtet, `red` für die Sonne am Horizont. Hier steht die Rangfolge: erst das Tal, dann der Rote Koloss, dann die Nacht. Was die Nacht von Frost, Traum, Atem und Rauch übrig lässt, steht in `AT_NIGHT` in `red/gloom.ts`, zusammen nehmen sie nie mehr als gut die Hälfte des Lichts. Zwischen Morgen und Abend sind alle Werte 0, und der Tag sieht aus, als gäbe es keine Nacht. Die Uhrzeit wird nie zwischen zwei Schritten gemischt, sonst liefe die Sonne am Ende der Nacht zurück.
- **Die Nacht ist eine Lichtkarte** (`light/lamps.ts`): ein Bild in Kunstpixeln, mit dem Licht der Nacht gefüllt (`light/moonlight.ts`), die Lampen hell hineingemalt, je Bild neu. Eine eigene Mischart legt es über alles: Halbhell ändert nichts, dunkler nimmt Licht, heller lässt leuchten. So behalten Holz und Fell im Schein ihre Farben. Wer nachts leuchtet, meldet sich in jedem Bild mit `scene.lamps.shine`; `war/glow.ts` tut das für alle, die es benutzen. Mehr als vierzig Lichter malt sie nicht, die schwächsten fallen weg.
- **Der Nachthimmel** (`land/sky.ts`) liegt unter dieser Karte und teilt seine Farben durch ihr Licht, sonst wären Mond und Sterne so stumpf wie das Land. Die Sterne streut der Shader, sie funkeln viermal je Sekunde. Morgen- und Abendrot färben nur die Seite der Sonne.
- **Jede Landschaft hat ihre Nacht** (`night` in `land/lands.ts`): was vom Licht bleibt, die Farbe des Himmels, der Schein am Horizont.
- **Die Lampen zählen uns** (`life/lanterns.ts`): Für jeden, der lebt (`Head.Lamps`), brennt genau eine, vom Feuer aus eine nach der anderen angezündet. Wer hinabsteigt, trägt seine, solange bleibt der Haken dunkel. Stirbt jemand, flackert sie, geht aus und hängt bis zum Morgen kalt da. Wo sie hängen können, sagen `LANTERNS` und `LAMP_HOOKS` in `life/building-points.ts`, dazu die Girlanden und zur Not der Rücken selbst. Fenster und Feuer stehen dort unter `LIGHTS` und zählen nicht mit.
- **Ein einzelnes Licht am Weg** (`life/lone-light.ts`) sieht von fern immer gleich aus. Erst in der Nähe wird es ein Lager oder ein Baum voller Glühwürmchen, oder es geht aus.
- **Kosten:** Sonnenstrahlen und warme Luft (`light/glow.ts`, `light/light.ts`) sind nachts wirklich unsichtbar. Das spart mehr, als die Lichtkarte kostet: Eine Nacht ist billiger als ein Tag.
- **Eine Front** hat Ränder, auch im Bild: An einem Ende regnet es schon, am anderen scheint noch die Sonne. `light/weather.ts` hält ihren Zustand und die Tabelle `LOOKS`, wie jedes Wetter aussieht. `at(x)` sagt, wie stark es an einer Stelle ist, `blows(x)`, wie stark dort der Wind weht: Er gehört zur Front und endet an ihren Rändern. Die Regeln vergessen eine Front, sobald ihr Ende am Tier ist. Das Bild lässt sie weiterziehen, bis sie hinter uns verschwunden ist.
- **Wer sie zeichnet:** `land/bank.ts` stapelt aus den beiden Wolkentürmen eine Bank, die am Horizont auftaucht, über uns hinwegzieht und den Himmel hinter sich wieder freigibt, dazu ferne Blitze und den Regenbogen. Ist sie geschlossen, wird der Himmel dahinter nicht gezeichnet. `land/veil.ts` hält die Werte, die alle Ebenen teilen: Luft, Wind, Nässe. Danach bleichen die Ebenen aus, biegen sich Bäume und Gras, fällt Regen in der Ferne und steht Wasser in den Pfützen (Merkmal `WET` in `land/layer.ts`). `light/downfall.ts` sind Tropfen und Sand, `light/mist.ts` die Bänke am Boden, und den Schatten der Front legt `light/light.ts` mit auf, damit kein weiteres Vollbild nötig ist.
- **Eine Böe** kommt als Welle die Straße herunter und ist in dem Augenblick am Tier, den die Regeln nennen. `weather.taut` ist schon drei Sekunden vorher gespannt: Daran hängen die Bänder an den Hochdecks (`life/streamers.ts`). Was fliegt, nimmt der Wind mit, wenn seine Art `light` nennt (`life/particles.ts`). Wer weniger Bewegung will, bekommt einen gleichmäßigen Wind ohne Blitze.
- **Ein Brüllen** reißt den Nebel auf: `weather.torn` ist das Loch, das alle Ebenen und Bänke aussparen.
- **Was man lesen muss**, liegt in der Schicht `signs` über jeder Dunkelheit: Gedanken, Wünsche, Schilder, Zahlen und Beute.

### Kampf, Tod und Wegesrand

Alles dazu liegt in `web/src/world/war`. `index.ts` hält die Teile zusammen und übersetzt Ereignisse, die Teile selbst lesen nur Tabellen des Bildes.

- **Wie ein Gegner aussieht und sich zeigt**, steht in einer Tabelle je Art (`foe-looks.ts`): Bilder, Ersatz für fehlende Handlungen, Schrittweite, Rand, Taumeln, Staub, Fackel, Blut, Platz im Bild und wie schlimm er ist. Danach richten sich auch das Brett am Rand und die Karte des Angriffs. Hunde (`red/hounds.ts`) und Wurm (`wyrm.ts`) haben eigenen Code und füllen nur den gemeinsamen Teil aus.
- `views.ts` hält zu jeder Zeile einer Tabelle eine Ansicht, nach Kennung. `place.ts` sagt, wo etwas steht: am Boden, am Seil, auf dem Rücken, in der Luft.
- Bilder, die sich beim Fliegen drehen, liegen in 32 Winkeln fertig vor (`turned.ts`), damit kein Pixel schräg im Raster steht.
- Der entscheidende Moment einer Handlung (Sehne los, Beil im Bein) kommt aus der Simulation: Bis dahin hält die Animation davor an (`releases` in `foe-looks.ts`). Schüsse werden dem letzten Schritt voraus gezeichnet, damit sie genau dann da sind, wenn sie treffen.
- **Wucht** besteht aus vier Teilen: `scene.freeze` hält das Bild für zwei bis fünf Bilder an, `scene.quake` erschüttert Kamera und Landschaft, `shock.ts` lässt alles am Boden der Reihe nach hüpfen, `bursts.ts` wirft Erde, Staub und Splitter.
- **Freund und Feind:** Wer gerade Schaden anrichten kann, bekommt einen roten Rand von einem Pixel (`edges.ts`): Reavers am Seil und zwischen den Häusern, Butcher an den Beinen, Krähen im Sturzflug, die Hushed schon ab ihrer Tür. Tote, Fliehende und Schlafende am Boden haben keinen.
- **Angreifer bei Nacht und unter dem roten Mond:** Kopf und Schultern bekommen von oben einen Rand aus Mondlicht (`moonlit` in `edges.ts`), mancher Reaver, jeder Butcher und der Karren tragen Fackeln (`torches.ts`). Fackeln und ihr Schein liegen in der Schicht `shine` über der Dunkelheit, darum kommen die Lichter aus dem Dunkel, bevor man ihre Träger sieht. Der Streifen um die Straße bleibt heller als das Land (`uRoad` in `gloom.ts`).
- **Offene Gebäude:** `life/silhouette.ts` weiß, wo ein Gebäude wirklich Holz hat. Danach richten sich Flammen und steckende Pfeile. Ruß benutzt wie Blut die Mischart `on-top.ts`.
- **Feuer:** Ein ausgebranntes Haus sackt in sich zusammen, was darauf stand, fällt herunter, und auf dem Rücken bleibt gut drei Minuten lang schwarzes Moos (`ashes.ts`).
- **Die brennende Straße** (`road-fire.ts`) ist eine Szene auf der Uhr der Simulation (`Head.RoadFire`): Fackeln fliegen, das Holz fängt, die Flammen springen hoch, und mit ihnen läuft eine Welle aus Wärme durchs Bild. Lädt man mittendrin, geht sie mittendrin weiter. Den schwarzen Rauch und den weißen Dampf des Frosts malt ein Shader aus runden Schwaden (`light/pall.ts`), nur zehnmal je Sekunde und in Kunstpixeln. `light/firelight.ts` ist das Licht des Feuers, einmal auf dem Land und einmal nur auf dem Fell (Mischart `on-top.ts`). `gloom.heat` hält Dunkelheit und Kälte vom Feuer fern, `gloom.blaze` legt den Rauch über den Rest. Hunde springen davor einmal zurück, bevor sie umkehren.
- **Der Wurm:** Im Zweikampf bewegt sich nur der Leib, gezeichnet in `foes/wyrm-duel`. Der Krater ist ein eigenes Bild in zwei Hälften und bleibt in der Landschaft, wo er aufgerissen wurde. Beim Hervorbrechen, Abtauchen und Sterben bringen die Bilder ihre eigene Erde mit. Zwischen den gezeichneten Bildern biegt ihn `bent.ts`: Jede Zeile rückt um ganze Pixel zur Seite, je höher, desto weiter. So atmet, schwankt und schnappt er, solange er wartet.
- **Treffer:** Troll, Butcher und Karren taumeln unter schweren Schlägen zurück und zeigen einige Sekunden lang, wie viel Leben ihnen bleibt. Der Ringer zeigt es, solange er läutet, und mit jedem Schlag bröckelt mehr von ihm ab. Ein Schlag ins Leere sagt es an der Stelle (`verdicts.ts`).
- **Das Fieber** (`life/sickness.ts`): Der Bildpuffer trägt es am Menschen (`ResidentSlot.Ill`, `Severity`), bis zum ersten Husten steht dort nichts. Danach richten sich das graue Gesicht (`body.tint`, das benutzt sonst niemand), die Wolken vor dem Mund und die Blase, auch über dem Dach. Der gelbe Lappen ist Bit 5 in `BuildingSlot.Flags` und hängt am Haus selbst (`RAGS` in `building-points.ts`), nachts brennt darunter eine Kerze. `Carry` kennt nach den Waren noch die gefaltete Decke, `CairnSlot.Look` nach den drei Steinhügeln noch den mit der Decke.
- `glow.ts` sammelt in jedem Bild neu ein, was leuchtet: Brände, Pech, Fackeln, Grablichter, der Schlund des Wurms. Nachts hellt es damit auch die Lichtkarte auf.
- Was für eine Begegnung am Weg steht, ist eine Tabelle in `tales.ts`: Bild, Krähen, Fliegen, Lichter, Rauch, Figuren und ob es diesseits der Straße steht. Eine zweite sagt zu jedem Ausgang, was davon stehen bleibt (`REMAINS`). Was niedrig ist, steht vor dem Tier, sonst verdeckte es der liegende Leib. `wayside.ts` spielt sie und zeigt, wie sie ausgegangen ist.

### Die schlafende Stadt

In The Fallen City sagt das Bild ohne eine Zahl, wie viel die Schlafenden gehört haben und von wem.

- **Die Straße** (`life/street.ts`): Wo Häuser und Bögen stehen, sagt die Simulation (`lands/street.rs`, Tabelle `Fronts` im Bildpuffer). Sie füllt die Lücken zwischen Fundstellen, Ringer und Begegnungen, und aus denselben Türen kommen die Hushed. Gespeichert wird nichts davon, es folgt aus dem, was sonst am Weg steht. Ein neues Haus braucht sein Bild und eine Zeile in `HOUSES`, in der Simulation den Abstand der Tür in `HOUSE_DOORS`. Aus drei Bildern werden neun Häuser (`life/coats.ts`): Läden, Türen, Markisen und Kuppeln gibt es in drei verblichenen Farben derselben Palette, und nie stehen zwei gleiche im selben Bild. Dieselbe Stelle setzt alle, die an den Fenstern sitzen, einen Ton tiefer in den Schatten, damit man sie nicht mit denen auf der Straße verwechselt.
- **Was man abliest**, wenn `Head.Stir` steigt: Die Lampe hinter dem Laden geht aus, Tauben fliegen auf, eine nach der anderen (`life/pigeons.ts`), ab 400 öffnen sich die Läden einen Spalt, ab 700 ganz, und Staub rieselt von den Simsen. Jedes Haus ist ein wenig anders empfindlich. Wird es still, geht alles denselben Weg zurück. `Stir` ist −1, wo niemand zuhört. In einer leeren Stadt stehen die Läden offen, und die Tauben kommen zurück.
- **Lärm sieht man** (`life/noises.ts`): Von allem Lauten gehen Ringe aus, je lauter, desto weiter, aber nur, wo jemand zuhört. Neuer Lärm ist eine Zeile in `LOOKS` und ein Aufruf von `noises.make` an der Stelle, wo er entsteht. Sie liegen in der Schicht `shine`, damit man sie auch unter dem roten Mond sieht. Eine Glocke (`noises.toll`) schickt Ringe durchs ganze Bild. Gezeichnet wird davon nur das schmale Band am Rand der Scheibe.
- **Der angehaltene Atem** (`light/breath.ts`): Solange alle stehen und sich festhalten (`Head.Breath`), bleibt die Welt stehen. `scene.breath.slows(ms)` sagt, wie viel Zeit für Wind, Rauch, Staub, Wolken und Laternen noch vergeht; welche Teile des Lebens dazugehören, steht in `HOLD_STILL` in `life/index.ts`. Die Ränder werden dunkel (`BREATH` in `gloom.ts`). Nur die Hushed gehen weiter.
- **Die Hushed** kommen aus dem Dunkel einer Tür und verschwinden wieder darin (`indoors` in `foe-looks.ts`). Geht jemand heim, öffnet sich sein Haus noch einmal für ihn. Wo keine Tür ist, stehen sie von der Straße auf. Was der Ringer trägt, steht dort unter `bell`: seine Lampe, die Momente, in denen die Glocke schlägt oder aufsetzt, und wie lange jedes Bild seines Aufwachens steht. Er schläft jenseits der Straße. Einmal geweckt, tritt er vor die Beine des Tiers (`far: 'asleep'`) und ist nie mehr verdeckt.
- **Die Schlafwandler** (`war/candles.ts`) tragen eine brennende Kerze, und über ihnen hängt dieselbe Blase wie über unseren Zelten bei Nacht. Beides zusammen heißt: Er tut nichts. Wacht er auf, geht die Kerze aus, er schreit, und der rote Rand erscheint. Der Leuchter ist aus dem Bild des zweiten Hushed geschnitten, das Licht macht der Code.
- **Am Tor** endet die Stadt (`war/threshold.ts`): Sucht uns noch jemand, wenn wir hindurchgehen, kommen sieben von ihnen bis an die Schwelle, zünden Kerzen an und sehen uns nach. Das ist wie der Zug nur ein Bild, die Simulation weiß davon nichts.
- **Nach der Entscheidung:** `FALLS` in `tales.ts` nennt Stücke eines Bildes, die herunterkommen, zum Beispiel die Glocke. Läutet man, zieht die ganze Stadt in Zweierreihen an uns vorbei nach Norden (`procession.ts`).

### Die Dune Sea

Hier sagt das Bild ohne eine Zahl, wo Schatten ist, wie heiß es ist und was im Sand liegt.

- **Der Schatten** (`light/shade.ts`) ist ein einziger Shader an drei Stellen: auf der Straße, in der Luft unter den Rippen und über dem Bild des Tiers. Dort färbt er mit der Mischart `on-top.ts` nur, was schon gemalt ist, also Fell, Häuser und Leute. Zwischen den Rippen fallen Streifen aus Sonne hindurch, sie wandern mit dem Weg und mit der Uhrzeit. Wo er steht, liest er aus den Marken des Bildpuffers. `at(x, h)` sagt, wie tief etwas im Schatten steht, `covers` dasselbe ohne die Streifen, und `tint` ist die Farbe für alle, die ein eigenes Bild sind (Beine, Leute auf der Straße). Wer sonst Schatten wirft, meldet sich in `other`: das Schiff, solange wir neben ihm warten. Nur was im Bild ist, wird gezeichnet, nie ein Vollbild.
- **Das Gewölbe** (`life/ribs.ts`) besteht aus vier Bögen derselben Klasse, die auch die Bögen der Ruinen zeichnet (`life/arch.ts`). Rippen und Wirbel gibt es in zwei Fassungen, die sich abwechseln, und das nächste Gewölbe beginnt mit der anderen.
- **Die Lichtkante:** Rechts endet der Schatten in einem weißen Strich, der sich nach oben neigt. Geht das Tier hinaus, läuft er vom Kopf zum Schwanz. `life/daybreak.ts` schüttelt dabei Sand von den Planken und lässt danach die Welt einen Augenblick stillstehen (`breath.lull`), wenn es The Dry erwischt hat.
- **Der Morgen** (`light/first-light.ts`) kommt in der Wüste nicht nach und nach. Bis zuletzt bleibt es dunkel, dann läuft dieselbe Kante über Dünen und Stadt zugleich, genau dort, wo die Simulation sie meldet (`Head.Dawn`). Sie steht in `light/moonlight.ts`, also in der Lichtkarte, und kostet kein weiteres Bild.
- **Hitze** (`Head.Heat`, im Bild `shade.heat` und `shade.swelter`): Die fernen Ebenen flimmern in Zeilen (`swims` in `land/veil.ts`), vor ihnen liegt mehr Luft, das Tier hechelt und lässt den Kopf hängen (`#pant` in `beast/temper.ts`). Die Leute binden sich nacheinander Tücher um: `life/scarves.ts` macht aus dem Haar ihrer Bilder Leinen, neue Bilder braucht es nicht. Wer nichts zu tun hat, stellt sich in den Schatten des nächsten Hauses (`life/nooks.ts`).
- **Wer umfällt,** wird von zweien getragen (`Act::Carry` in `wounds.rs`). Das Bild legt ihn auf eine Stange, sobald sich jemand bewegt, der liegt.
- **The Dry** haben in `FOE_LOOKS` einen Eintrag `sand`: das Bild ihres Hügels, wo ihre Augen sitzen und wie schnell sie zerfallen. Hügel rühren sich ab und zu, und immerzu, solange das Tier daneben steht. Nachts sieht man weit weg nur die Augen (`war/eyes.ts`). Wen die Sonne erwischt, von dem bleibt ein Häufchen mit einem Tuch darauf (`war/heaps.ts`).
- **Luftspiegelungen** (`life/mirage.ts`) sind das Bild der Fundstelle, das zittert, auf Wasser steht und darüber noch einmal auf dem Kopf hängt. Verschwindet die Stelle aus dem Bildpuffer, löst es sich auf. Das Gegenstück ist das Wrack, das ein Sandsturm freilegt: Es ist echt und kommt aus dem Sand herauf (`bare` in `life/sites.ts`).
- **Die Wegtafel** am Eingang ist `board` in `land/lands.ts`. Eine andere Landschaft braucht dafür nur ihr Bild.
- **Was aus den Orten wird,** steht wie immer in `tales.ts`: `REMAINS` kennt dafür auch „goes on“, „along“ und „sand“, eine Figur kann mit `joins` dazukommen und mit `then` etwas anderes tun. Segel, die sich füllen, sind Stücke des Bildes, die sich biegen (`war/sails.ts`), den umgedrehten Schlitten zieht das Tier an einem Seil (`war/tow.ts`).

### Der Sporewood

Das Gefährliche wächst auf unserer eigenen Stadt und sieht nett aus.

- **Kappen** (`life/grove.ts`) sitzen an einem festen Punkt je Dach und Ausbaustufe, `CAPS` in `life/building-points.ts`. Die Simulation meldet Stufe und Alter (`BuildingSlot.Cap`), das Bild wächst dazwischen weiter. Rot zittert sie, dann platzt sie als Wolke. Nachts leuchten Kappen und alle, die blühen, ein wenig von selbst.
- **Wer blüht,** trägt kleine Blüten im Haar (`#crown` in `life/people.ts`) und steht ab und zu still und lauscht.
- **Am Rand** gehen zwischen den Stielen Lampen an, solange der Wald ruft (`Head.EdgeCalls`). Wer bleibt, winkt, und hinter ihm geht seine eigene an.
- **The Hosts** haben in `FOE_LOOKS` nur ihre Bilder und Handlungen (`hum`, `embrace`). Was sie tun, sagt die Simulation.

### Das Shallow Sea

Das Wasser liegt vor den Beinen des Tiers, und wie hoch es steht, ist die ganze Auskunft.

- **Das Wasser** (`light/water.ts`) ist ein einziger Shader zwischen dem Tier und allem, was im Wasser steht. Er liest die Reihen aus einem Bild (`tide.wave`), spiegelt darin das Bild, das vom Tier samt Stadt ohnehin für Schatten und Licht gemalt wird, und setzt Schaum an Fell, Beine und Wellenkämme. `level` ist seine Höhe über der Straße: am Ufer 5 Reihen, unterwegs 26, in einer Tiefe 126 und mehr, wenn wir zu schwer sind. Er rechnet sie aus den Marken des Bildpuffers. An den Grenzen läuft es als Dünung aus, und vor dem letzten Tor ist die Grenze das Tor (`landEnds` in `land/border.ts`).
- **Wer dort etwas zeichnet,** fragt `water.wet(x)`, ob da Wasser ist, und `water.surface(x)`, wie hoch es dort gerade steht, Wellen eingerechnet (`still`: ohne Schaukeln, für alles, was auf dem Grund steht). `water.wading` ist die Schicht für alle, die hinter der Oberfläche stehen: Schwimmer und Stelzen.
- **Rotes Meer:** Mit dem Tier wird auch das Wasser rot (`uRed`), unter dem roten Mond ganz.
- **Lampen aus:** Schwimmt etwas sehr Großes unter uns durch und wir löschen das Licht, gehen die Lampen von außen nach innen aus und danach wieder an (`#hushed` in `life/lanterns.ts`). Vom Taucher in der versunkenen Stadt steigen Blasen auf (`#dive` in `war/wayside.ts`).
- **Wellen:** Die große kommt dem Schritt voraus, den `Head.Wave` nennt, und ist genau dann da. Ein Stomp schickt zwei Ringe los (`water.stomp`). Höchstens zwei Kämme zugleich.
- **Das Tier** hebt in der Tiefe den Kopf (`AFLOAT` in `beast/beast.ts`), seine Hufe treten langsamer.
- **Was das Meer nimmt und gibt** (`life/tides.ts`): der Pfahl vor jeder Tiefe, dessen roter Ring so hoch hängt, wie uns das Wasser käme (`MarkSlot.Over`), Vorräte und Wimpel, die nach einer Welle davontreiben, und der gute Stuhl am Feuer (`Head.Chair`).
- **Boote und Schwimmer** sind keine eigenen Figuren: `#float` in `life/people.ts` setzt dieselben Leute in ein Boot oder bis zu den Schultern ins Wasser. Fundstellen und Treibgut heben und senken sich mit der Oberfläche.
- **Staub gibt es dort nicht:** `Particles.spray` wirft stattdessen Wasser auf, Trümmer und Federn schwimmen (`floats`), alles andere versinkt. Blut verteilt sich als Wolke und verblasst (`#cloud` in `red/blood.ts`), Pfeile gehen unter, und das Straßenfeuer brennt auf treibendem Holz.
- **The Herons** haben in `FOE_LOOKS` `stilts`: Sie stehen in `water.wading`, ihre Bilder sind höher als die Stadt, und umfallen (`topple`) ist ein eigenes Bild mit eigenem Wasser. Nachts leuchtet unter jedem Umhang eine Laterne (`lantern`).

### Etwas dazustellen

Was fehlt, sagt die Typprüfung oder ein Test. In dieser Reihenfolge geht es am schnellsten:

- **Landschaft:** `Biome` in der Simulation und `npm run wasm` · `land('<name>', …)` im Manifest und in `ALL_SPRITES` · Eintrag in `LANDS`, auch ihre Nacht · Haine `grove-<name>-0` und `-1` unter `sites`, oder der Name in `WITHOUT_WOOD` in `tests/unit/assets.test.ts` · ein Icon mit dem Namen der Landschaft · Name in `i18n/en.ts` · ihre Farben als Liste `<name>` in `tests/fixtures/palettes.json`.
- **Gegner:** `FoeKind` · Bilder unter `foes` im Manifest · Eintrag in `FOE_LOOKS` · ein Icon mit seinem Namen · Texte in `i18n/en.ts`. Eine neue Handlung braucht eine Marke im Bild oder einen Ersatz in `acts`, sonst zeigt er, wie er sich fortbewegt (`usual`).
- **Fundstelle in einer Landschaft:** `<art>-<landschaft>-0` und `-1` unter `sites` im Manifest, mehr nicht. Eine neue Art (`SiteKind`) braucht `<art>-0` und `-1` für alle.
- **Icon:** auf einen neuen Bogen, die alten bleiben, wie sie sind: `ui/icons-lands` für Landschaften, Wetter, Tageszeit und Krankheiten, `ui/icons-foes` für Gegner. Ein Bogen ist ein Eintrag in `iconSheets` im Manifest. Oberfläche und Welt finden ein Icon über seinen Namen (`sheetOf`), und kein Name darf auf zwei Bögen stehen.
- **Ereignis, Begegnung:** Texte, `LOOKS` in `ui/play/messages.ts` (`null`, wenn es anderswo zu sehen ist), `SCENERY` und `REMAINS` in `world/war/tales.ts`. Ohne Mahnung bleiben, weil sie Ausnahmen aufzählen: wohin ein Klick auf eine Meldung führt (`subjectOf`), was die Zeit bremst (`BEGINS` in `caution.ts`) und was auf der Schlussseite noch einmal erzählt wird (`GREAT` in `en.ts`).

## Oberfläche

- React liest einen Store, der fünfmal je Sekunde aktualisiert wird. Nichts in React läuft je Bild.
- Auswahl, Baumodus und Zoom liegen in `web/src/game/view-state.ts`, damit Welt und Oberfläche sie teilen.

## Spielstände

Die Simulation schreibt und liest den Text `{ format, version, beastName, tick, hash, state }`. Laden prüft `format` und `version` und hebt ältere Versionen schrittweise an (`crates/sim/src/save.rs`). Ändert sich die Form des Zustands, steigt `SAVE_VERSION`, `upgrade` bekommt einen Schritt und `tests/fixtures/old` einen echten Stand der neuen Version. Ein Test verlangt das. `cargo run -p colossus-cli -- renew <Datei>` schreibt einen alten Stand so, wie ihn das Spiel heute schreibt.

`web/src/save` legt den Text in IndexedDB ab. Was die Liste zeigt (Name, Zeit, Tier, Wegstück, Leute), steht getrennt vom Text daneben, damit sie nichts laden muss. Fehler kommen als Kürzel zurück (`unreadable`, `too_new`, `missing`, `storage_full`, `storage_blocked`, `apart`), die Oberfläche hat für jedes einen Satz.

- **Von selbst** wird jede Minute gespeichert, in der etwas passiert, außerdem beim Verstecken oder Schließen der Seite und bevor eine andere Partie übernimmt. Jede Reise hat dafür ihren eigenen Platz, die letzten fünf bleiben, verlorene gehen zuerst, nur nicht die, die zuletzt zu Ende ging. Dazu kommt der Anfang der letzten zwei Wegstücke. Geht es schief, steht das unter den Sorgen, bis es wieder klappt, und nach dem Verlassen der Reise auf dem Startbildschirm.
- **Nichts wird überschrieben, was weiter ist.** Lädt man einen älteren Stand, bekommt die Reise einen eigenen Platz, und was schon erreicht war, bleibt in der Liste. Geladen wird immer genau, was in der Zeile steht: `load` liest sie zuerst und sichert erst dann die laufende Reise, und wenn das dieselbe Zeile wäre, in eine neue. Wohin man zurückging, bleibt stehen, solange eine der Reisen bleibt, die von dort weitergingen, und zählt nicht zu den fünf. Spielen zwei Tabs dieselbe Reise, sagt ein `BroadcastChannel`, wer gespeichert hat. Der andere Tab sichert sich ab da getrennt und sagt das einmal (`apart`).
- **Benannte Stände** bleiben, bis man sie löscht. Export und Import als `<Name>.colossus.json`; der Dateiname wird beim Import zum Namen.

## Tests

- `tests/unit`: Vitest in Node, mit dem echten wasm-Paket. Prüft Spielstände aller Versionen, Zeitschritte, Texte, die Gleichheit mit der nativen Simulation und die Bilder.
- `tests/unit/assets.test.ts` liest jedes Bild Pixel für Pixel: Passt es zur Liste, hat es nur Farben seiner Palette (`tests/fixtures/palettes.json`) und nichts halb Durchsichtiges, hat keine Ebene ein Loch, wo man hindurchsähe, und passt aneinander, was sich waagrecht wiederholt? Ob eins fehlt und ob jedes benutzt wird, ist nur in `npm run check` ein Fehler (`STRICT_ASSETS=1`), sonst eine Meldung, damit Code und Bilder getrennt entstehen können.
- `tests/unit/picture.test.ts` lässt die ganze Welt ohne Browser laufen (`tests/support/screen.ts`): Alles wird berechnet wie im Spiel, nur nichts gemalt. Jede Gebäudeart wird mit Leuten darin abgerissen, verbrannt und abgeschüttelt, und kein Teil des Bildes darf dabei scheitern. Ebenso zeichnet `foes.test.ts` jeden Gegner in jeder Handlung, am Tag und unter dem roten Mond, `encounters.test.ts` jede Begegnung, `street.test.ts` die schlafende Stadt von still bis leer, und `stand-ins.test.ts` spielt, während Bilder fehlen. `stage` (`tests/support/stage.ts`) stellt genau die Gegner und Häuser ins Bild, um die es geht, und `screen.find` sagt, was davon in welcher Schicht zu sehen ist.
- `tests/e2e`: Playwright im installierten Chrome auf der echten Grafikkarte, drei Tests nebeneinander. Bedient das Spiel wie ein Mensch, über Rollen und sichtbare Texte. Jede Fehlermeldung in der Konsole lässt den Test scheitern.
- **Szenen** (`tests/support/scenes.ts`): Ein Test, der einen Angriff oder eine Ankunft braucht, sucht sich den Moment in den Partien aus `colossus trace`, geht ein paar Sekunden zurück, speichert dort und prüft, dass er auch ohne Spieler eintritt. So passen die Szenen immer zu den aktuellen Regeln, und niemand muss Dateien pflegen.
- `tests/fixtures`: volle Städte aus echten Partien, für die Messung: gemütlich unterwegs, kurz vor dem Schütteln, im Gefecht, vor dem Wurm, auf dem roten Weg. Neu erzeugen: `cargo run --release -p colossus-cli -- fixture full-town > tests/fixtures/full-town.colossus.json`, ebenso `shaking`, `battle`, `wyrm`, `red`.

## Messung

`npm run measure` lädt diese Stände, dazu einen nahen Frost, eine brennende Straße, einen Angriff auf den roten Koloss und die erwachende Fallen City, die es sich selbst sucht, über die Oberfläche in den fertigen Build und misst je 20 Sekunden Bildabstände und Rechenzeit bei 1920×1080, `-- --headed` auf dem echten Bildschirm. Ein Bild gilt als verspätet, wenn das vorige länger als 25 ms stand. Davor und danach misst das Skript, wie beschäftigt Prozessor und Grafikkarte ohne das Spiel sind, und gibt über 15 % kein Urteil ab. Die Grafikkarte zählt mehr: Ein paar andere Browserfenster lasten sie aus, ohne dass man es der Prozessorlast ansieht, und dann lädt auch das Spiel sehr langsam. Ihre Auslastung verraten nur AMD-Karten unter Linux.

## Befehle

| | |
| --- | --- |
| `npm start` | installiert, was fehlt, baut, startet und öffnet das Spiel |
| `npm run dev` | Entwicklungsserver |
| `npm run wasm` | nur die Simulation neu bauen |
| `npm run check` | Formatierung, Lints, alle Tests (`-- --quick` ohne Browser) |
| `npm run measure` | Bildrate in neun Szenen |
| `npm run play -- help` | das laufende Spiel mit echter Maus und Tastatur steuern (`scripts/play.ts`) |
| `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md` | tausend Bot-Partien und Bericht (weitere Befehle in `simulation.md`, Abstimmung) |

Was auf `main` landet, prüft und veröffentlicht GitHub von selbst (`.github/workflows/pages.yml`). Die Seite liegt unter einer Unteradresse, deshalb sind alle Adressen im Bau relativ (`base: './'`).
