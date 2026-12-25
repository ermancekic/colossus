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
| oben Mitte | Wegband mit Fundstellen (anklickbar), Begegnung, Gabelung, Frost, Wimpel, Ziel, darunter der Vorsprung vor dem Frost und das Wegstück in Worten | 460 × 46 |
| oben links | Koloss: Gesicht, Name, Laune mit den zwei stärksten Gründen, drei gleich lange Werte, wie rot er ist (erst ab dem ersten Blut) | 190 × 142 |
| darunter, eine Spalte | Füttern, Kraulen, Festhalten, mit Altar die drei Taten mit Wartezeit, dann der Wunsch, bis zu drei Sorgen und darunter die letzten Meldungen, die neueste zuerst. Sie endet über der Straße. Was nicht mehr hineinpasst, fehlt ganz | 198 × 420 |
| oben rechts | Vorräte mit Trend, Lagerplatz, Leute, Betten, Leute ohne Posten („4 builders“, denn „free“ las sich, als könnte man sie hinunterschicken) | 176 × 84 |
| darunter | Auswahl: Gebäude, Bewohner, Fundstelle, Koloss, Vorräte, Leute. Nur solange etwas offen ist | bis zur unteren Leiste |
| ebenda, statt der Auswahl | Begegnung und ihr Ausgang: im freien Himmel neben der Stadt, sodass Decks, Kopf und alles am Weg zu sehen bleiben | 420 × 240 |
| unten rechts | Zeit: Pause, 1×, 2×, 3×, Menü, Dauer der Reise | 154 × 52 |
| links daneben | Balance und Last, Tempo des Tiers, Horn. Im Kampf stehen links die vier Schläge und „To arms!“, dann Balance und Last in klein. Tempo und Zeit bleiben dabei auf den Pixel an ihrem Ort | 640 × 52 |
| unten links | Bauen | 72 × 34 |
| über der unteren Leiste | Gebäudekarten, nur offen: links die Reiter „To live“ und „To fight“, dann die Karten, für sich der Blutaltar, rechts die Worte zur Karte unter der Maus. So breit wie der Bildschirm, nichts darin rückt je zur Seite. Beim Setzen schrumpfen sie auf eine Zeile, damit der Rücken frei ist | 952 × 118 |
| unter dem Wegband | der eine Platz für etwas Großes, siehe unten | 480 × 170 |

Unter 930 Pixeln Breite stehen die Worte über den Gebäudekarten statt daneben. Unter 800×430 Oberflächenpixeln (etwa 1366×768) wird das Band kürzer, die Schläge verlieren ihren Namen, die Gebäudekarten liegen an der Stelle der unteren Leiste, und es erscheinen weniger Sorgen. Ist neben der Stadt kein Platz für eine Begegnung (unter 950 Pixeln Breite oder 520 Pixeln Höhe, also auch bei 2560×1440 und in einem Browserfenster mit Leisten auf 1920×1080), liegen Begegnung, Gabelung, Ausgang und Tipps als breiter, flacher Streifen über der unteren Leiste. Forderung und Schütteln stehen dort, sobald Feinde zwischen den Häusern sind, in einer Zeile. Das Bild steigt dabei sanft (`view.lift`), sodass Stadt, Rücken und Gesicht des Tiers darüber zu sehen sind. Schildchen über so einem Streifen halten die linke Spalte frei, damit wenigstens die dringendste Sorge zu lesen bleibt. Unter 800×430 beginnen die Dächer gleich unter dem Band: Große Worte sind dort eine fette Zeile, erst der Titel, dann was er bedeutet (lange Sätze brauchen zwei), Schildchen ohne Eile warten solange, und die Zeile des Kampfes nennt nur, wer oben ist und wer klettert. Unter 380 Pixeln Höhe (1280×720) nennt das Tier nur noch einen Grund seiner Laune, und sobald es rot ist, stehen die drei Werte ohne Namen da: So bleiben Füttern, Kraulen und Festhalten auch über einer Begegnung mit vier Antworten frei.

## Der eine Platz

Es steht immer nur **eine** große Karte im Bild, die Geschichten rechts neben der Stadt, alles andere unter dem Wegband. Wer sie bekommt, entscheidet allein `web/src/ui/play/slot.ts`, in dieser Reihenfolge:

