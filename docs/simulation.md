# Spielregeln der Simulation

Die Regeln stehen nur im Crate `colossus-sim`. Diese Seite erklärt, wie sie zusammenspielen. Alle Zahlen stehen in `crates/sim/src/tuning.rs` und werden über Bot-Partien abgestimmt, die hier genannten sind gerundet.

## Grundlagen

- **Zeit:** 10 Schritte je Sekunde. Alle Werte im Zustand sind ganze Zahlen, Gleitkomma ist im Crate verboten.
- **Längen:** Einheit = 1 Pixel bei 1×. Positionen in Tausendsteln davon. `x` wächst in Laufrichtung, 0 ist die Mitte des Tiers.
- **Werte des Tiers und der Leute:** intern 0 bis 1 000 000, nach außen Promille. Voll ist gut.
- **Zufall:** eigener Generator im Zustand, ein Strom für die Welt, einer für das Geschehen. Er rechnet mit 32-Bit-Zahlen, weil Spielstände durch JavaScript gehen. Etappen, Fundstellen und Gabelungen folgen nur aus Startwert und Weg.
- **Ablauf eines Schritts** (`Sim::step`): Tier → Weg und Frost → Zuteilung von Betten, Stellen, Baustellen und Gängen → Gebäude → Leute → Roter Weg → Hunde → Verluste → Gäste → Ende prüfen → Bild schreiben.
- **Rücken:** 20 Spalten zu je 16 Einheiten, Spalte 0 am Schwanz, also `x` von −160 bis 160. Schwanzende bei −200, Maul bei +275. Zwei Ebenen: Rücken (0) und Hochdeck (1).

## Tier

| | Rast | langsam | normal | Eile |
| --- | --- | --- | --- | --- |
| Tempo (Einheiten/s) | 0 | 12 | 20 | 32 |
| Sattheit, von voll bis leer | 16 min | 10 min | 8 min | 5,5 min |
| Kraft, von voll bis leer | füllt sich in 90 s | 13 min | 6 min | 2,3 min |

- Last erhöht Hunger und Kraftverbrauch, Schieflage und Steigung nur den Kraftverbrauch.
- Tempo sinkt durch Schieflage (bis −35 %), Überlast (bis −40 %), wenig Kraft (−25 %), großen Hunger (−20 %) und Steigung (−12 %). Es ist schwer: Anlaufen und Ausrollen dauern gut drei Sekunden, erst im Stand beginnt die Rast.
- **Füttern:** bis zu 12 Nahrung auf einmal, je Stück 0,8 % Sattheit, dann 8 Sekunden Pause. Kraulen geht alle 10 Sekunden. Bei der Rast im Weideland grast es selbst (0,5 % je Sekunde).
- **Gesundheit** sinkt bei Sattheit unter 15 %, Kraft unter 8 %, Überlast über 120 % und Kälte. Sie heilt langsam (voll in 28 Minuten), wenn nichts davon zutrifft, ein Kraut der Pfleger bringt 3 %.
- **Laune** nähert sich mit etwa 25 Sekunden Trägheit einem Zielwert: 62 % plus und minus der Gründe aus `MoodCause`. Die stärksten Gründe gehen an die Oberfläche, damit nachvollziehbar bleibt, was das Tier stört.
- **Zorn** wächst unter 30 % Laune, bei Laune null in etwa 35 Sekunden bis zum Anschlag, und baut sich sonst ab. Voll: 7 Sekunden Anlauf (`Bristling`), dann 3,5 Sekunden Schütteln. Kraulen und eine volle Portion Futter senken den Zorn um je 12 %, unter 80 % ist es abgewendet: Im Anlauf braucht es also beides, oder eines davon und Pfleger, die Kräuter verbrennen. Ab 25 % Zorn warnt das Spiel.
- **Schütteln:** Jedes Gebäude verliert im Schnitt 38 % Zustand, auf dem Hochdeck das 1,7-Fache, zum Rand hin bis zum 1,5-Fachen, unfertige das 1,5-Fache. „Festhalten!“ senkt alles auf ein Viertel, aber solange ruht die Arbeit. Bei null fliegt ein Gebäude herunter. Fällt ein Hochdeck, fällt alles darauf mit. Leute, die draußen stehen, können hinunterfallen (12 %, auf dem Hochdeck 28 %, festgehalten 1 %) und müssen dem Tier hinterherlaufen. Danach ist der Zorn verflogen und die Laune etwas besser. Die Feuerstelle ist eingegraben: Sie nimmt Schaden, fliegt aber nie weg. Länger als 25 Sekunden hält sich niemand fest.
- **Eigener Wille:** Sattheit unter 12 % im Weideland: 20 Sekunden grasen. Kraft null: liegen bleiben bis 35 %.
- **Wünsche:** alle 70 bis 130 Sekunden, 30 Sekunden Zeit. Erfüllt +12 % Laune, ignoriert −6 %, beides verfliegt. Es wünscht sich eher, was ihm fehlt. Ein Rastwunsch gilt nach 6 Sekunden Stand als erfüllt.

