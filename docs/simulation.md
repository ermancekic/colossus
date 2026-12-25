# Spielregeln der Simulation

Die Regeln stehen nur im Crate `colossus-sim`. Diese Seite erklärt, wie sie zusammenspielen. Alle Zahlen stehen in `crates/sim/src/tuning.rs` und werden über Bot-Partien abgestimmt, die hier genannten sind gerundet.

## Grundlagen

- **Zeit:** 10 Schritte je Sekunde. Alle Werte im Zustand sind ganze Zahlen, Gleitkomma ist im Crate verboten.
- **Längen:** Einheit = 1 Pixel bei 1×. Positionen in Tausendsteln davon. `x` wächst in Laufrichtung, 0 ist die Mitte des Tiers.
- **Werte des Tiers und der Leute:** intern 0 bis 1 000 000, nach außen Promille. Voll ist gut.
- **Zufall:** eigener Generator im Zustand, ein Strom für die Welt, einer für das Geschehen. Er rechnet mit 32-Bit-Zahlen, weil Spielstände durch JavaScript gehen. Etappen, Fundstellen und Gabelungen folgen nur aus Startwert und Weg.
- **Ablauf eines Schritts** (`Sim::step`): Tier → Weg und Frost → Angriffe planen → Zuteilung von Betten, Stellen, Alarm, Baustellen und Gängen → Gebäude → Leute → Roter Weg → Hunde → Schläge des Tiers → Angreifer → Geschosse → Feuer an Bord und auf der Straße → Tote → Verluste → Gäste → Ende prüfen → Bild schreiben.
- **Rücken:** 20 Spalten zu je 16 Einheiten, Spalte 0 am Schwanz, also `x` von −160 bis 160. Schwanzende bei −200, Maul bei +275. Zwei Ebenen: Rücken (0) und Hochdeck (1).

## Tier

| | Rast | langsam | normal | Eile |
| --- | --- | --- | --- | --- |
| Tempo (Einheiten/s) | 0 | 12 | 20 | 32 |
| Sattheit, von voll bis leer | 16 min | 10 min | 8 min | 3,9 min |
| Kraft, von voll bis leer | füllt sich in 90 s | 12 min | 5,4 min | 1,2 min |

- **Eile ist ein Werkzeug, keine Gangart:** Rechnet man die Rasten danach mit, kommt man mit ihr nicht schneller voran als im normalen Schritt. Sie rettet vor dem Frost und kostet Futter, Laune und jede Ernte.
- Last erhöht Hunger und Kraftverbrauch, Schieflage und Steigung nur den Kraftverbrauch.
- Tempo sinkt durch Schieflage (bis −35 %), Überlast (bis −40 %), wenig Kraft (−25 %), großen Hunger (−20 %) und Steigung (−12 %). Es ist schwer: Anlaufen und Ausrollen dauern gut drei Sekunden, erst im Stand beginnt die Rast.
- **Füttern:** bis zu 12 Nahrung auf einmal, je Stück 0,8 % Sattheit, dann 8 Sekunden Pause. Das tägliche Kraulen besorgen die Pfleger: Die eigene Hand zählt alle 40 Sekunden, und alle 10, wenn das Tier sich danach sehnt, zornig wird, schlecht gelaunt oder erschöpft ist. Bei der Rast im Weideland grast es selbst (0,5 % je Sekunde).
- **Gesundheit** sinkt bei Sattheit unter 15 %, Kraft unter 8 % (bis zur völligen Erschöpfung immer schneller), Überlast über 120 % und Kälte. Sie heilt langsam (voll in 46 Minuten), wenn nichts davon zutrifft, ein Kraut der Pfleger bringt 3 %.
- **Laune** nähert sich mit etwa 25 Sekunden Trägheit einem Zielwert: 40 % plus und minus der Gründe aus `MoodCause`. Die stärksten Gründe gehen an die Oberfläche, damit nachvollziehbar bleibt, was das Tier stört.
- **Zorn** wächst unter 40 % Laune, bei Laune null in etwa 45 Sekunden bis zum Anschlag, und verfliegt sonst in gut drei Minuten. **Schmerz** macht sofort zornig: Jedes Prozent Gesundheit, das ein Feind ihm abnimmt, bringt 11 % Zorn, jeder Haken in der Flanke 8 %. Nach einem harten Kampf braucht das Tier also Zuwendung, bevor der nächste kommt. Voll: 7 Sekunden Anlauf (`Bristling`), dann 3,5 Sekunden Schütteln. Kraulen senkt den Zorn um 8 %, eine volle Portion Futter um 13 %, unter 80 % ist es abgewendet und fällt auf höchstens 50 %: Im Anlauf braucht es also beides, oder eines davon und Pfleger, die Kräuter verbrennen. Ab 25 % Zorn warnt das Spiel.
- **Schütteln:** Jedes Gebäude verliert im Schnitt 38 % Zustand, auf dem Hochdeck das 1,7-Fache, zum Rand hin bis zum 1,5-Fachen, unfertige das 1,5-Fache. „Festhalten!“ senkt alles auf drei Zehntel, aber solange ruht die Arbeit. Bei null fliegt ein Gebäude herunter. Fällt ein Hochdeck, fällt alles darauf mit. Leute, die draußen stehen, können hinunterfallen (12 %, auf dem Hochdeck 28 %, festgehalten 1 %) und müssen dem Tier hinterherlaufen. Danach ist der Zorn verflogen und die Laune etwas besser. Die Feuerstelle ist eingegraben: Sie nimmt Schaden, fliegt aber nie weg. Länger als 25 Sekunden hält sich niemand fest, und ohne Schütteln oder Angriff lassen alle nach zehn Sekunden los.
- **Eigener Wille:** Sattheit unter 12 % im Weideland: 20 Sekunden grasen, aber nie, solange Angreifer oder Hunde da sind. Kraft null: liegen bleiben bis 45 %, je nach Last 25 bis 40 Sekunden. Wer etwas tut, hat es nach der Hälfte der Zeit wieder auf den Beinen: Eine volle Portion Futter bringt 5 % Kraft, Kraulen 3 %, und je leichter die Last, desto schneller kommt die Kraft (ohne Last 1,8-mal). `BeastHud::helps` sagt, was davon gerade geht.
- **Wünsche** sind ein Geschenk: etwa alle zwei Minuten einer, 30 Sekunden Zeit. Erfüllt +16 % Laune und 10 % Kraft, ignoriert −5 % Laune, die Laune verfliegt wieder. Nie zweimal hintereinander derselbe, nie etwas, das es in den letzten 40 Sekunden bekommen hat, nie etwas, das gerade nicht geht: Futter nur mit 20 Nahrung im Lager, Rast und ein Stück im langsamen Schritt (12 Sekunden) nur, wenn der Frost mindestens anderthalb Minuten zurückliegt, das Horn nur, wenn niemand unten ist. Solange ein Angriff, Hunde oder der nahe Frost drohen oder eine Begegnung fragt, kommt keiner, und einer, der schon da ist, endet ohne Groll. Ein Rastwunsch gilt nach 6 Sekunden Stand als erfüllt.