1. Das Tier verlangt ein Leben, 2. es sträubt sich, 3. ein Angriff, Hunde oder der Wurm sind angekündigt, 4. eine offene Begegnung, 5. die Gabelung, 6. was aus einer Begegnung wurde, 7. ein Tipp.

- Wer verliert, wird ein **Schildchen** unter der Karte: Name und Restzeit, Dringendes mit pulsierendem Rahmen. Eine offene Begegnung heißt dort „The Warm Shrine: decide“ mit blinkender Zeit, eine vergangene „The Warm Shrine what came of it“, und der Tipp sagt, dass sie auf Ruhe wartet. Ein Klick holt ihn nach vorn, bis etwas Dringenderes kommt.
- Was läuft, aber nichts fragt, ist eine **schmale Zeile** direkt unter dem Band: der Kampf („2 up here, 1 climbing, 5 below“, erst wenn die Ersten da sind oder beißen können: bis dahin spricht ihre Karte für sie), der Wurm mit seiner Stärke, die Arbeit an einer Begegnung („Stop in 0:14“, danach der Balken). So lässt sich mitten im Kampf ein Weg oder eine Antwort wählen. Der Platz dieser Zeile ist von der Ansage bis zum Ende frei gehalten (`roomForFight`): Die Karte darunter rückt nie unter der Maus weg.
- Kommt eine Begegnung, ein Angriff oder eine Forderung, klappen die Gebäudekarten zu. Wer gerade setzt, setzt in Ruhe zu Ende, so lange warten Begegnung, Gabelung und Ausgang als Schildchen.
- Begegnung und Auswahl teilen sich den rechten Rand: Kommt eine Begegnung, geht die Auswahl zu. Wer danach ein Haus öffnet, sieht das Haus, und die Begegnung wartet als Schildchen, ohne dass etwas anderes für sie einspringt.
- Der Ausgang wartet, bis keine Gefahr mehr da ist. Stirbt oder geht inzwischen das Kalb, von dem er erzählt, verfällt er. Sein Kern steht sofort in den Meldungen. Er sagt, ob das Wagnis gelang, und zeigt mit denselben Zeichen wie die Antworten, was gewonnen und verloren wurde. Ein Klick irgendwohin auf die Karte schließt sie.
- Karten, Meldungen und große Worte zählen nur, solange das Spiel läuft (`web/src/game/countdown.ts`).
- Kein Bauteil legt sich absolut über einen anderen: Band, Zeilen, Karte, Schildchen und große Worte stehen in einer Spalte.

**Große Worte im Himmel** (`sky.ts`) sagen eine neue Landschaft an, den Aufbruch aus dem warmen Tal („Spring is gone.“), eine neue Stufe Rot, ein vom Tier genommenes Leben, den Tod des Wurms, die Antwort der Giganten und das Ende eines Angriffs mit den Namen unserer Toten. Tod und Begräbnis bekommen eine kleine, stille Zeile, auch der Tod des Kalbs. Alles steht in einer Schlange, nichts überschreibt etwas anderes. Eine neue Stufe Rot wartet auf Frieden, eine Landschaft verfällt nach einigen Sekunden.

## Bausteine

- **Größe:** `.surface` trägt CSS `zoom`. Darin ist ein CSS-Pixel ein Oberflächenpixel, alle Maße sind ganze Zahlen. `web/src/ui/scale.ts` wählt den Faktor: 2 bei 1080p, 3 bei 1440p, 4 bei 2160p. Passt nicht einmal die enge Anordnung (600×320), gilt Faktor 1, also unter etwa 1200×640 Bildschirmpixeln. Ist auch dafür kein Platz, bittet ein Schild um ein größeres Fenster, und das Spiel wartet.
- **Bilder:** `web/src/ui/art.ts` legt die Bilder der Oberfläche, die Gebäude, die Leute und die Szenen als CSS-Variable ab: `--art-<Datei>-<Tag>`, zum Beispiel `--art-ui-button-hover`. Rahmen sind Neunteiler über `border-image`, die in den Innenabstand hineinragen. Ihre Bilder und Schnitte stehen als `--frame-…` und `--cut-…` in `base.css`, mit Bilddichte und in Prozent: Mit einfachen Bildern und Pixelzahlen zerschneidet Firefox sie falsch. Wer ein Rahmenbild gegen eins anderer Größe tauscht, tauscht den Schnitt mit. Unter jedem liegt seine Grundfarbe (`--fill`), damit bei 125 und 150 % keine Fuge die Landschaft zeigt. Die Oberfläche hat eine eigene Ebene (`will-change`), sonst färbt der Browser die Ränder der Buchstaben ein. Fehlt ein Bild, steht dort eine einfarbige Fläche.
- **Daten:** Bauteile lesen mit `useHud(auswahl)` nur den Teil der Zusammenfassung, den sie zeigen, und werden nur neu gezeichnet, wenn er sich ändert. Läufer und Bilder bewegt CSS.
- **Befehle:** `act(befehl)` schickt einen Befehl und sagt in den Meldungen, warum er abgelehnt wurde. Was etwas kostet, ob es passt und was es bewirkt, kommt immer aus der Simulation.
- **Texte:** Alle Wörter stehen auf Englisch in `web/src/i18n/en.ts`, die Begegnungen in `tales.ts`. Bauteile holen sie mit `import { t }`. Fehlt ein Text für ein Ereignis, eine Ablehnung oder eine Sorge, schlägt die Typprüfung fehl. Ton: ein Erzähler am Feuer, grimmig, warm, knapp. Im Gefecht nur das Nötigste.