## Gewicht und Balance

- Behagliche Last 1000, sinkt mit der Gesundheit bis auf 700. Holz wiegt 2, Stein 5, Nahrung 1, Kräuter 1, ein Mensch 3.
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
| `altar` | 3 | 12 | 6 | – | 55 | ermöglicht die drei Taten, einmalig, nur Ebene 0 |

- Ein Hochdeck belegt keinen Bauplatz auf dem Rücken. Es braucht 4 freie Spalten auf Ebene 1 und steht über dem, was dort ist.
- Material wird beim Setzen bezahlt. Freie Hände bauen und reparieren (1 Holz je 15 % Zustand). Mehr Hände bauen schneller, höchstens drei zugleich.
- Abreißen gibt die Hälfte zurück. Versetzen kostet nichts, dauert aber ein Drittel der Bauzeit, und solange wirkt das Gebäude nicht.
- Neue Gebäude nehmen sich freie Hände als Arbeiter, solange mindestens eine übrig bleibt. Wer die Zahl der Arbeiter selbst höher stellt, darf auch die letzte vergeben. Freie Stellen besetzen sich später nach derselben Regel.
- Eine Baustelle, die nie fertig war, gibt beim Abbrechen alles zurück.
- Ein versetztes Lager behält seinen Inhalt. Wird ein Lager abgerissen, geht verloren, was nirgends mehr hineinpasst. Wirft das Tier es ab, ist sein Anteil an allen Vorräten weg.
- Unter 30 % Zustand arbeitet ein Gebäude nicht, bis es geflickt ist. Geflickt wird ab 90 % abwärts, neue Baustellen gehen vor.
- Die Feuerstelle bleibt, wo sie ist. Ein Hochdeck muss leer sein, bevor man es abbaut oder versetzt. Der letzte Seilaufzug bleibt stehen, solange jemand unten ist.
- Was jemand bewirkt, wirkt kurz nach: Die Küche bleibt eine Minute warm, der Späher hat eine Minute lang noch alles im Blick. Der Takt der Trommel endet nach drei Sekunden.
- Pfleger tun alle 12 Sekunden, was gerade am nötigsten ist: beruhigen, wenn der Zorn wächst (mit Kraut doppelt), füttern unter 75 % Sattheit (nie aus der Reserve für die Leute), heilen, sonst bürsten.

## Fundstellen und Ernte

- Abstand 220 bis 380 Einheiten, Art nach Landschaft gewichtet. Beeren, Hain, Fels, Kräuter, Reisende.
- Markiert der Spieler eine Stelle, gehen freie Sammler los, sobald sie von ihrem Aufzug aus in Reichweite ist und sie es zurückschaffen können. Sind mehrere markiert, teilen sie sich auf.
- Kommt eine markierte Stelle näher, sammeln sich die Sammler schon am Seil. Hinab geht es, sobald sie höchstens 340 Einheiten vor dem Seil liegt. Ist noch etwas übrig und die Zeit reicht, gehen sie ein zweites Mal: Wer langsamer wird oder rastet, erntet mehr.
- Ablauf: Seil hinab (3 s), hinlaufen, ernten bis die Hände voll sind (5 bis 6 s), zurück zum erreichbaren Aufzug, hinauf (4 s), ins nächste Lager tragen. Traglast: Holz 5, Stein 3, Nahrung 6, Kräuter 4. Am Seil klettert alle 0,9 Sekunden jemand los.
- Laufen unten 46 Einheiten/s, beladen 38, nach 25 Sekunden außer Atem nur noch 24.
- Sie kehren um, wenn sie das Seil beim aktuellen Tempo noch in 6,5 Sekunden einholen. Danach zu beschleunigen ist die Gefahr.
- Mehr als 130 Einheiten hinter dem letzten Aufzug und kein Einholen in Sicht: Warnung. Mehr als 420 hinter dem Schwanz oder im Frost: verloren.
- 380 Einheiten hinter der Mitte des Tiers ist eine Stelle endgültig vorbei. Bis dahin lohnt es sich, für sie anzuhalten.
- Das Horn ruft alle zurück und nimmt die Marken von den Stellen, an denen gerade gearbeitet wurde.
- Reisende (1 bis 3) lagern sichtbar am Weg und winken. Sind sie markiert, laufen sie zum Seil und klettern hinauf, aber nur so viele, wie Betten frei sind. Oben gehören sie dazu. Sind keine Betten frei, bleiben sie zurück, und das Spiel sagt es.