## Gewicht und Balance

- Behagliche Last 850, sinkt mit der Gesundheit um höchstens ein Fünftel. Das ist überall dieselbe Grenze: Ab ihr leidet die Laune, und ab ihr warnt das Spiel. `LoadHud::weakness` sagt, wie viel gerade fehlt. Beide Ebenen voll zu bauen geht deutlich darüber hinaus. Holz wiegt 2, Stein 5, Nahrung 1, Kräuter 1, ein Mensch 3.
- Vorräte verteilen sich nach Fassungsvermögen auf Feuerstelle und Lager und wiegen dort.
- Schieflage = Summe aus Gewicht × Abstand zur Mitte, geteilt durch (behagliche Last × 80 Einheiten), begrenzt auf ±100 %. Bis 12 % merkt das Tier nichts. Wo die Leute stehen, zählt nur im Mittel der letzten halben Minute: Dass sie umherlaufen, stört es nicht.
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
| `guardhouse` | 3 | 16 | 4 | – | 40 | 3 Wachen |
| `nest` | 2 | 16 | – | – | 25 | 2 Schützen, Reichweite 330, vom Hochdeck 450 |
| `ballista` | 3 | 20 | 12 | – | 75 | 1 Wache, ein Bolzen alle 7,5 Sekunden, Reichweite 640 |
| `kettle` | 2 | 8 | 8 | – | 40 | 1 Wache, alle 11 Sekunden Pech auf 44 Einheiten nach beiden Seiten |

- Ein Hochdeck belegt keinen Bauplatz auf dem Rücken. Es braucht 4 freie Spalten auf Ebene 1 und steht über dem, was dort ist.
- Material wird beim Setzen bezahlt. Freie Hände bauen und reparieren (1 Holz je 15 % Zustand). Mehr Hände bauen schneller, höchstens drei zugleich. Fehlen freie Hände, helfen Sammler, solange keine markierte Stelle näher als 480 Einheiten ist, und in Friedenszeiten die Wachen.
- Abreißen gibt die Hälfte zurück. Versetzen kostet nichts, dauert aber ein Drittel der Bauzeit, und solange wirkt das Gebäude nicht.
- Stellen besetzen sich von selbst, solange mindestens eine freie Hand übrig bleibt, und solange gebaut wird, drei, die Helfer mitgezählt: Baustellen gehen vor. Zuerst bekommt ein Aufzug seine Sammler, dann jede leere Stelle eine Person (also der Ausguck seinen Späher vor der zweiten Mannschaft am Seil), dann der Rest. Wer die Zahl der Arbeiter selbst höher stellt, darf auch die letzte Hand vergeben. Wen der Spieler von einer Stelle nimmt, der bleibt frei, bis nichts mehr zu bauen ist, und danach noch eine halbe Minute. Von einer Baustelle lassen sich Leute immer abziehen, und wer in einem Gebäude arbeitet, das versetzt wird, ist solange frei und baut mit. Bleibt eine Stelle leer und ist niemand mehr übrig, warnt das Spiel (`Idle`).
- Eine Baustelle, die nie fertig war, gibt beim Abbrechen alles zurück.
- Ein versetztes Lager behält seinen Inhalt. Wird ein Lager abgerissen, geht verloren, was nirgends mehr hineinpasst. Wirft das Tier es ab, ist sein Anteil an allen Vorräten weg.
- Unter 30 % Zustand arbeitet ein Gebäude nicht, bis es geflickt ist. Geflickt wird ab 90 % abwärts, neue Baustellen gehen vor.
- Die Feuerstelle bleibt, wo sie ist. Ein Hochdeck muss leer sein, bevor man es abbaut oder versetzt. Der letzte Seilaufzug lässt sich nicht abbauen, solange jemand unten ist, und kein Schütteln wirft ihn ab oder macht ihn unbrauchbar. Verbrennen kann er. Hängt kein Seil mehr, warnt das Spiel und nennt, was für ein neues fehlt; Reparaturen lassen so lange 14 Holz liegen, und ein beschädigter Aufzug wird zuerst geflickt.
- Was jemand bewirkt, wirkt kurz nach: Die Küche bleibt eine Minute warm, der Späher hat eine Minute lang noch alles im Blick. Der Takt der Trommel endet nach drei Sekunden.
- Pfleger tun alle 12 Sekunden, was gerade am nötigsten ist: beruhigen, wenn der Zorn wächst (mit Kraut doppelt), füttern unter 75 % Sattheit (nie aus der Reserve für die Leute), heilen, sonst bürsten.