## Schrift

**Ark Pixel 12px** (OFL) von TakWolf, verglichen mit Pixelify Sans, Jersey 10 und 15, VT323 und Departure Mono. Sie hat klare Ziffern, läuft schmal genug für kleine Knöpfe und sitzt bei 12 und 24 Pixeln genau im Raster. Pixelify Sans verwechselt 2 und S, Jersey ist im Raster zu groß, die anderen sind feste Breite.

Im Repo liegt ein Auszug mit lateinischen Zeichen als „Colossus Pixel“, zusammen 10 kB. Geändert sind ein schmaleres Leerzeichen, eine 0 ohne Strich und das Minuszeichen. Der fette Schnitt ist aus dem normalen abgeleitet: jeder Punkt einmal nach rechts verdoppelt, enge Stellen vorher geweitet.

## Verhalten

- Balance, Laune und Vorräte sind ohne Klick lesbar. Farbe ist nie der einzige Hinweis: Form, Zeichen oder Wort kommen dazu.
- **Vorräte:** Die Änderung steht direkt hinter ihrer Zahl. Nahrung wird golden, wenn sie knapp ist, und rot bei 0, dann ruht auch „Feed“. Jedes Zeichen erklärt sich beim Draufzeigen.
- Beim Setzen eines Gebäudes zeigt die Balance-Anzeige beide Zeiger und „5% back → 3% back“, die Last ebenso. Kostet das Gewicht Kraft, steht der Preis daneben: „The beast tires 45% faster (now 39%).“ Gesperrte Plätze nennen den Grund, Posten für den Kampf sagen, wie viel vom Rücken sie erreichen. Passt etwas nirgends mehr hin, sagt die Karte das und was hilft; was nur auf dem Rücken stehen kann, bekommt nie den Rat, ein High Deck zu bauen.
- **Last:** Voll ist der Balken bei dem, was das Tier gern trägt. Er ist grün, solange die Last nichts kostet, golden, sobald das Tier unter ihr schneller ermüdet, orange über 90 % und rot, wenn sie zu groß ist (`toneOfLoad`). Dann leidet auch die Laune, und die Warnung kommt: überall dieselbe Grenze. Im Kampf steht dasselbe in der Farbe der Zahl und im Tipp. Ein schwaches Tier trägt weniger. Dieser Teil fehlt am Ende des Balkens, und der Tipp nennt die Zahl.
- **Laune** (`mood.ts`): Wort, Balken, Gesicht und Gründe kommen aus einer Quelle und sagen dasselbe. Zwischen 40 und 60 % heißt sie „Calm“. Unter 60 % steht zuerst, was gegen uns spricht, und wenn da nichts ist, was dem Tier fehlt („would like a scratch“). Ein Groll nennt seinen Anlass. Ist es zornig, heißt es immer „Angry“, derselbe Balken zeigt den Zorn, und zuerst steht, was es zornig gemacht hat (`BeastHud::offence`), auch wenn das vorbei ist: „was struck by our enemies“. Freundliches kommt erst danach. Die schlechteste Laune ohne Zorn heißt „Miserable“. Gesicht auf der Karte und in der Welt sagen dasselbe: Getrieben, an Ketten oder vor dem Wurm fletscht es die Zähne („Goaded“, „Fighting“), und solange jemand zum Altar geht, die Stadt brennt oder Feinde an seinen Beinen sind, lächelt und schläft es nicht.
- **Fundstellen** (`prospect.ts`): Eine Marke unterscheidet sich in der Form: Fahne = eine Gruppe soll hin, Strickleiter = in Reichweite, matt = noch zu weit, gesprungen = vorbei. Karte und Tipp sagen genau einen Satz: wann die Gruppe hinuntergeht oder warum niemand geht („We are too fast for anybody to climb down“, „Tamsin and Rafe sleep, Finch eats.“). Sind alle Sammler verhindert, während andere ohne Posten sind, nennt die Karte auch den Ausweg: noch ein Rope Lift. Rot und mit Warnzeichen steht er nur da, wenn etwas zu tun ist: „They are bringing a load home.“ ist keines, ebenso ein Ort, an dem gerade jemand war. Reisende warten auf ein Zelt im Bau: „They wait for the Tent, 0:08.“
- **Leute:** Wer verwundet ist oder hungert, steht oben. Posten ohne jemanden sagen, was deshalb nicht geschieht („Scouts 0/1: nobody is on the lookout“), ein Klick auf das Plus schickt eine freie Hand. Baustellen nennen, wer baut, und „Send hands“ ruft jemanden von seinem Posten dazu.
- Ein Tipp hat nur dann eine fette Zeile, wenn sie eine Überschrift ist. Er liegt nie auf dem, was darunter noch zur Wahl steht: neben dem Feld rechts, über den Antworten. Was sich rollen lässt, zeigt unten einen Pfeil, bis das Ende erreicht ist.
- Jede Sorge sagt beim Draufzeigen, was hilft, die dringenden sagen es gleich. Liegt das Tier erschöpft da, zählt die Sorge die Zeit, bis es aufsteht, und nennt, was sie gerade kürzt; „Feed“ und „Scratch“ leuchten, sobald sie wieder wirken. Solange es liegt, rät nichts zu Rast, Schritt oder Schlag, und ein verpasster Ort ist „Out of reach“. Ein kaputter Seilaufzug wird geflickt, nicht neu gebaut: Die Sorge unterscheidet beides, ein Klick öffnet ihn.
- Ein Klick auf „foes among the houses“ zieht zwei Sekunden lang einen goldenen Ring um einen von ihnen (`view.hint`), der nächste Klick um den nächsten.
- Ein **Wunsch** lässt den Knopf leuchten, der ihn erfüllt: Füttern, Kraulen, Rast, langsamer Schritt oder Horn. Das Horn geht dann auch, wenn niemand unten ist.
- Meldungen derselben Art, die kurz nacheinander kommen, werden eine: „Wren, Hob, and Nell climb up and stay.“ Aus mehr als zwei Arten von Gebäuden wird eine Zahl mit dem schmerzlichsten: „Damaged: 9 buildings, Drum Tower among them.“ Unwichtiges (Wunsch erfüllt, ausgebessert) macht Platz und schweigt in Gefahr. Keine Meldung wiederholt eine Sorge, die gerade dasteht. Die Sorge um den Frost wird nie verdrängt. Eine Ablehnung verschwindet, sobald ihr Grund vorbei ist.
- **In Gefahr** stehen dort höchstens drei Zeilen (`digestOf`), denn dahinter brennt die Stadt: die roten Sorgen, dazu Frost und Kette, dann rote Meldungen und was aus dem letzten Befehl wurde (eine Ablehnung, der Ausgang eines Schüttelns), jede in einer Zeile. Der ganze Satz und der Rat stehen im Tipp der Zeile.
- **Der rote Weg:** Jede Tat nennt am Altar und an ihrem Knopf, was sie bringt und kostet. Ein Leben zu geben geht nie mit einem Klick: wählen, wer und wofür, dann drei Sekunden vor einem Namen und einem Satz darüber, was dieser Mensch gerade tut. Der Satz kommt nicht zweimal vor, bis alle einmal gefallen sind (`toldLooks`). Der Knopf, der ihn verschont, ist sofort da. Verlangt das Tier ein Leben, läuft die Frist gut sichtbar. Fällt der Altar, sagt das eine Meldung für sich und die Forderung selbst: „The altar is gone. It will choose for itself.“ Ist er nur beschädigt, sagt sie das, und die drei Knöpfe bleiben stehen, ruhen und nennen den Grund.
- **Angriff:** Karte mit Art, Zahl, Richtung und Zeit und dem Einen, was jetzt hilft, mit Taste. Der Rat folgt dem Stand: erst „Call to arms (M)“, unter Waffen „Shake them off (G)“, sonst keiner. Die Schläge zeigen Taste, Wartezeit und wie viele sie jetzt träfen; der goldene Rand heißt: jetzt. Die Zahl sitzt an der oberen rechten Ecke des Bildes und lässt den Namen frei. Was das Tier gerade verweigert (`BlowsHud::refused`), ist gesperrt und trägt weder Gold noch Zahl. Liegt es erschöpft da, heißt Stomp „Kick“, und Kick und Roar sagen beim Draufzeigen, was sie dann noch tun und kosten. „In arms“ ist ein Zustand und trägt darum kein Gold, sondern sitzt gedrückt mit einem Haken. Der Wurm ruft den Moment aus, in dem man ihn treffen kann. Beim ersten Angriff sagt die Karte auch, wie man ihn kommen sieht („Hold A to see them come.“). M ruft nur zu den Waffen, wenn jemand angekündigt oder da ist: Nach dem Kampf legen die Leute sie von selbst nieder.
- **Die Straße verbrennen** (`BurnRoad.tsx`) steht da, wo die Not ist: unter der Warnung vor dem Frost, auf der Karte eines Angriffs oder von Hunden von hinten, in der Zeile des Kampfes, solange ein Feuer dort jemanden aufhielte (`burn.holds`), und immer am Herd. Preis, Gewinn („+0:25“) und Wartezeit stehen in einer Zeile, und wie bei den Schlägen trägt der Knopf die Zahl derer, die das Feuer jetzt aufhielte. Dass jedes weitere Feuer auf demselben Wegstück mehr kostet, sagt der Tipp. Fehlt Holz, steht dort „18/25“; auf den Karten fehlt der Knopf dann ganz. In größter Not kann statt des Holzes ein Haus ins Feuer (`BurnHud::fuel`): Dann heißt der Knopf „Burn the road: the Tent“. Die Taste fragt vorher, erst der zweite Druck auf L binnen sechs Sekunden opfert es. Er steht nie zweimal im Bild: Bietet ihn der Angriff an (`fireAt`), fehlt er unter der Warnung. Beim ersten Mal, wenn der Vorsprung unter 1:15 fällt und genug Holz da ist, erklärt es ein Tipp.
- **Festhalten** ruht alle Arbeit. Solange es an ist, steht das in den Sorgen, ein Klick darauf lässt los. Ohne Schütteln und Kampf lassen die Leute nach zehn Sekunden von selbst los.
- **Begegnung:** Die Zeit läuft weiter, der Balken neben dem Titel zeigt den restlichen Weg. Kosten, Gewinn, Gaben für später („sharper blades“) und Chance kommen aus der Simulation. Passt der Gewinn nicht in die Lager, steht dort „3 fit“. Kann sich das Tier den Preis nicht leisten, steht in Rot dabei, was geschieht: „Mossback would collapse“ (`ChoiceHud::peril`). Eine gesperrte Antwort sagt mit den Worten der Szene, warum. Die Ziffern sind matt, solange sie noch nicht zählen; eine, die zu früh kam, blitzt golden auf. Eine Taste auf einer gesperrten Antwort lässt diese Zeile den Kopf schütteln und kostet keine Wartezeit. Woran man nur vorbeigeht, wird eine Meldung.
- **Gabelung:** Zeiten als m:ss bei normalem Schritt, was die Steigung kostet, wofür das Land bekannt ist und was man vom Wegweiser aus sieht, sofern es nicht für beide Wege gilt. Diese Zeichen heißen nach dem, was sie bedeuten („Weaker attacks“, „Stronger attacks“, „Travelers“); was man wirklich sieht, steht im Tipp. Steht ein Ausguck leer, sagt die Karte das.
- **Zeiten**, die ablaufen, stehen überall als m:ss (`format.span`). Nur Wartezeiten von Taten heißen „17 s“.
- **Vorsicht:** Kommt ein Angriff, eine Forderung oder eine Begegnung, fällt die Zeit auf 1×. Die alte Geschwindigkeit kommt erst zurück, wenn nichts Gefährliches und nichts Unentschiedenes mehr da ist, auch über eine Pause hinweg. Wer selbst eine Geschwindigkeit wählt, behält sie. Abschaltbar.
- Tipps erscheinen einmal, wenn etwas zum ersten Mal vorkommt: Fundstelle, Gabelung, das erste Bauen (der Rücken ist kurz), beginnende Schieflage, leerer Ausguck, Schwäche, Hunger, der erste Verwundete (Kräuter nützen nur einem Keeper), Wunsch, jemand fällt zurück, der Frost holt auf und Holz ist da. Ist er näher als 0:45, kommt keiner mehr. Hinter dem Aufbruch, einer großen Landschaftszeile oder einem Dialog beginnt keiner und zählt keiner als gelesen. Der erste („Something lies ahead“) bleibt, bis man einen Ort angeklickt oder „Got it“ gedrückt hat; alle anderen gelten nach sechs Sekunden als gelesen. In den Einstellungen lassen sie sich zurückholen.
- Dialoge halten das Spiel an und nehmen alle Tasten, nichts dahinter hört etwas. Kein Dialog lässt sich am Spiel vorbei schließen. Kommt eine Seite von selbst (`unasked`, das Ende), hat kein Knopf den Fokus, und die Eingabetaste wartet eine Sekunde.
- Gold steht nie als Schrift auf Holz. Ein Knopf, der ruft, pulsiert im Rahmen; was unter der Maus liegt, bekommt einen helleren Rand, keinen helleren Grund.
- Bei „weniger Bewegung“ entfallen Schwanken und Einblendungen. Die Oberfläche gibt den Wunsch über `view.calm` an die Welt weiter.
- Was gewählt ist, trägt überall denselben goldenen Rand: Tempo, Geschwindigkeit, Weg, Einstellung. Der Fokus der Tastatur ist ein heller Rahmen außen herum.