## Leute

- **Satt:** Alle zwei Minuten eine Mahlzeit aus 3 Nahrung an Feuerstelle oder Küche, aus der warmen Küche hält sie drei Minuten. Ohne Essen hungern sie, nach etwa 75 Sekunden mit leerem Magen stirbt jemand.
- **Ausgeruht:** nach etwa 5 Minuten Arbeit schlafen sie 30 Sekunden, ohne Bett am Feuer und schlechter. Wer gerade nichts zu tun hat, legt sich früher hin.
- **Stimmung:** steigt durch warmes Essen, ein Bett und gute Nachrichten, sinkt durch Hunger, Müdigkeit, Kälte, Obdachlosigkeit, Schütteln und Verluste. Müde und mutlose Leute gehen und arbeiten bis zu 40 % langsamer. Bei null gibt jemand auf, klettert hinab und geht davon.
- **Verluste kommen einzeln**, mindestens 20 Sekunden auseinander, damit Rettung möglich bleibt.
- **Niemand springt:** Jeder Ortswechsel wird gelaufen, geklettert oder gefallen, ein Test prüft das Schritt für Schritt.
- **Freie Zeit:** schlendern (dorthin, wo Platz ist), am Feuer sitzen, zu zweit plaudern, Reisenden winken, nach einem erfüllten Wunsch oder einer Ankunft jubeln.

## Der rote Weg

Regeln in `red.rs`, Wirkung der Stufen dort, wo die betroffene Regel steht (Suche nach `stage()`).

| Tat | Sofort | Preis | Rot | Pause |
| --- | --- | --- | --- | --- |
| `bleed` | bis 24 Nahrung, soweit Platz ist | 7 % Gesundheit, eine Wunde, die eine Minute blutet (weitere 1,2 %) | +90 | 25 s |
| `goad` | 20 s lang 1,5-faches Tempo, egal wie müde; steht auf, grast nicht. Rast beendet es | 4 % Gesundheit | +60 | 45 s |
| `offer` | siehe unten | ein Mensch | +180 | 60 s |

- Ohne fertigen Altar geht keine Tat. Eine Tat kann das Tier töten.
- **Ein Leben geben:** Der Gewählte (sonst der mit der kleinsten Stimmung) geht zum Altar, kniet drei Sekunden, dann ist es geschehen. `calm`: Zorn null und 90 Sekunden kein neuer. `warmth`: Der Frost fällt 900 Einheiten zurück. `flesh`: +25 % Gesundheit und Sattheit. Verschwindet der Altar oder fällt der Gewählte herunter, ist es abgebrochen, und die Pause entfällt. Der Letzte wird nie gegeben.
- **Grausamkeit** (`MoodCause::Cruelty`) drückt die Laune, bis −34 %, und verblasst über etwa vier Minuten. Wer oft zusticht, lebt am Rand des nächsten Schüttelns.
- **Rot** sinkt um 40 Promille je Minute, aber erst eine Minute nach der letzten Tat und nur, solange das Tier satt (45 %), ausgeruht (35 %) und umsorgt ist (in der letzten halben Minute gekrault oder gebürstet). Stufen beginnen bei 250, 500 und 800 und enden 60 darunter.
- **Stufe 1:** Hunde folgen dem Tier. Leute arbeiten 10 % schneller. Kraulen hilft halb, das Tier heilt nur noch halb so schnell von selbst.
- **Stufe 2:** 10 % schneller. Pflanzen sättigen halb, ein zertretener Hund 6 %. Es heilt nicht mehr von selbst, Schütteln richtet 40 % mehr an. Opfer betrüben die anderen nur noch halb so sehr.
- **Stufe 3:** 20 % schneller. Müdigkeit und Kälte wirken nur noch zu einem Viertel. Pfleger trauen sich nicht mehr heran, Reisende knien am Weg und steigen nicht zu. Etwa alle 105 Sekunden verlangt es ein Leben und wartet 25 Sekunden (`demand`). Jeder Feind, den es zertritt, hält es 20 Sekunden länger hin: Wer ihm Feinde vor die Hufe treibt, gibt weniger Freunde her. Gibt niemand eines, nimmt es sich selbst jemanden: zuerst am Boden, sonst den vordersten im Freien. Wer schon zum Altar unterwegs ist, hält die Frist an.
- Wer auf Stufe 3 ankommt, erreicht das andere Ende (`ArrivedRed`).