## Fundstellen und Ernte

- Abstand 220 bis 380 Einheiten, Art nach Landschaft gewichtet. Ein Hain gibt 30 bis 46 Holz, Beeren 30 bis 48 Nahrung, Fels 12 bis 24 Stein, Kräuter 8 bis 16. Drei Sammler schaffen im Vorbeigehen etwa die Hälfte, darum lohnen sich ein zweiter Aufzug und eine Rast an der richtigen Stelle.
- Markiert der Spieler eine Stelle, gehen freie Sammler los, sobald sie von ihrem Aufzug aus in Reichweite ist und sie es zurückschaffen können. Sind mehrere markiert, teilen sie sich auf. Sind Reavers oder Butcher von hinten näher als 450 Einheiten oder überhaupt vor dem Tier, warten sie oben. Ist das Lager zu 85 % voll, bleibt der letzte Platz für das, wovon weniger als die Hälfte da ist. Warum niemand geht, sagt `SiteInfo::hindrance`.
- Kommt eine markierte Stelle näher, sammeln sich die Sammler schon am Seil. Hinab geht es, sobald sie höchstens 340 Einheiten vor dem Seil liegt. Ist noch etwas übrig und die Zeit reicht, gehen sie ein zweites Mal: Wer langsamer wird oder rastet, erntet mehr.
- Ablauf: Seil hinab (3 s), hinlaufen, ernten bis die Hände voll sind (5 bis 6 s), zurück zum erreichbaren Aufzug, hinauf (4 s), ins nächste Lager tragen. Traglast: Holz 5, Stein 3, Nahrung 6, Kräuter 4. Am Seil klettert alle 0,9 Sekunden jemand los.
- Laufen unten 46 Einheiten/s, beladen 38, nach 25 Sekunden außer Atem nur noch 24.
- Sie kehren um, wenn sie das Seil beim aktuellen Tempo noch in 6,5 Sekunden einholen. Danach zu beschleunigen ist die Gefahr.
- Mehr als 130 Einheiten hinter dem letzten Aufzug und kein Einholen in Sicht: Warnung. Mehr als 420 hinter dem Schwanz oder im Frost: verloren.
- 380 Einheiten hinter der Mitte des Tiers ist eine Stelle endgültig vorbei. Bis dahin lohnt es sich, für sie anzuhalten.
- Das Horn ruft alle zurück und nimmt die Marken von allen Stellen bis 620 Einheiten voraus, damit niemand gleich wieder hinabsteigt. Von selbst kommen sie nur, wenn der Weg knapp wird, nicht vor Hunden und Angreifern. Der richtige Moment ist das erste Geheul: Wer bläst, wenn das Rudel schon da ist, treibt die Leute hinein.
- Reisende (1 bis 3) lagern sichtbar am Weg und winken. Sind sie markiert, laufen sie zum Seil und klettern hinauf, aber nur so viele, wie Betten frei sind. Oben gehören sie dazu. Sind keine Betten frei, bleiben sie zurück, und das Spiel sagt es.

## Leute

- **Satt:** Alle gut zwei Minuten eine Mahlzeit aus 3 Nahrung an Feuerstelle oder Küche, aus der warmen Küche hält sie drei Minuten. Unter 25 % geht das Essen allem vor außer dem Kampf, auch dem Schlaf und dem Weg zum Seil. Die letzten Mahlzeiten gehören denen unter 25 % und den Verwundeten. Ohne Essen hungern sie, nach etwa 100 Sekunden mit leerem Magen stirbt jemand. Mit leerem Lager gehen auch Hungrige noch sammeln. Die Sorgen unterscheiden: Das Essen reicht keine 90 Sekunden mehr (`FoodLow`), das Lager ist leer (`NoFood`), jemand ist hungrig (`PeopleHungry`), jemand verhungert (`Starving`).
- **Ausgeruht:** nach etwa 5 Minuten Arbeit schlafen sie 30 Sekunden, ohne Bett am Feuer und schlechter. Wer gerade nichts zu tun hat, legt sich früher hin.
- **Stimmung:** steigt durch warmes Essen, ein Bett und gute Nachrichten, sinkt durch Hunger, Müdigkeit, Kälte, Obdachlosigkeit, Schütteln und Verluste. Müde und mutlose Leute gehen und arbeiten bis zu 40 % langsamer. Bei null gibt jemand auf, klettert hinab und geht davon.
- **Verluste kommen einzeln**, mindestens 20 Sekunden auseinander, damit Rettung möglich bleibt.
- **Niemand springt:** Jeder Ortswechsel wird gelaufen, geklettert oder gefallen, ein Test prüft das Schritt für Schritt. Von einem Hochdeck zum anderen geht es über den Rücken, wenn die Bretter nicht zusammenhängen. Dass jeder ankommt und niemand neben vollen Lagern verhungert, prüfen Tests in zufälligen Städten und jede Bot-Partie (`bots/sound.rs`).
- **Freie Zeit:** schlendern (dorthin, wo Platz ist), am Feuer sitzen, zu zweit plaudern, Reisenden winken, nach einem erfüllten Wunsch oder einer Ankunft jubeln. Ist der Wurm tot, läuft die Stadt zum Hals, starrt gut sechs Sekunden lang und jubelt dann auf einmal, außer es brennt oder einer der Unseren ist gerade gestorben.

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