## Tasten

| Taste | Wirkung |
| --- | --- |
| Leertaste | Pause, immer und nichts anderes, auch wenn ein Knopf den Fokus hat |
| 1, 2, 3 | Geschwindigkeit. Bei offener Begegnung sind die Ziffern Antworten, aber erst, wenn die Karte 1,2 Sekunden zu lesen war und ebenso lange keine Ziffer gedrückt wurde |
| Q, W, E, R | Rast, langsam, normal, Eile |
| A, D | zurück- und vorausschauen (macht die Welt) |
| F, S, H, X | füttern, kraulen, Horn, festhalten |
| C, V, T, G, M | Stomp, Toss, Roar, Shake off, To arms! (M nur, wenn Feinde angekündigt oder da sind) |
| L | Burn the road. Geht dafür ein Haus drauf, erst beim zweiten Mal |
| B, I, P | Bauen, Vorräte, Leute |
| Pfeile | Gebäude der Reihe nach. In den Karten: nächste Karte. Beim Setzen: Platz verschieben, Eingabe baut |
| Tab, Eingabe | alle Bedienelemente, auch die Marken auf dem Wegband. In Menüs und Dialogen gehen auch die Pfeile von Knopf zu Knopf |
| Esc, F1 | zurück oder Menü, Kurzanleitung. In der halben Sekunde, nachdem das Bauen zu Ende ging, öffnet Esc das Menü nicht |