## Pale Hounds und Stampfen

- **Wann:** Die Zeit bis zum nächsten Rudel (80 bis 150 s) läuft, wenn der Frost näher als 1400 Einheiten ist, eine Blutspur liegt oder das Tier mindestens Stufe 1 hat. Sonst zählt ab dem zweiten Wegstück nur jeder sechste Schritt: Auch wer zügig geht, trifft etwa zwei Rudel je Reise.
- **Ablauf:** Geheul (`HoundsComing`), nach 5 Sekunden sind 3 bis 6 Hunde 800 Einheiten hinter dem Tier zu sehen, bei normalem Schritt gut 30 Sekunden später sind sie da, im Stand nach 20. Sie fliehen, wenn die Hälfte tot ist, 40 Sekunden nach der Ankunft oder wenn sie das Tier in 90 Sekunden nicht einholen.
- **Beine:** Das Rudel greift in Wellen an. Alle laufen zugleich hinein, springen, beißen (je 0,6 % Gesundheit) und sammeln sich wieder unter dem Bauch, außer Reichweite eines Stampfens.
- **Menschen am Boden** gehen vor, und bei ihnen wartet kein Hund auf die anderen. Wer gebissen wird, lässt die Last fallen und rennt. Der dritte Biss tötet. Bisse heilen im Schlaf, vorher geht niemand wieder hinunter. Sind Hunde näher als 330 Einheiten, steigt niemand mehr hinab, unter 110 laufen Sammler von selbst zum Seil. Seile klettern Hunde nicht hinauf.
- **Hufe:** Unter dem gehenden Tier gerät ab und zu einer unter die Hufe.
- **Stampfen** (`stomp`): Das Tier bleibt stehen, 0,5 Sekunden später kommen die Vorderhufe herunter und zermalmen alles zwischen 30 und 205 Einheiten vor der Mitte. Kostet 2,5 % Kraft, 8 Sekunden Pause. Eigene Leute dort werden nur umgeworfen. Zwei auf einmal lassen die Stadt jubeln. `HoundsHud::in_reach` zählt, wen ein Schlag jetzt träfe.

Ein Rudel aus fünf Hunden kostet im Schnitt: nichts tun 4,6 % Gesundheit und 38 Sekunden, blind stampfen 3,0 % und 23, im richtigen Moment 1,0 % und 16.

## Weg, Frost, Ende