- **Wann:** Die Zeit bis zum nächsten Rudel (80 bis 150 s) läuft, wenn der Frost näher als 1400 Einheiten ist, eine Blutspur liegt oder das Tier mindestens Stufe 1 hat. Sonst zählt ab dem zweiten Wegstück nur jeder zehnte Schritt: Auch wer zügig geht, trifft etwa zwei Rudel je Reise.
- **Ablauf:** Geheul (`HoundsComing`), nach 5 Sekunden sind 4 bis 7 Hunde 800 Einheiten hinter dem Tier zu sehen, bei normalem Schritt gut 30 Sekunden später sind sie da, im Stand nach 20. Sie fliehen, wenn die Hälfte tot ist, 40 Sekunden nach der Ankunft oder wenn sie das Tier in 90 Sekunden nicht einholen.
- **Beine:** Das Rudel greift in Wellen an. Alle laufen zugleich hinein, springen, beißen (je 0,6 % Gesundheit) und sammeln sich wieder unter dem Bauch, außer Reichweite eines Stampfens.
- **Menschen am Boden** gehen vor, und bei ihnen wartet kein Hund auf die anderen. Wer gebissen wird, lässt die Last fallen und rennt. Der zweite Biss tötet. Wer unter 60 % Leben hat, geht nicht wieder hinunter. Erst wenn Hunde unter dem Tier sind, steigt niemand mehr hinab, und erst wenn einer bis auf 30 Einheiten heran ist, laufen Sammler von selbst zum Seil. Vorher muss das Horn sie rufen. Seile klettern Hunde nicht hinauf.
- **Hufe:** Unter dem gehenden Tier gerät ab und zu einer unter die Hufe.
- **Stampfen** (`stomp`): Das Tier bleibt stehen, 0,5 Sekunden später kommen die Vorderhufe herunter und zermalmen alles zwischen 30 und 205 Einheiten vor der Mitte. Kostet 2,5 % Kraft, 8 Sekunden Pause. Eigene Leute dort werden nur umgeworfen. Zwei auf einmal lassen die Stadt jubeln. `HoundsHud::in_reach` zählt, wen ein Schlag jetzt träfe.

Ein Rudel aus fünf Hunden kostet im Schnitt: nichts tun 4,6 % Gesundheit und 38 Sekunden, blind stampfen 3,0 % und 23, im richtigen Moment 1,0 % und 16.

## Angriffe

Regeln in `raids.rs` (wer kommt wann), `foes.rs` und `wyrm.rs` (was sie tun), `defense.rs` (was die Leute tun), `blows.rs` (was das Tier tut), `battle.rs` (Geschosse, Treffer, Beute).

- **Wann:** Wegstück 1 ist friedlich, auf dem zweiten kommt immer ein Angriff. Danach bleibt etwa jedes achte Wegstück still, auf den späteren kommen manchmal zwei. Wo der Wurm wartet, kommt sonst niemand. Ein Angriff wird 15 bis 20 Sekunden vorher angesagt (`RaidComing`), zwischen zweien liegen mindestens 50 Sekunden. Eine Reise hat im Schnitt acht Kämpfe, die Hunde mitgezählt.
- **Wie schwer:** Jedes Wegstück hat ein Budget an Gefahr (12, 22, 34, 47, 58, 69, 78), jede Art einen Preis (Reaver 4, Schütze 3, Krähe 1, Butcher 9, Troll 10, War cart 12). Eine Stadt mit 5 Leuten zieht nur 45 % davon an, eine mit 15 alles: Wo wenig zu holen ist, kommen wenige. Erst wird ein Anführer gekauft, nie zweimal hintereinander dieselbe Art, vom Rest seine Begleitung.
- **Ende:** Sind nur noch zwei Fünftel übrig oder 90 Sekunden vorbei, verlieren sie den Mut. Ging niemand verloren, ist die Stadt stolz und feiert.
- **Kolonne:** Neun kommen hintereinander, weitere neben ihnen. So sind auch bei großen Angriffen alle in Sichtweite, und ein Schlag trifft nie alle.
- **Beute:** Erschlagene haben oft etwas dabei, zuerst Nahrung, solange die Stadt zu wenig hat. Gestohlenes gibt es zurück, wenn der Dieb noch zu fassen ist.

| Art | Leben | Verhalten |
| --- | --- | --- |
| Reaver | 3 | läuft 39 Einheiten/s, wirft bei einem Lager oder einer schwach bewachten Stelle den Haken, klettert in 5,5 Sekunden hoch. Oben geht er auf Leute los (45 %), stiehlt 8 Stück (25 %) oder legt Feuer (30 %). Verstecken sich alle, zündet er an, was da ist. Wer jemanden erschlagen hat, geht meist wieder |
| Schütze | 2 | hält sich 265 bis 320 Einheiten hinter oder 345 bis 400 vor dem Tier, acht Pfeile im Köcher. Bei Eile kommt er kaum mit und trifft nichts |
| Butcher | 8 | haut den Vorderbeinen 2,4 % Gesundheit je Hieb ab. Geht das Tier weiter, muss er immer wieder hinterher |
| War cart | 16 | bis zu zwei Harpunen. Jede Kette bremst um 22 %, bis zwei freie Hände sie in 4,5 Sekunden losschlagen |
| Krähe | 1 | pickt viermal nach Leuten oder Vorräten, dann fliegt sie davon |
| Troll | 12 | steht in den Felsenhöhen am Weg und wirft alle fünf Sekunden einen Felsbrocken, am liebsten auf Hohes und Breites. 20 Nahrung auf einmal über Bord, und er setzt sich hin und isst. Er wohnt dort und läuft nie weg |