Öffnet sich mit der Tastatur ein Feld neben dem Spiel, geht der Fokus hinein und danach dorthin zurück, wo er war. Nach einem Mausklick bleibt kein Fokus auf dem Knopf.

## Maus in der Welt

- **Schauen ist kein Umschalten.** Ein Klick auf eine Fundstelle öffnet ihre Karte und markiert sie, falls sie es noch nicht ist. Zurücknehmen kann man das nur mit dem Knopf in der Karte oder mit der rechten Taste.
- Ein Klick auf den Kopf krault, ein Klick auf die Marke darüber erfüllt den Wunsch.
- **Setzen:** Alle freien Plätze sind umrahmt und leuchten strohgelb zwischen zwei Pflöcken, unten wie auf den Decks. Der gewählte ist golden und so breit wie das Gebäude. Es springt zum nächsten freien Platz, bis zu zwei Spalten zur Seite und ein Stockwerk hinauf oder hinunter: Ist unten alles voll und oben ein Deck frei, landet es auf dem Deck, auch wenn die Maus noch darunter steht. Erst wenn in der Nähe nichts frei ist, sagt der Platz unter der Maus, warum. Es rückt von selbst an seinen Nachbarn, wenn sonst eine Spalte verloren ginge. Lässt sich das nicht vermeiden, ist sie rot markiert. Was nur auf den Rücken passt, landet dort, egal wie hoch die Maus steht.
- Steht jemand vor einem Haus, gilt der Klick dem Haus, außer die Maus steht genau auf dem Menschen. Eine Baustelle geht auch dem vor, der davorsteht: Dort sind immer Bauleute im Weg. Ein Deck im Bau trifft man auf seinem ganzen Gerüst, nur wer genau auf ein Zelt darunter zeigt, meint das Zelt.
- **Liegt mehreres übereinander**, nimmt der nächste Klick auf dieselbe Stelle das nächste davon, reihum. Ein Doppelklick bleibt bei dem, was der erste Klick getroffen hat. Der helle Rand zeigt immer, was der nächste Klick nimmt.
- Kreidestrich und Pflöcke zeigen beim Setzen und in der Auswahl, wie weit Pechkessel, Nest, Wachhaus und Ballista reichen.
- Über einem Gebäude, in dem niemand arbeitet, steht nach einigen Sekunden eine Sprechblase wie bei den Leuten, mit einem Kopf und einem Minus, gleich über dem Dach.