- 8 Wegstücke. Weideland 3000 bis 3800 Einheiten, flach. Felsenhöhen 2200 bis 2700, steil (+40 % Kraftverbrauch), kein Gras. Das erste ist immer Weideland mit leichtem Anfang: Beeren, Holz, dann Reisende.
- An jeder Gabelung zwei Wege. Meist einer durch jede Landschaft, mit unterschiedlichen Erträgen.
- Die Gabelung kommt 500 Einheiten früher in Sicht als eine Fundstelle. Entschieden ist sie, wenn das Maul den Wegweiser erreicht (340 Einheiten vor der Mitte des Tiers), dann werden auch die Fundstellen dahinter sichtbar. Ohne Wahl geht das Tier hungrig zum Gras, müde um die Berge herum, sonst den kurzen Weg.
- Fundstellen verteilen sich nach der Reichhaltigkeit des Wegstücks (0 bis 3 je Rohstoff, das zeigt der Ausguck), ohne lange Serien. Auf vier von fünf Wegstücken lagern Reisende, ein- bis dreimal.
- **Frost:** startet 2400 Einheiten hinter dem Schwanz, 13 Einheiten/s, alle sechs Minuten 1 schneller. Unter 600 Einheiten Abstand wird es kalt: Hunger und Müdigkeit steigen, ab 30 % Kälte ruhen die Gärten, und das Tier leidet. Ist er da, stirbt das Tier in etwa zweieinhalb Minuten, und alle 20 Sekunden erfriert jemand. Weiter als bis unter das Tier rollt er nicht: Mit Eile kommt man wieder heraus.
- **Ankunft:** Punkte für Menschen (40 je Kopf), Zustand des Tiers (bis 400, die Hälfte davon Gesundheit), Gebäude (12), Vorräte und Vorsprung (bis 180). Ab 1050 zwei Blätter, ab 1550 drei. Danach kann man weiterwandern: acht neue Wegstücke, frischer Vorsprung, der Frost ist jedes Mal 5 % schneller.
- **Niederlage:** Tier tot oder niemand mehr da.

## Begegnungen

Regeln in `crates/sim/src/tales/`, die Karten mit allen Zahlen als Tabelle in `tuning/tales.rs`.

- **Wann:** die erste nach 3900 bis 4900 Einheiten, danach alle 3500 bis 5100, also etwa alle anderthalb Wegstücke. Reisen des vernünftigen Testspielers haben im Schnitt 4,7. Jede kommt höchstens einmal je Reise. `OMENS` legt fest, ab welchem Wegstück, in welcher Landschaft und bei welcher Stufe Rot sie möglich ist: Der Knochenschrein braucht ein mindestens beflecktes Tier, das Kalb meidet ein blutrotes.
- **Wo:** in der breitesten Lücke zwischen zwei Fundstellen, mindestens 1400 Einheiten vor dem Ziel. Gesehen wird sie wie eine Fundstelle.
- **Karte:** Sie öffnet sich 470 Einheiten vor der Mitte des Tiers und schließt sich 150 dahinter, das sind bei normalem Tempo gut 30 Sekunden. Wer anhält, hat beliebig viel Zeit. Die letzte Antwort ist immer kostenlos und gilt, wenn niemand entscheidet.
- **Kein Kampf dazwischen:** Ab 1100 Einheiten davor beginnt kein neuer Angriff. Läuft noch einer, bleibt die Karte zu. Zieht das Tier kämpfend vorbei, zählt die Begegnung nicht als gesehen.
- **Zeit:** Viele Antworten kosten 4 bis 24 Sekunden Stand. Das Tier hält 200 Einheiten davor von selbst an, bis zu drei Leute klettern hinab und arbeiten dort. Solange kann man es mit der letzten Antwort abbrechen; der Preis ist dann weg.
- **Neue Leute** laufen wie Reisende zum Seil und klettern hinauf.
- **Wer angreift**, richtet sich nach der Gefahr des Wegstücks und steht auf der Karte. Der Clan kommt sofort, Hunde und Krähen erst, wenn die Arbeit getan ist.

Was auf der Karte steht, tritt ein. Drei Dinge verrät sie nur als Chance, die Wahrheit zeigt sich erst später: ob der Gehängte ein Spitzel ist, ob die Arznei das Fieber trägt, ob die Überläufer treu bleiben. Letzteres hängt an der Stimmung der Stadt: bei 60 % sind es 62 %, je Punkt mehr oder weniger 1,3 Punkte.

**Was bleibt** (`Legacy`, eine Struktur im Zustand; in der Oberfläche unter `hud.legacy`):