**Carrion Wyrm** (60 Leben), einmal je Reise auf Wegstück 5, 6 oder 7. Kommt etwas dazwischen, wartet er auf dem nächsten. Solange er da ist, kommt das Tier nicht vorbei, holt aber Atem. Ablauf: Beben, Hervorbrechen, Wiegen (2,5 bis 4,5 s), Ausholen (3 s), Schlag. Nach zwei Schlägen taucht er für 5 Sekunden unter die Füße und rammt den Bauch, dann beginnt es von vorn. Er schlägt nach dem Hals (5 % Gesundheit) oder nach dem vordersten Menschen und Gebäude.

- Horn Toss im Ausholen nimmt ihm 18 und lässt ihn taumeln, zu jeder anderen Zeit nur 3. `WyrmHud::toss_now` sagt, wie lange es noch passt.
- Stomp, wenn er unter den Füßen ist, nimmt ihm 14 (`stomp_now`). Bolzen nehmen 5, Pfeile 1.
- Besiegt macht er das Tier satt und stark (je 35 %). Wer nichts tut, wird ihn nach zehn Schlägen los.

## Schläge des Tiers

| Befehl | Wirkung | Preis | Pause |
| --- | --- | --- | --- |
| `Stomp` | 4 Schaden allen unter dem vorderen Bauch bis knapp vor die Vorderhufe. Kleine springen in 45 % der Fälle beiseite | 2,5 % Kraft | 8 s |
| `Toss` | 8 Schaden den vier Vordersten vor dem Kopf (225 bis 430), Menschengroße fliegen davon | 2 % Kraft | 20 s |
| `Roar` | Krähen fliehen, Angreifer und Hunde stehen 4 Sekunden starr | 2,5 % Laune | 40 s |
| `ShakeOff` | wirft 40 % der Kletterer und 20 % der Feinde zwischen den Häusern ab. Der Stadt schadet es wie 80 % eines Schüttelns im Zorn, festgehalten drei Zehntel davon | 5 % Kraft, 7 % Laune | 60 s |

Jeder Schlag nimmt einem Angriff die Spitze, keiner beendet ihn allein. Ein erschöpftes Tier schlägt nicht zu, ein bebendes gehorcht nicht. Brüllen kann es immer. `BlowsHud` nennt Pausen und wie viele ein Schlag gerade träfe.

## Verteidigung

- **Wachen** laufen auf dem Rücken Streife, auch wenn ihr Haus auf einem Hochdeck steht, und empfangen Kletterer an der Kante, zuerst die neben einem Nest: Schützen haben keine Schilde. Ein Schild hält 65 % jedes Hiebs ab.
- **To arms!** (`Arms`) ruft freie Hände und Sammler. Sie treffen ein Viertel so oft wie Wachen und langsamer: Sie halten auf, bis Wachen und Schützen da sind. Ist der Angriff vorbei, legen sie die Waffen von selbst weg.
- Alle anderen arbeiten weiter, bis ein Feind auf 75 Einheiten heran ist, und verstecken sich dann. Wer nichts zu tun hat, geht schon in Deckung, wenn Schützen unten stehen. Wer angegriffen wird, wehrt sich.
- **Schützen** schießen zuerst auf Kletterer, dann auf fremde Schützen. Pfeile werden vorgehalten und können danebengehen. Die Balliste spart ihre Bolzen für Große.
- Sind Reavers oder der Wurm unten und näher als 220 Einheiten, steigt niemand mehr hinab. Wer schon unten ist, muss gerufen werden: Reavers gehen auf jeden los, den sie im Umkreis von 330 Einheiten sehen, und auf offener Straße trifft ein Hieb 1,7-mal so schwer.

## Wunden, Tod, Feuer

- **Leben:** Unter 60 % humpelt jemand und arbeitet bis zu 45 % langsamer, unter 30 % geht er zu Boden und schleppt sich ins Bett. Dort heilt er in etwa einer Minute so weit, dass er aufsteht (72 %), am Feuer in der doppelten Zeit. Eine Pflegerin mit einem Kraut bringt auf einen Schlag 34 %. Hunger zehrt bis auf 42 % hinunter. Ein Sturz vom Rücken kostet 14 bis 33 %, ein Hundebiss 52 %.
- **Tote** bleiben liegen. Freie Hände hüllen sie ein, tragen sie zum Seil und lassen sie hinab, am Weg bleibt ein Steinhügel. Unter den Häusern darf dabei nicht gekämpft werden. Tote Angreifer gehen über Bord.
- **Trauer:** Wer ein Gespräch zu Ende führt und noch niemanden hat, findet einen Freund. Stirbt der, verliert er ein Viertel der Stimmung, kniet am Toten und trauert zwei Minuten.
- **Unbestattet:** Nach einer Minute kommen zwei Krähen, und die Stimmung aller sinkt je Totem um 9 %.
- **Feuer** wächst ohne Löschen in gut einer halben Minute zur vollen Höhe, mit viel Holz im Lager deutlich schneller, in der Kälte langsamer. Ab 42 % muss jeder hinaus, ab 55 % springt es auf Nachbarn im Umkreis von 12 Einheiten über, auch auf das Deck darüber. Bis zu vier freie Hände löschen. Die Feuerstelle verkohlt, brennt aber nie ab.
- **Buch der Namen** (`Record::book`): alle, die mitgezogen sind, mit letztem Beruf, Wegstück und Todesart.