## Blick und Kamera

`view.shot` sagt, was die Kamera erzählt. Die Oberfläche setzt `title` hinter dem Menü, `opening` beim Aufbruch und `arrival` am Ziel. Solange nicht `play` gilt, warten alle Bedienelemente jenseits des Randes (`.play.away`). Der Aufbruch endet von selbst oder mit jeder Taste und jedem Klick. Das Ende nimmt 2,5 Sekunden lang nichts an, denn wer das Tier eben noch retten wollte, hämmert weiter auf die Tasten. Danach geht es nur mit Leertaste, Eingabe, Esc oder einem Klick schneller. Erst danach kommt der Endbildschirm.

Im Spiel lehnt sich die Kamera von selbst zur Gefahr. Wer noch draußen ist, steht auf einem kleinen Brett am Rand, mit Bild und Zahl, rot bei Butcher, Karren, Troll und Wurm.

Die untere Leiste ist mit ihrem Abstand 54 Oberflächenpixel hoch (`BAR` in `scale.ts`), danach richtet sich, wie hoch die Straße im Bild steht.

## Bildschirme

Start (Koloss läuft vor den Bergen, Logo und Menü im Himmel darüber) · Neue Reise (Name des Tiers, Startwert) · Flug aus den Wolken mit dem Namen der Reise · Spiel · Pausenmenü · Spielstände (jede Reise mit den Anfängen ihrer letzten zwei Wegstücke; laden, benennen, exportieren, importieren, löschen) · Einstellungen (Zoom mit den Stufen, die es auf diesem Bildschirm gibt, Vorsicht, Bewegung, Tipps) · Kurzanleitung · Ein Leben geben · Ende.