| Von | Wirkung |
| --- | --- |
| Gehängter, wenn Spitzel | Beim nächsten Angriff mit Reavers läuft er über und lässt ein Seil hinab, an dem sie ohne Haken heraufkommen |
| Überläufer | Kämpfen unaufgefordert und so gut wie Wachen. Nach dem ersten Angriff sind sie bewährt, oder sie wechseln mitten darin die Seite |
| Überläufer gefüttert, Hirsch gejagt | Der nächste Angriff ist 65 % schwächer oder 60 % stärker |
| Zoll gezahlt, Leben gegeben | 4 oder gut 8 Minuten kein Angriff. Wer weggegeben wurde, kommt beim nächsten als Reaver mit |
| Arznei mit Fieber | Nach 45 Sekunden erkranken drei Leute schwer |
| Klingen (Speere, Schmiedin, erschlagene Überläufer) | Je Stufe trifft ein Hieb der Wachen 33 % öfter doppelt, höchstens drei Stufen |
| Esse der Schmiedin | wiegt 60 an der Feuerstelle, nach zwei Minuten eine Stufe Klingen |
| Wundärztin | Kräuter heilen Tier und Leute doppelt, solange sie lebt |
| Kalb | läuft 3000 Einheiten mit, hebt Stimmung und Laune, spart dem Tier Kraft. Hält Eile nicht durch, und was beißt, geht auch auf das Kalb. Findet es seine Mutter, dankt es mit Gesundheit und 600 Einheiten Vorsprung |
| Horn | Der nächste Angriff flieht, sobald er nah ist |
| Traum | Die nächste Gabelung ist sofort und ganz sichtbar |
| Weißer Hirsch, dem man folgt | Das Wegstück wird 700 Einheiten kürzer. Geht nur, solange dessen Ende außer Sicht ist |

### Ist eine Antwort immer die beste?

`cargo test --release -p colossus-sim --lib weigh -- --ignored --nocapture` setzt 40 Städte eines vernünftigen Spielers in sieben Arten von Not, gibt jede Antwort und zeigt, was sie nach fünf Minuten gegenüber dem Weitergehen gebracht hat (40 Punkte sind ein Mensch). Stand 25.12.2026:

- **Hungrig** lohnen sich die dunklen Antworten am meisten: Kalb schlachten +204, Fleisch schneiden +163, Hirsch jagen +177, mitplündern +145.
- **Vom Frost gejagt** ist fast jeder Halt Verderben. Es helfen der Schrein (+207), das Kalb (+126), der Hirsch, dem man folgt (+133), und der Zoll, ob in Nahrung (+125) oder als Leben (+127).
- **Traurige** Städte sollten Überläufer wegschicken (−97 statt +59 ohne Not).
- **Ohne Not** liegen die meisten Antworten nah beieinander.
- Das brennende Dorf zu retten lohnt sich fast immer (+125), nur auf der Flucht nicht (−53).

Der Streufehler liegt bei 20 bis 40 Punkten, auf der Flucht bei bis zu 70. Kleine Unterschiede sagen also nichts, und was Klingen in späteren Kämpfen bringen, sieht die Messung kaum.

Von 200 Reisen des vernünftigen Spielers kamen mit Begegnungen 169 an, ohne 170. Sie machen die Reise also nicht schwerer, kosten aber im Schnitt 3,6 statt 2,9 Menschen.

## Abstimmung

Einfache Spieler in `crates/sim/tests/pilot` spielen je 20 Partien, `tests/balance.rs` prüft das Ergebnis:

| Spielweise | Ergebnis |
| --- | --- |
| vernünftig: füttert, krault, rastet unter 30 % Kraft, baut nach Plan | alle kommen an, nach 27 bis 31 Minuten, meist mit 16 bis 21 Leuten |
| sorgt nur für die Stadt, nie für das Tier | verliert nach 16 bis 27 Minuten, das Tier stirbt |
| vernünftig auf dem roten Weg: Altar statt Wachhaus, stachelt an, lässt bei Hunger zur Ader, gibt ein Leben, wenn es verlangt wird | 18 von 20 kommen an, im Schnitt nach 25 statt 30 Minuten, mit halb so vielen Leuten und zwei Dritteln der Gesundheit |
| gierig: jede Tat, sooft es geht, keine Pflege | niemand kommt an |
| tut nichts | alle verhungern nach gut 12 Minuten |

`cargo test -p colossus-sim --test balance -- --nocapture` zeigt die Tabelle. `colossus bots` und `colossus red` spielen beide Wege mit dem Verwalter aus `crates/cli`.

## Spielstände

Version 2 brachte den roten Weg. Stände der Version 1 lädt `save::upgrade`: Rot, Hunde und die neuen Zähler beginnen bei null.

Version 4 brachte die Begegnungen. In älteren Ständen steht die erste ein gutes Stück voraus.