## Weg, Frost, Ende

- 8 Wegstücke. Weideland 3000 bis 3800 Einheiten, flach. Felsenhöhen 1900 bis 2400, steil (+30 % Kraftverbrauch), kein Gras, wenig zu essen, viel Stein und Kräuter, und Trolle: hart, aber kurz. Das erste ist immer Weideland mit leichtem Anfang. Der Startwert wählt einen von sechs (`OPENINGS`): andere Vorräte, anderer Reichtum, andere Reihenfolge von Holz, Beeren und den ersten Reisenden.
- An jeder Gabelung zwei Wege, die sich auch ohne Ausguck unterscheiden. Vier von fünf führen durch beide Landschaften, die übrigen zweimal durch dieselbe: dann ist einer kurz, noch steiler (+15 %) und gefährlich, der andere lang, reich, bewohnt und ruhig. Die Zeit im normalen Schritt (`ForkOption::ticks`), die Steigung, wofür die Landschaft bekannt ist (`known`) und was man von weitem sieht (`signs`) stehen immer da: Rauch heißt Reisende, Krähen ein Viertel mehr Gefahr bei Angriffen, Ruhe 30 % weniger. Den genauen Ertrag kennt nur ein besetzter Ausguck.
- Die Gabelung kommt 500 Einheiten früher in Sicht als eine Fundstelle. Entschieden ist sie, wenn das Maul den Wegweiser erreicht (340 Einheiten vor der Mitte des Tiers), dann werden auch die Fundstellen dahinter sichtbar. Ohne Wahl geht das Tier hungrig zum Gras, müde um die Berge herum, sonst den kurzen Weg.
- Fundstellen verteilen sich nach der Reichhaltigkeit des Wegstücks (0 bis 3 je Rohstoff, das zeigt der Ausguck), ohne lange Serien. Auf vier von fünf Wegstücken lagern Reisende, ein- bis dreimal.
- **Frost:** startet 2400 Einheiten hinter dem Schwanz, 13 Einheiten/s, alle gut vier Minuten 1 schneller. Überall gilt eine Zahl, der **Vorsprung** (`FrostHud::lead`): wie lange er bis zum Schwanz brauchte, wenn das Tier stehen bliebe, am Anfang gut drei Minuten. `trend` sagt über einige Sekunden gemittelt, ob er aufholt. Auch was Begegnungen und ein Opfer am Frost ändern, steht in dieser Zeit. Unter 45 Sekunden kommt die Warnung, und das Bild wird winterlich (`winter`). Ab 33 Sekunden beißt die Kälte: Hunger und Müdigkeit steigen, ab 30 % Kälte ruhen die Gärten, und das Tier leidet. Ist er da, stirbt das Tier in etwa zweieinhalb Minuten, und alle 20 Sekunden erfriert jemand. Weiter als bis unter das Tier rollt er nicht: Mit Eile kommt man wieder heraus.
- **Die Straße verbrennen** (`burn_road`): Holz kauft Vorsprung. 25 Holz beim ersten Mal, 10 mehr für jedes weitere Mal auf demselben Wegstück, dann 90 Sekunden warten. Die Glut kommt vom Herd, und der geht nie aus: Es geht jederzeit, auch im Kampf, im Stehen und wenn das Tier erschöpft daliegt. Hinter dem Schwanz steht 20 Sekunden lang eine Feuerwand (Mitte bei −295, 65 zu beiden Seiten) und bleibt auf der Straße zurück. Der Frost weicht binnen vier Sekunden um 25 Sekunden Vorsprung zurück und kommt von dort wieder. Hunde, die von hinten kommen, kehren vor dem Feuer um; findet das ganze Rudel die Straße brennend, gibt es auf. Angreifer am Boden warten davor, bis es heruntergebrannt ist, und der Countdown rechnet das mit. Wer darin steht, nimmt jede Sekunde 3 Schaden: Bogenschützen hinter dem Schwanz, ein Kriegswagen an seiner Kette. Gegen alles, was vorn, an Seilen, an Bord oder schon an den Beinen ist, hilft es nicht. Unsere eigenen Leute kennen den Weg daran vorbei. `DeedsHud::burn` nennt Preis, Wartezeit, Gewinn, ein Hindernis und wie viele Verfolger ein Feuer jetzt aufhielte (`holds`), der Kopf des Bildes Ort und Restzeit (`RoadFire`, `RoadFireX`).
- **Punkte** (`Outcome::tally`) bekommt jede Reise, auch eine verlorene: 25 je Wegstück, 40 je lebendem Menschen, 10 je beantworteter Begegnung, 5 je erfülltem Wunsch, 10 je überstandenem Angriff, 100 für den Wurm. Nur was ankommt, zählt dazu: Zustand des Tiers (bis 400, die Hälfte davon Gesundheit), Gebäude (12), Vorräte und Vorsprung (bis 180). Nach dem Weiterwandern addieren sich die Reisen; Blätter gibt es für jede einzeln.
- **Ankunft:** Ab 1050 zwei Blätter, ab 1550 drei. Danach kann man weiterwandern: acht neue Wegstücke, 3200 Einheiten Vorsprung, und jedes Mal ist der Frost 2 % schneller und die Gefahr je Wegstück um 6 größer. Schwer wird es vor allem, weil die Stadt von Anfang an voll und schwer ist.
- **Niederlage:** Tier tot oder niemand mehr da. `Outcome::cause` sagt, woran es lag: was dem Tier in den letzten Minuten am meisten Gesundheit genommen hat (Frost, Hunger, Erschöpfung, zu viel Last, eigene Wunden, Feinde).