**Das Ende** erzählt in zwei, drei Sätzen, wie es dazu kam, und nennt nach einer verlorenen Reise einen ehrlichen Satz, was geholfen hätte. Punkte gibt es für jede Reise, eine Tabelle sagt, was wie viele brachte, und wie viele zum nächsten Blatt fehlen. Daneben das **Buch der Namen**: alle, die mitgezogen sind, wer ankam und wie die anderen starben, darunter in einem Satz jede Begegnung, beim Kalb auch, was aus ihm wurde. Eine verlorene Reise trägt ein ausgewaschenes, zerrissenes Tuch ohne Gold und bietet an, die Spur am Anfang der letzten zwei Wegstücke wieder aufzunehmen. War das Tier am Ende rot, ist die Seite dunkel, wie immer es ausging.

„Continue“ auf dem Startbildschirm nennt das Tier und führt zur neuesten Reise, auch zu einer, die angekommen ist. Ist sie verloren, bietet derselbe Knopf den Anfang ihres letzten Wegstücks an: „Take up the trail with Bramble, stretch 5“ (`saves.latest`). Die letzten fünf Reisen bleiben von selbst, und getrennt davon die letzten fünf, die zu Ende gespielt wurden, mit ihrem Buch der Namen: Kurze Versuche (unter drei Minuten) zählen nie zu diesen und verdrängen sie nicht. Das steht unter der Liste. Auf der Seite des Endes findet auch ein Versuch, der selbst eine Spur aufgenommen hat, seinen Anfang wieder; hat eine Reise keinen Anfang eines Wegstücks, führt der Knopf zu dem Spielstand, aus dem sie kam.