## Begegnungen

Regeln in `crates/sim/src/tales/`, die Karten mit allen Zahlen als Tabelle in `tuning/tales.rs`.

- **Wann:** die erste nach 3900 bis 4900 Einheiten, danach alle 3500 bis 5100, also etwa alle anderthalb Wegstücke. Reisen des vernünftigen Testspielers haben im Schnitt 4,8. Jede kommt höchstens einmal je Reise. `OMENS` legt fest, ab welchem Wegstück, in welcher Landschaft und bei welcher Stufe Rot sie möglich ist: Der Knochenschrein braucht ein mindestens beflecktes Tier, das Kalb meidet ein blutrotes. Was der Spieler von früheren Reisen noch nicht kennt (`NewGame::known`), kommt zuerst.
- **Wo:** in der breitesten Lücke zwischen zwei Fundstellen, mindestens 1400 Einheiten vor dem Ziel. Gesehen wird sie wie eine Fundstelle.
- **Karte:** Sie öffnet sich 470 Einheiten vor der Mitte des Tiers und schließt sich 150 dahinter, das sind bei normalem Tempo gut 30 Sekunden. Wer anhält, hat beliebig viel Zeit. Die letzte Antwort ist immer kostenlos und gilt, wenn niemand entscheidet.
- **Kein Kampf dazwischen:** Ab 1400 Einheiten davor und 15 bis 45 Sekunden danach beginnt kein neuer Angriff. Die Pause ist von Ort zu Ort verschieden, damit niemand mitzählen kann. Läuft noch einer oder sind Hunde da, bleibt die Karte zu. Zieht das Tier kämpfend vorbei, zählt die Begegnung nicht als gesehen. Dasselbe gilt, wenn gerade nichts möglich ist als weiterzugehen.
- **Zeit:** Viele Antworten kosten 4 bis 24 Sekunden Stand. Das Tier hält 200 Einheiten davor von selbst an, vor breiten Dingen 320, bis zu drei Leute klettern hinab und arbeiten dort. Dafür werden sie auch vom Tisch und aus dem Bett geholt. Solange kann man es mit der letzten Antwort abbrechen; der Preis ist dann weg.
- **Neue Leute** laufen wie Reisende zum Seil und klettern hinauf.
- **Wer angreift**, richtet sich wie bei jedem Angriff nach Wegstück und Größe der Stadt und steht auf der Karte. Der Clan kommt sofort, Hunde und Krähen erst, wenn die Arbeit getan ist.

Was auf der Karte steht, tritt ein. Neben Zahlen nennt sie Gaben, die keine Zahl haben (`gifts`: Frieden, Klingen, ein kürzerer Weg …), und wie viel vom Gewinn nicht mehr ins Lager passt (`wasted`). Das Ergebnis (`EncounterEnds`) sagt, ob die Chance aufging, und alles, was gewonnen und verloren ist. Drei Dinge verrät sie nur als Chance, die Wahrheit zeigt sich erst später: ob der Gehängte ein Spitzel ist, ob die Arznei das Fieber trägt, ob die Überläufer treu bleiben. Letzteres hängt an der Stimmung der Stadt: bei 60 % sind es 62 %, je Punkt mehr oder weniger 1,3 Punkte.

**Was bleibt** (`Legacy`, eine Struktur im Zustand; in der Oberfläche unter `hud.legacy`):

| Von | Wirkung |
| --- | --- |
| Gehängter, wenn Spitzel | Beim nächsten Angriff mit Reavers läuft er über und lässt ein Seil hinab, an dem sie ohne Haken heraufkommen |
| Überläufer | Kämpfen unaufgefordert und so gut wie Wachen. Nach dem ersten Angriff sind sie bewährt, oder sie wechseln mitten darin die Seite |
| Überläufer gefüttert, Hirsch gejagt | Der nächste Angriff ist 65 % schwächer oder 60 % stärker |
| Zoll gezahlt, Leben gegeben | 4 oder gut 8 Minuten kein Angriff, und bald darauf lagern drei Reisende am Weg, die sich wieder hinaustrauen. In Nahrung kostet er gut ein Drittel des Lagers, mindestens 20. Wer weggegeben wurde, kommt beim nächsten als Reaver mit |
| Arznei mit Fieber | Nach 45 Sekunden erkranken drei Leute schwer |
| Klingen (Speere, Schmiedin, erschlagene Überläufer) | Je Stufe trifft ein Hieb der Wachen 33 % öfter doppelt, höchstens drei Stufen |
| Esse der Schmiedin | wiegt 60 an der Feuerstelle, nach zwei Minuten eine Stufe Klingen |
| Wundärztin | Kräuter heilen Tier und Leute doppelt, solange sie lebt |
| Kalb | läuft 3000 Einheiten mit, hebt Stimmung und Laune, spart dem Tier Kraft. Hält Eile nicht durch, und was beißt, geht auch auf das Kalb. Findet es seine Mutter, geht es für immer und dankt mit Gesundheit und 600 Einheiten Vorsprung |
| Horn | Der nächste Angriff flieht, sobald er nah ist |
| Traum | Die nächste Gabelung ist sofort und ganz sichtbar |
| Weißer Hirsch, dem man folgt | Das Wegstück wird 700 Einheiten kürzer. Geht nur, solange dessen Ende außer Sicht ist |

### Ist eine Antwort immer die beste?

`cargo test --release -p colossus-sim --lib weigh -- --ignored --nocapture` setzt 40 Städte eines vernünftigen Spielers in sieben Arten von Not, gibt jede Antwort und zeigt, was sie nach fünf Minuten gegenüber dem Weitergehen gebracht hat (40 Punkte sind ein Mensch). Stand 25.12.2026:

- **Hungrig** locken die dunklen Antworten: Hirsch jagen +186, Kalb schlachten +184, Fleisch schneiden +115. Ohne Not bringen dieselben nichts: +1, −33, −34.
- **Vom Frost gejagt** ist fast jeder Halt Verderben. Es helfen der Schrein (+378), der Hirsch, dem man folgt (+279), der Zoll in Nahrung (+226), das Kalb (+210) und ein gegebenes Leben (+183).
- **Traurige** Städte sollten Überläufer wegschicken (−87), hungrige brauchen ihre Hände (+94).
- **Ist das Tier schon blutrot**, ist ein geschlachtetes Kalb der Untergang (−200), und auch der Schrein (−69) und das Fleisch des toten Kolosses (−70) schaden.
- **Ohne Wachen** lohnen sich Speere (+88) und das große Horn (+80), sonst kaum (−10 und +18).
- **Das brennende Dorf** zu retten ist die Ausnahme: Es lohnt sich fast immer (+118), nur auf der Flucht nicht (−449).

Der Streufehler liegt bei 20 bis 40 Punkten, auf der Flucht höher. Kleine Unterschiede sagen also nichts, und was Klingen in späteren Kämpfen bringen, sieht die Messung kaum.

`colossus worth answers` zeigt dazu, wie oft fünf Spielweisen jede Antwort geben.

## Abstimmung

Maßstab ist `colossus bots --games 1000`: elf Spielweisen und acht einzelne schlechte Gewohnheiten, gespielt von Bots mit menschlicher Aufmerksamkeit. Das Programm schreibt das Ergebnis nach [bot-bericht.md](bot-bericht.md). Wer eine Zahl in `tuning.rs` ändert, spielt die tausend Partien neu.

| Befehl | zeigt |
| --- | --- |
| `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md` | den Bericht, in gut einer Minute und mit Prüfung auf Überlauf |
| `colossus list <Spielweise> [Partien]` | eine Zeile je Partie |
| `colossus watch <Spielweise> <Welt>` | das Tagebuch einer Partie: jeder Befehl, jedes Ereignis, alle 30 Sekunden der Zustand |
| `colossus worth buildings` | was es kostet, auf ein Gebäude zu verzichten oder damit anzufangen |

Ziele, an denen die Zahlen hängen:

- Wer sorgfältig spielt, kommt in 75 bis 90 von 100 Partien an, nach 22 bis 35 Minuten, mit drei bis acht Toten, fünf bis neun Kämpfen und meist einem Schütteln oder fast einem. Die zweite Reise gelingt in etwa vier von zehn.
- Ein Neuling kommt in 35 bis 55 von 100 an und verliert sonst spät, durch eine Kette von Rückschlägen.
- Wer hortet, hetzt, das Tier vergisst oder den Rücken überlädt, kommt in 10 bis 50 von 100 an, und jeder scheitert auf seine Art. Kampf und roter Weg sind echte Möglichkeiten (50 bis 80), Blutrausch endet im Untergang.
- Drei Minuten lang ist nichts gefährlich, und selten passiert länger als 40 Sekunden nichts.

Unabhängig davon spielen einfache Spieler in `crates/sim/tests/pilot` in den Tests je 20 Partien (`cargo test -p colossus-sim --test balance -- --nocapture`):

| Spielweise | Ergebnis |
| --- | --- |
| vernünftig | 17 von 20 kommen an, im Schnitt nach 28 Minuten mit 12 Leuten |
| ebenso, aber ohne Wachen | 12 von 20, mit 9 Leuten |
| ohne Wachen und ohne Schläge des Tiers | 3 von 20 |
| sorgt nur für die Stadt, nie für das Tier | niemand |
| roter Weg | 14 von 20, im Schnitt nach 24 Minuten, mit 4 Leuten und halber Gesundheit |
| jede Tat, sooft es geht | niemand |
| tut nichts | verliert nach 10 bis 16 Minuten |

## Spielstände

Version 2 brachte den roten Weg. Stände der Version 1 lädt `save::upgrade`: Rot, Hunde und die neuen Zähler beginnen bei null. Version 3 brachte Angriffe, Leben, Feuer und das Buch der Namen: Alle sind gesund, das Buch beginnt mit denen, die da sind, und auf dem laufenden Wegstück greift niemand an.

Version 4 brachte die Begegnungen. In älteren Ständen steht die erste ein gutes Stück voraus.

Version 5 brachte Wege, die sich in Steigung und Gefahr unterscheiden, die Punkte für jede Reise und was im Buch der Namen jeder getan hat. In älteren Ständen sind alle Wege gewöhnlich, und gezählt wird von jetzt an.
