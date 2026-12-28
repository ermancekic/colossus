# Spielregeln der Simulation

Die Regeln stehen nur im Crate `colossus-sim`. Diese Seite erklärt, wie sie zusammenspielen. Alle Zahlen stehen in `crates/sim/src/tuning.rs` und daneben unter `tuning/`: `lands.rs` (je Landschaft), `ruins.rs`, `desert.rs`, `fungal.rs` und `sea.rs` (was nur einer gehört), `illness.rs` (das Fieber), `sky.rs` (Tag, Nacht und Wetter), `foes.rs` (je Gegner), `tales.rs` (Begegnungen), `upgrades.rs` (Ausbau). Sie werden über Bot-Partien abgestimmt, die hier genannten sind gerundet.

## Grundlagen

- **Zeit:** 10 Schritte je Sekunde. Alle Werte im Zustand sind ganze Zahlen, Gleitkomma ist im Crate verboten.
- **Längen:** Einheit = 1 Pixel bei 1×. Positionen in Tausendsteln davon. `x` wächst in Laufrichtung, 0 ist die Mitte des Tiers.
- **Werte des Tiers und der Leute:** intern 0 bis 1 000 000, nach außen Promille. Voll ist gut.
- **Zufall:** eigener Generator im Zustand, ein Strom für die Welt, einer für das Geschehen. Er rechnet mit 32-Bit-Zahlen, weil Spielstände durch JavaScript gehen. Wegstücke, Fundstellen und Gabelungen folgen nur aus Startwert und Weg. Das Wetter hat einen eigenen Strom: Mit und ohne es ist die Welt dieselbe.
- **Ablauf eines Schritts** (`Sim::step`): Himmel → Tier → Weg und Frost → eigene Regel der Landschaft → Begegnungen → Angriffe planen → Zuteilung von Betten, Stellen, Alarm, Baustellen und Gängen → Gebäude → Leute → Roter Weg → Hunde → Schläge des Tiers → Angreifer → Geschosse → Feuer an Bord und auf der Straße → Tote → Verluste → Gäste → Ende prüfen → Bild schreiben.
- **Rücken:** 20 Spalten zu je 16 Einheiten, Spalte 0 am Schwanz, also `x` von −160 bis 160. Schwanzende bei −200, Maul bei +275. Zwei Ebenen: Rücken (0) und Hochdeck (1).

## Tier

| | Rast | langsam | normal | Eile |
| --- | --- | --- | --- | --- |
| Tempo (Einheiten/s) | 0 | 12 | 20 | 32 |
| Sattheit, von voll bis leer | 16 min | 10 min | 8 min | 3,9 min |
| Kraft, von voll bis leer | füllt sich in 90 s | 12 min | 5,4 min | 1 min |

- **Eile ist ein Werkzeug, keine Gangart:** Rechnet man die Rasten danach mit, kommt man mit ihr nicht schneller voran als im normalen Schritt. Sie rettet vor dem Frost und kostet Futter, Laune und jede Ernte.
- Last erhöht Hunger und Kraftverbrauch, Schieflage und Steigung nur den Kraftverbrauch. Bis 70 % der behaglichen Last geschieht das sachte, darüber steil: Bei 85 % kostet jeder Schritt knapp die Hälfte mehr Kraft als bei 70 %, bei voller Last fast das Doppelte. Eine schwere Stadt rastet also öfter, und der Frost holt auf. `LoadHud::tires` sagt, wie viel es gerade ist.
- Tempo sinkt durch Schieflage (bis −35 %), Überlast (bis −40 %), wenig Kraft (−25 %), großen Hunger (−20 %) und Steigung (−12 %). Es ist schwer: Anlaufen und Ausrollen dauern gut drei Sekunden, erst im Stand beginnt die Rast.
- **Füttern:** bis zu 12 Nahrung auf einmal, je Stück 0,8 % Sattheit, dann 8 Sekunden Pause. Kraulen, nach dem es sich gerade sehnt, wirkt zweieinhalb Minuten lang nach, ohne zu verfliegen. Das tägliche Kraulen besorgen die Pfleger: Die eigene Hand zählt alle 40 Sekunden, und alle 10, wenn das Tier sich danach sehnt, zornig wird, schlecht gelaunt oder erschöpft ist. Bei der Rast grast es selbst, wo es Gras gibt: im Weideland 0,5 % je Sekunde (`LandSpec::grass`, für Bots und Oberfläche `RouteHud::grass`).
- **Gesundheit** sinkt bei Sattheit unter 15 %, Kraft unter 8 % (bis zur völligen Erschöpfung immer schneller), Überlast über 120 % und Kälte. Sie heilt langsam (voll in 46 Minuten), wenn nichts davon zutrifft, ein Kraut der Pfleger bringt 3 %.
- **Laune** nähert sich mit etwa 25 Sekunden Trägheit einem Zielwert: 40 % plus und minus der Gründe aus `MoodCause`. Die stärksten Gründe gehen an die Oberfläche, damit nachvollziehbar bleibt, was das Tier stört.
- **Zorn** wächst unter 40 % Laune, bei Laune null in etwa 45 Sekunden bis zum Anschlag, und verfliegt sonst in gut drei Minuten. **Schmerz** macht sofort zornig: Jedes Prozent Gesundheit, das ein Feind ihm abnimmt, bringt 11 % Zorn, jeder Haken in der Flanke 8 %. Nach einem harten Kampf braucht das Tier also Zuwendung, bevor der nächste kommt. `BeastHud::offence` sagt, woher der Zorn kommt, bis er verflogen ist: Schläge vor Haken, beide vor dem schlimmsten Grund der Laune. Voll: 7 Sekunden Anlauf (`Bristling`), dann 3,5 Sekunden Schütteln. Kraulen senkt den Zorn um 8 %, eine volle Portion Futter um 13 %, unter 80 % ist es abgewendet und fällt auf höchstens 50 %: Im Anlauf braucht es also beides, oder eines davon und Pfleger, die Kräuter verbrennen. Ab 25 % Zorn warnt das Spiel.
- **Schütteln:** Jedes Gebäude verliert im Schnitt 38 % Zustand, auf dem Hochdeck das 1,7-Fache (ausgebaut 1,2), zum Rand hin bis zum 1,5-Fachen, unfertige das 1,5-Fache. „Festhalten!“ senkt alles auf drei Zehntel, aber solange ruht die Arbeit. Bei null fliegt ein Gebäude herunter. Fällt ein Hochdeck, fällt alles darauf mit. Leute, die draußen stehen, können hinunterfallen (12 %, auf dem Hochdeck 28 %, wenn es kein Geländer hat, festgehalten 1 %) und müssen dem Tier hinterherlaufen. Danach ist der Zorn verflogen und die Laune etwas besser, aber das Toben hat das Tier 30 % seiner Kraft gekostet: Wer es immer wieder so weit kommen lässt, verliert den Vorsprung. Die Feuerstelle ist eingegraben: Sie nimmt Schaden, fliegt aber nie weg. Länger als 25 Sekunden hält sich niemand fest, und ohne Grund lassen alle nach zehn Sekunden los. Ein Grund sind Schütteln, Angriff, Sturm und jemand, der lauscht. Im Sturm hält man durch, bis er vorbei ist, und wo jemand über 300 lauscht, solange das Tier steht.
- **Eigener Wille:** Sattheit unter 12 %, wo Gras wächst: 20 Sekunden grasen, danach 45 Sekunden lang nicht wieder. Nie, solange Angreifer oder Hunde da sind oder der Frost nah ist: Angst ist stärker als Hunger. Wer es antreibt (Hurry), holt es vom Gras weg. Kraft null: liegen bleiben bis 45 %, je nach Last 25 bis 40 Sekunden. Wer etwas tut, hat es nach der Hälfte der Zeit wieder auf den Beinen: Eine volle Portion Futter bringt 5 % Kraft, Kraulen 3 %, und je leichter die Last, desto schneller kommt die Kraft (ohne Last 1,8-mal). `BeastHud::helps` sagt, was davon gerade geht.
- **Wünsche** sind ein Geschenk: etwa alle zwei Minuten einer, 30 Sekunden Zeit. Erfüllt +16 % Laune und 10 % Kraft, ignoriert −5 % Laune, die Laune verfliegt wieder. Nie zweimal hintereinander derselbe, nie etwas, das es in den letzten 40 Sekunden bekommen hat, nie etwas, das gerade nicht geht: Futter nur mit 20 Nahrung im Lager, Rast und ein Stück im langsamen Schritt (12 Sekunden) nur, wenn der Frost mindestens anderthalb Minuten zurückliegt und Stehenbleiben hier kein Fehler ist (`must_go_on`: in und kurz vor einer Tiefe, am rufenden Waldrand, in der Sonne und in der Nacht der Dünen), das Horn nur, wenn niemand unten ist und niemand davon aufwachte. Solange ein Angriff, Hunde oder der nahe Frost drohen oder eine Begegnung fragt, kommt keiner, und einer, der schon da ist, endet ohne Groll. Ein Rastwunsch gilt nach 6 Sekunden Stand als erfüllt. Bricht das Tier vorher zusammen, ist er ohne Groll vorbei: Es liegt ja schon.

## Gewicht und Balance

- Behagliche Last 850, sinkt mit der Gesundheit um höchstens ein Fünftel. Das ist überall dieselbe Grenze: Ab ihr leidet die Laune, und ab ihr warnt das Spiel. `LoadHud::weakness` sagt, wie viel gerade fehlt. Beide Ebenen voll zu bauen geht deutlich darüber hinaus. Holz wiegt 2, Stein 3, Nahrung 1, Kräuter 1, ein Mensch 3. Stein wog bis zum 28.12.2026 5: Dann war jede Antwort leer, die Stein bringt, und wer ihn mitschleppte, wusste nicht, warum sein Tier umfiel.
- Vorräte verteilen sich nach Fassungsvermögen auf Feuerstelle und Lager und wiegen dort.
- Schieflage = Summe aus Gewicht × Abstand zur Mitte, geteilt durch (behagliche Last × 80 Einheiten), begrenzt auf ±100 %. Bis 12 % merkt das Tier nichts. Wo die Leute stehen, zählt nur im Mittel der letzten halben Minute: Dass sie umherlaufen, stört es nicht.
- Gewicht auf dem Hochdeck erhöht das Schwanken. Beim Schütteln zählt nur, dass etwas oben steht, im Sturm auch, wie stark es schwankt.

## Gebäude

| Art | Spalten | Holz | Stein | Kräuter | Gewicht | Wirkung |
| --- | --- | --- | --- | --- | --- | --- |
| `hearth` | 3 | – | – | – | 60 | Lager 140, Essen, Geselligkeit, einmalig |
| `tent` | 2 | 10 | – | – | 20 | 2 Betten |
| `house` | 3 | 18 | 14 | – | 80 | 5 Betten |
| `store` | 3 | 16 | 4 | – | 35 | Lager +120 |
| `lift` | 2 | 14 | – | – | 25 | 3 Sammler, nur Ebene 0 |
| `garden` | 4 | 14 | – | 2 | 60 | 2 Gärtner, etwa 12 Nahrung je Minute |
| `kitchen` | 3 | 14 | 10 | – | 50 | 1 Koch, Mahlzeiten halten 50 % länger |
| `lodge` | 3 | 16 | 6 | 4 | 40 | 2 Pfleger |
| `drum` | 2 | 12 | 2 | – | 30 | 1 Trommler, −12 % Kraftverbrauch, Eile ärgert weniger |
| `lookout` | 2 | 10 | – | – | 15 | 1 Späher, Sicht 900 → 2200 Einheiten, zeigt Erträge an Gabelungen |
| `deck` | 4 | 16 | – | – | 25 | trägt Ebene 1, nur Ebene 0; darunter bleibt Platz für Gebäude |
| `altar` | 3 | 12 | 6 | – | 55 | ermöglicht die drei Taten, einmalig, nur Ebene 0 |
| `guardhouse` | 3 | 16 | 4 | – | 52 | 3 Wachen |
| `nest` | 2 | 16 | – | – | 48 | 2 Schützen, Reichweite 330, vom Hochdeck 450 |
| `ballista` | 3 | 20 | 12 | – | 60 | 1 Wache, ein Bolzen alle 7,5 Sekunden, Reichweite 640. Der erste liegt bereit, wenn sie fertig ist |
| `kettle` | 2 | 8 | 8 | – | 60 | 1 Wache, alle 20 Sekunden Pech auf Kletterer in der oberen Hälfte der Flanke, 96 Einheiten nach beiden Seiten |

- Ein Hochdeck belegt keinen Bauplatz auf dem Rücken. Es braucht 4 freie Spalten auf Ebene 1 und steht über dem, was dort ist.
- Material wird beim Setzen bezahlt. Freie Hände bauen und reparieren (1 Holz je 15 % Zustand). Mehr Hände bauen schneller, höchstens drei zugleich. Fehlen freie Hände, helfen Sammler, solange keine markierte Stelle näher als 480 Einheiten ist, und in Friedenszeiten die Wachen.
- Abreißen gibt die Hälfte zurück. Versetzen kostet nichts, dauert aber ein Drittel der Bauzeit, und solange wirkt das Gebäude nicht.
- Stellen besetzen sich von selbst, solange mindestens eine freie Hand übrig bleibt, und solange gebaut wird, drei, die Helfer mitgezählt: Baustellen gehen vor. Zuerst bekommt ein Aufzug seine Sammler, dann jede Waffe eine Person, auch die letzte freie, dann jede andere leere Stelle eine (also der Ausguck seinen Späher vor der zweiten Mannschaft am Seil), dann der Rest. Hat eine Baustelle zehn Sekunden lang niemanden, sagt es `NoBuilders` und führt hin. Wer die Zahl der Arbeiter selbst höher stellt, darf auch die letzte Hand vergeben. Wen der Spieler von einer Stelle nimmt, der bleibt frei, bis nichts mehr zu bauen ist, und danach noch eine halbe Minute. Von einer Baustelle lassen sich Leute immer abziehen, und wer in einem Gebäude arbeitet, das versetzt wird, ist solange frei und baut mit. Bleibt eine Stelle leer und ist niemand mehr übrig, warnt das Spiel (`Idle`).
- Eine Baustelle, die nie fertig war, gibt beim Abbrechen alles zurück.
- Ein versetztes Lager behält seinen Inhalt. Wird ein Lager abgerissen, geht verloren, was nirgends mehr hineinpasst. Wirft das Tier es ab, ist sein Anteil an allen Vorräten weg.
- Unter 30 % Zustand arbeitet ein Gebäude nicht, bis es geflickt ist. Geflickt wird ab 90 % abwärts, neue Baustellen gehen vor.
- Die Feuerstelle bleibt, wo sie ist. Ein Hochdeck muss leer sein, bevor man es abbaut oder versetzt. Der letzte Seilaufzug lässt sich nicht abbauen, solange jemand unten ist, und kein Schütteln wirft ihn ab oder macht ihn unbrauchbar. Angreifer können ihn kaputtschlagen, aber nicht abreißen (`LIFT_STAYS`). Verbrennen kann er. Hängt kein Seil mehr, warnt das Spiel und nennt, was für ein neues fehlt; Reparaturen lassen so lange 14 Holz liegen, und ein beschädigter Aufzug wird zuerst geflickt, ein kaputter auch ohne Holz, bis sein Seil wieder trägt. Sonst gäbe es ohne Seil kein Holz und ohne Holz kein Seil. Hängt kein anderes, lassen zwei dafür alles liegen, auch im Alarm, nur die Bewaffneten nicht (`tie_rope`).
- Was jemand bewirkt, wirkt kurz nach: Die Küche bleibt eine Minute warm, der Späher hat eine Minute lang noch alles im Blick. Der Takt der Trommel endet nach drei Sekunden.
- Pfleger tun alle 12 Sekunden, was gerade am nötigsten ist: beruhigen, wenn der Zorn wächst (mit Kraut doppelt), füttern unter 75 % Sattheit (nie aus der Reserve für die Leute), heilen, sonst bürsten. Im Sporewood bekommt das Tier keine Kräuter, die für Blühende gebraucht werden, die am Rand niemand halten könnte (`herbs_for_bloom`), und wer blüht, wird nicht Pfleger.

## Ausbau

Sieben Gebäude lassen sich einmal ausbauen (`Improve`). Regeln in `upgrades.rs`, Zahlen in `tuning/upgrades.rs`. Breite, Beruf und Platz bleiben, `Building::spec()` liefert die Werte der Stufe. Holz, Stein, Kräuter und Gewicht kommen zum alten Gebäude hinzu.

| Aus | wird | Holz | Stein | Kräuter | Gewicht | Wirkung |
| --- | --- | --- | --- | --- | --- | --- |
| `tent` | Cabin | 14 | – | – | +10 | 3 statt 2 Betten |
| `house` | Longhouse | 16 | 8 | – | +22 | 8 statt 5 Betten |
| `lift` | Windlass | 18 | 4 | – | +14 | 4 statt 3 Sammler, Seil hinab, hinauf und Abstand am Seil je ein Drittel kürzer |
| `garden` | Covered Garden | 16 | – | 2 | +10 | wächst anderthalbmal so schnell und auch in der Kälte |
| `deck` | Braced Deck | 14 | – | – | +6 | Was nur auf solchen Decks steht, nimmt beim Schütteln das 1,2-Fache statt des 1,7-Fachen und von jedem anderen Hieb (`Sim::batter`) und jeder Böe 40 % weniger, schwankt und knarrt halb so stark. Geländer: Von dort fällt niemand leichter als vom Rücken, und keine Böe weht jemanden herunter |
| `lodge` | Infirmary | 18 | – | 4 | +12 | drei Betten für Kranke und Verwundete, siehe [Das graue Fieber](#das-graue-fieber). Solange dort jemand liegt, fehlt ein Pfleger beim Tier |
| `store` | Tarred Store | 18 | 2 | – | +12 | Im [Shallow Sea](#the-shallow-sea) nimmt keine Welle etwas daraus, auch wenn es auf dem Rücken steht. Dafür brennt es doppelt so schnell |

- **Ablauf** wie ein Versetzen an denselben Ort: bezahlen, alle hinaus, die Arbeiter bauen mit, 300 Schritte Arbeit für ein Paar Hände, zu dritt gut zehn Sekunden. Solange steht das Gebäude still, seine Betten, Stellen und sein Seil fehlen. Nur ein Hochdeck trägt weiter, was darauf steht. Abbrechen oder versetzen lässt sich der Umbau nicht.
- **Die vierte Stelle der Windlass** besetzt sich nur dann von selbst, wenn danach noch drei Leute zum Bauen frei sind. Sonst bleibt sie offen, bis jemand hingeschickt wird: Kleine Städte haben mehr von einem Baumann als von einem vierten Sammler.
- **Voraussetzung:** fertig, mindestens 90 % Zustand, kein Feuer, kein Angriff und kein Schütteln (`NotReady`). Ein Seilaufzug nicht, solange jemand am Seil hängt oder jemand unten ist, der kein anderes hat (`RopeInUse`).
- **Gewicht:** Verbautes Material wiegt im Lager mindestens doppelt so viel wie im Haus. Das Tier wird also sofort leichter und erst schwerer, wenn das Lager wieder voll ist.
- **Vorschau:** `improvement(id)` baut auf einer Kopie des Spiels aus und liest dort ab, was es verspricht: Schieflage, Last, Ermüdung, die Dauer mit den Händen, die jetzt frei sind (`ticks`, sonst `null`), was fehlt, was gerade dagegen spricht und wie viel Holz über das nächste Straßenfeuer hinaus bleibt (`spare_wood`, negativ: so viel fehlt dann). In ruhigen Zeiten dauert es in der Hälfte der Fälle zwischen 2 % weniger und 14 % mehr als gesagt; wer zwischendurch isst oder schläft, kommt später.
- **Unterwegs:** Ein Umbau leidet beim Schütteln wie jede Baustelle, brennt er, wird erst gelöscht. In der Fallen City ist er so laut wie jede Baustelle und ruht, solange sich alle festhalten. Ein Lager behielte seinen Inhalt.
- **Abreißen** gibt die Hälfte beider Stufen zurück, auch mitten im Umbau. Das Straßenfeuer nimmt Ausgebautes erst, wenn sonst nichts mehr da ist.
- **Der Name:** Ist es fertig, bekommt es ein Schild: den Namen des letzten Toten, der noch keines hat (`Town::owed`, wer freiwillig ging, zählt nicht), sonst den dessen, der am meisten daran gebaut hat, sonst den dessen, der am längsten an Bord ist. Niemand bekommt ein zweites, solange jemand keines hat. Alle Ereignisse, die ein Gebäude nennen, tragen ihn mit (`BuildingImproved`, `BuildingLost` …): „Lowell’s Longhouse“.

## Fundstellen und Ernte

- Abstand 220 bis 380 Einheiten, Art nach der Reichhaltigkeit des Wegstücks gewichtet. Welche Stelle ein Gut liefert und wie weit sie auseinanderliegen, bestimmt die Landschaft (`LandSpec::sites`, `gap`), Menge, Traglast und Zeit je Stück die Art der Stelle (`SITES` in `tuning.rs`). Ein Hain gibt 30 bis 46 Holz, Beeren 30 bis 48 Nahrung, Fels 12 bis 24 Stein, Kräuter 8 bis 16. Drei Sammler schaffen im Vorbeigehen etwa die Hälfte, darum lohnen sich ein zweiter Aufzug und eine Rast an der richtigen Stelle.
- **Eine neue Art von Fundstelle** braucht: `SiteKind` in `api.rs`, ganz hinten, eine Zeile in `SITES` (Gut, Menge, Traglast, Zeit je Stück) und einen Platz in `sites` der Landschaft, in der sie dieses Gut liefert. Ohne den wird sie nie gelegt. Vorräte, Knappheit und Holz am Anfang fragen nach dem Gut, nicht nach der Art. Den Rest melden Compiler und Typprüfung (Bots, Oberfläche), nur das Bild in `web/src/world/life/sites.ts` nicht.
- Markiert der Spieler eine Stelle, gehen freie Sammler los, sobald sie von ihrem Aufzug aus in Reichweite ist und sie es zurückschaffen können. Solange das Tier rastet, liegt oder grast, zählt es als stehend, erst sechs Sekunden bevor es von selbst weitergeht nicht mehr. Zuerst gehen sie dorthin, wo etwas liegt, das knapp ist (weniger als 20 Holz, Essen für weniger als 90 Sekunden), sonst teilen sie sich auf. Beim Knappen helfen auch Leute ohne Aufgabe mit, solange weniger als drei zu einer Stelle unterwegs sind. Vom ersten Wort über einen Angriff oder vom ersten Geheul an klettert niemand mehr hinab, und wer unten ist, kommt von selbst heim. Dasselbe gilt, wenn der Frost keine sechs Sekunden mehr bis zum Schwanz braucht (`FROST_KEEPS`). Es geht erst weiter, wenn kein Hund mehr jagt und keiner, der zu Fuß angreift, von hinten näher ist als 450 Einheiten oder noch vor dem Tier. Wer blind ist (`FoeSpec::blind`), hält nur die auf, die Holz oder Stein brechen: Beeren und Kräuter pflückt man weiter. Ist das Lager zu 85 % voll, bleibt der letzte Platz für das, wovon weniger als die Hälfte da ist. Warum niemand geht, sagt `SiteInfo::hindrance`, und ist kein Sammler frei, nennt `SiteInfo::absent` jeden mit seinem Grund.
- Kommt eine markierte Stelle näher, sammeln sich die Sammler schon am Seil. Hinab geht es, sobald sie höchstens 340 Einheiten vor dem Seil liegt. Ist noch etwas übrig und die Zeit reicht, gehen sie ein zweites Mal: Wer langsamer wird oder rastet, erntet mehr.
- Ablauf: Seil hinab (3 s), hinlaufen, ernten bis die Hände voll sind (5 bis 6 s), zurück zum erreichbaren Aufzug, hinauf (4 s), ins nächste Lager tragen. Traglast: Holz 5, Stein 3, Nahrung 6, Kräuter 4. Am Seil klettert alle 0,9 Sekunden jemand los.
- Laufen unten 46 Einheiten/s, beladen 38, nach 25 Sekunden außer Atem nur noch 24.
- Sie kehren um, wenn sie das Seil beim aktuellen Tempo noch in 6,5 Sekunden einholen. Danach zu beschleunigen ist die Gefahr.
- Mehr als 130 Einheiten hinter dem letzten Aufzug und kein Einholen in Sicht: Warnung. Mehr als 420 hinter dem Schwanz oder im Frost: verloren.
- 380 Einheiten hinter der Mitte des Tiers ist eine Stelle endgültig vorbei. Bis dahin lohnt es sich, für sie anzuhalten.
- Das Horn ruft alle zurück und nimmt die Marken von allen Stellen bis 620 Einheiten voraus, damit niemand gleich wieder hinabsteigt. Von selbst kommen sie, wenn der Weg knapp wird und wenn Hunde oder Angreifer gemeldet sind. Danach gehen sie wieder zu den markierten Stellen, nach dem Horn nicht.
- Reisende (1 bis 3) lagern sichtbar am Weg und winken. Sind sie markiert, laufen sie zum Seil und klettern hinauf, auch zu einem Tier, das rastet, aber nur so viele, wie Betten frei sind. Oben gehören sie dazu. Rufen kann man sie auch, während das Zelt für sie noch gebaut wird: Sie warten darauf, und `SiteInfo::bed` sagt, wie lange noch. Ist kein Bett frei und keines im Bau, bleiben sie zurück, und das Spiel sagt es, einmal je Wegstück. `PeopleHud::next_bed` nennt den nächsten Schritt: ein Zelt, den Ausbau eines Zelts oder Hauses, ein Hochdeck, ein Haus anstelle eines Zelts, oder dass erst etwas weichen muss.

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
| `bleed` | bis 24 Nahrung, soweit Platz ist | 8 % Gesundheit, eine Wunde, die zwei Minuten blutet (weitere 1,2 %) | +66 | 80 s |
| `goad` | 20 s lang 1,5-faches Tempo, egal wie müde; steht auf, grast nicht. Rast beendet es | 4 % Gesundheit, ganz ohne Kraft gut 24 %: dann läuft es auf Kosten seines Lebens | +35 | 70 s |
| `offer` | siehe unten | ein Mensch | +120 | 100 s |

- Ohne fertigen Altar geht keine Tat. Eine Tat kann das Tier töten.
- **Frische Wunden:** Wer zur Ader lässt, solange eine Wunde offen ist, bekommt je offener Wunde nur 65 % der Nahrung und kostet das Tier 1,3-mal so viel (höchstens zwei zählen). `DeedsHud` nennt, was es jetzt bringt und nimmt. Mit einer offenen Wunde steigt die Laune nie über 56 %: Kraulen wäscht nichts ab.
- **Ein Leben geben:** Der Gewählte (sonst der mit der kleinsten Stimmung) geht zum Altar, kniet drei Sekunden, dann ist es geschehen. `calm`: Zorn null und 90 Sekunden kein neuer. `warmth`: Der Frost fällt 700 Einheiten zurück. `flesh`: +25 % Gesundheit und Sattheit. Verschwindet der Altar oder fällt der Gewählte herunter, ist es abgebrochen, und die Pause entfällt. Der Letzte wird nie gegeben.
- **Grausamkeit** (`MoodCause::Cruelty`) drückt die Laune, bis −34 %, und verblasst über etwa vier Minuten. Wer oft zusticht, lebt am Rand des nächsten Schüttelns.
- **Stufen** beginnen bei 195, 500 und 800 und enden 60 darunter. Je Wegstück steigt das Tier höchstens um eine, und eine erreichte bleibt mindestens bis zu dessen Ende: Der Weg nimmt die Reise ein. Vor der letzten geht es mindestens ein ganzes Wegstück lang blutrot. Wer Blut lässt, sooft es geht, ist auf Wegstück 2 befleckt, um das fünfte blutrot und um das siebte der Rote Koloss, jeder Vierte erst am Tor oder gar nicht.
- **Rot** sinkt um 24 Promille je Minute, aber erst zwei Minuten nach der letzten Tat und nur, solange das Tier satt (45 %), ausgeruht (35 %) und umsorgt ist (in der letzten halben Minute gekrault oder gebürstet).
- **Stufe 1:** Hunde folgen dem Tier. Leute arbeiten 10 % schneller. Kraulen hilft halb, das Tier heilt nur noch halb so schnell von selbst.
- **Stufe 2:** 3 % schneller. Pflanzen sättigen halb, ein zertretener Hund 6 %. Es heilt nicht mehr von selbst, Schütteln richtet 40 % mehr an. Opfer betrüben die anderen nur noch halb so sehr.
- **Stufe 3:** 8 % schneller. Müdigkeit und Kälte wirken nur noch zu einem Viertel. Pfleger trauen sich nicht mehr heran, Reisende knien am Weg und steigen nicht zu. Etwa alle 95 Sekunden verlangt es ein Leben und wartet 25 Sekunden (`demand`). Solange jemand zwischen den Häusern kämpft oder das Licht The Dry holt, und drei Sekunden danach, verlangt es nichts Neues (`CRAVING_WAITS`). Solange es bebt oder sich schüttelt, steht diese Frist. Jeder Feind, den es zertritt, hält es 20 Sekunden länger hin: Wer ihm Feinde vor die Hufe treibt, gibt weniger Freunde her. Gibt niemand eines, nimmt es sich selbst jemanden: zuerst am Boden vor seinem Maul, sonst den vordersten im Freien. Danach macht es sechs Sekunden lang nichts zornig, damit der Name gesagt werden kann. Wer schon zum Altar unterwegs ist, hält die Frist an.
- **Angreifer** fürchten es und kommen deshalb in größerer Zahl: Je Stufe ist die Gefahr 15, 30 und 50 % größer, und auch eine kleine Stadt zieht sie an (mindestens 20, 50 und 90 % dessen, was eine große anzieht). Ab Stufe 2 bleiben die Kleinen beim ersten Anblick bis zu zwei Sekunden stehen und starren, und sie verlieren etwas früher den Mut. Laufen sie nur deshalb, sagt es `FoesFlee::dread`: „They see what we have made of it, and run.“
- Wer auf Stufe 3 ankommt, erreicht das andere Ende (`ArrivedRed`).

## Pale Hounds und Stampfen

- **Wann:** Die Zeit bis zum nächsten Rudel (100 bis 190 s) läuft, wenn der Frost näher als 1400 Einheiten ist, eine Blutspur liegt oder das Tier mindestens Stufe 1 hat. Sonst zählt ab dem zweiten Wegstück nur jeder vierte Schritt, nachts jeder zweite. Nach zwei Rudeln hintereinander greift erst jemand anderes an. Wie jede Gefahr halten sie den Rhythmus der Angriffe ein (siehe dort). Sie bleiben auf Gras und Fels. Wer zügig geht, trifft im Schnitt knapp ein Rudel je Reise, auf dem roten Weg zwei.
- **Ablauf:** Geheul (`HoundsComing`), nach 5 Sekunden sind 4 bis 7 Hunde 800 Einheiten hinter dem Tier auf der Straße, bei normalem Schritt gut 30 Sekunden später sind sie da, im Stand nach 20. `HoundsHud::coming` zählt vom ersten Ton bis zum ersten Biss. Sind sie fort und droht kein Angriff, legen alle die Waffen weg. Sie fliehen, wenn die Hälfte tot ist, 40 Sekunden nach der Ankunft, wenn sie das Tier in 90 Sekunden nicht einholen, oder vor einem Feuer auf der Straße.
- **Beine:** Das Rudel greift in Wellen an. Alle laufen zugleich hinein, springen, beißen (je 0,9 % Gesundheit) und sammeln sich wieder unter dem Bauch, außer Reichweite eines Stampfens. Von selbst gerät keiner unter die Hufe: Ohne Antwort geht das bis zum Ende so weiter.
- **Menschen am Boden** gehen vor, und bei ihnen wartet kein Hund auf die anderen. Wer gebissen wird, lässt die Last fallen und rennt. Der zweite Biss tötet. Wer unter 60 % Leben hat, geht nicht wieder hinunter. Vom ersten Geheul an steigt niemand mehr hinab, und wer unten ist, läuft von selbst zum Seil. Seile klettern Hunde nicht hinauf.
- **Reisende am Weg** sind ebenso Beute, wenn ihr Lager näher als 330 Einheiten am Tier ist. Der erste Biss wirft sie nieder, drei Sekunden später tötet der zweite: Zeit für ein Stampfen oder das Seil. Kommt niemand zu Hilfe, sagt `TravellersTorn`, wer da gewartet hat, und die Stadt trauert.
- **Das Kalb** ist leichter zu beißen als der Koloss: Läuft eines mit, geht jeder zweite Hund darauf los.
- **Stampfen** (`stomp`): Das Tier bleibt stehen, 0,5 Sekunden später kommen die Vorderhufe herunter und zermalmen alles zwischen 50 und 190 Einheiten vor der Mitte. Kostet 2,5 % Kraft, 8 Sekunden Pause. Eigene Leute dort werden nur umgeworfen. Zwei auf einmal lassen die Stadt jubeln. `HoundsHud::in_reach` zählt, wen ein Schlag jetzt träfe.

## Angriffe

Regeln in `raids.rs` (wer kommt wann), `foes.rs` und `wyrm.rs` (was sie tun), `defense.rs` (was die Leute tun), `blows.rs` (was das Tier tut), `battle.rs` (Geschosse, Treffer, Beute). Was die Arten unterscheidet, steht je Art in einer Zeile von `tuning/foes.rs`, wer eine Landschaft angreift, in `LandSpec::raiders`.

- **Wann:** Wegstück 1 der ersten Reise ist friedlich, auf dem zweiten kommt immer ein Angriff. Danach bleibt etwa jedes achte Wegstück still, vom fünften bis zum siebten kommen manchmal zwei. Vor dem Tor wartet immer etwas: Auf dem letzten Wegstück führt ein Großer den Angriff an. Er wird so früh geplant, dass bis zum Tor noch 1500 Einheiten bleiben (`GATE_IN_TIME`). Ab dort wartet er nicht mehr, bis wir Atem geholt haben, nur noch auf das Ende eines anderen Kampfes, und näher als 850 (`GATE_LAST_CALL`) wird niemand mehr angesagt. Vorher kam es vor, dass die Erde bebte oder ein Karren anrollte und wir schon im Tal waren. Wo der Wurm wartet, kommt sonst niemand. In manche Landschaft geht der Clan nicht hinein (`Raiders::roams`): Wer uns verfolgt, kehrt an ihrer Grenze um (`ClanStaysBehind`), auch ein angesagter Angriff fällt aus, und die Gefahr des Wegstücks gehört denen, die dort wohnen.
- **Rhythmus:** Nach jeder Gefahr, Hunde mitgezählt, sind 60 Sekunden Ruhe, auf den letzten beiden Wegstücken 35. Nichts Neues beginnt, solange eine Begegnung nah ist, und 15 bis 45 Sekunden danach. Auch solange das Tier erschöpft daliegt oder im Frost steht, sagt sich nichts an, und danach hat es dieselbe Ruhe wie nach einem Kampf.
- **Ansage:** 20 bis 25 Sekunden, bevor die Ersten am Tier sind (`RaidComing`). Auf der Straße sieht man sie vorher. Von da an misst `RaidHud::ticks` ihren Abstand in Zeit, gerechnet mit dem normalen Schritt: Wer eilt, sieht die Uhr stehen, wer rastet, sieht sie doppelt so schnell laufen, aber sie springt nie. Nur ein Feuer auf der Straße stellt sie zurück, weil alle davor warten müssen.
- **Späher:** In drei von vier Reisen ist der erste Angriff nur ein Kundschafter des Clans (`RaidHud::scout`). Er ist flink, stiehlt und läuft. Entkommt er, ist der nächste Angriff ein Viertel stärker.
- **Wie schwer:** Jedes Wegstück hat ein Budget an Gefahr (12, 25, 44, 68, 96, 131, 162), jede Art einen Preis (Reaver 4, Schütze 3, Krähe 1, Butcher 9, Troll 10, War cart 12). Eine Stadt mit 8 Leuten zieht nur 45 % davon an, eine mit 16 alles: Wo wenig zu holen ist, kommen wenige. Erst wird ein Anführer gekauft, nie zweimal hintereinander dieselbe Art, vom Rest seine Begleitung. Weniger als drei sind es nie, ab dem sechsten Wegstück vier. Mehr als zwölf zu Fuß stehen sich im Weg: Was übrig bleibt, kauft einen Wagen und weitere Butcher. Anführer, Bande, dieser Nachkauf und die Chance, von vorn zu kommen (35 %), stehen je Landschaft in `tuning/lands.rs`.
- **Gruppen:** Reavers und Schützen kommen in bis zu drei Gruppen, von hinten im Abstand von 4,5 bis 7,5 Sekunden, von vorn von 7,5 bis 11. Kein Schlag trifft sie alle, man muss den Moment wählen.
- **Zwei Wellen:** Auf den letzten beiden Wegstücken kommt ein Angriff von mindestens sieben in zwei Wellen, zuerst der Anführer mit der Hälfte der Bande, nach 28 bis 38 Sekunden der Rest (`MoreComing`). Ist die erste früher geschlagen, sind die anderen nach vier Sekunden da. Sie bringen neuen Mut mit: Die Zählung beginnt von vorn.
- **Reihenfolge:** Nie führt zweimal hintereinander derselbe einen Angriff an. War bis zum vierten Wegstück noch keine Bande da (ein Späher zählt nicht, Schützen allein auch nicht), greift dort bestimmt jemand an.
- **Ende:** Sind nur noch zwei Fünftel übrig, verlieren sie den Mut, ist ihr Anführer gefallen, schon bei zwei Dritteln. Krähen zählen dabei nicht: Dass sie auffliegen, nimmt niemandem den Mut. Und keiner läuft, bevor alle das Tier gesehen haben und der Anführer zwei Hiebe, Schüsse oder Würfe getan hat. Nach 70 Sekunden haben sie genug, mit einem Anführer, der noch nicht gekämpft hat, nach 140. In einer Stadt ohne einen einzigen Posten für Wachen oder Schützen gibt es wenig zu fürchten: Ab dem vierten Wegstück halten sie dort durch, bis nur noch jeder Achte übrig ist. Ging niemand verloren, ist die Stadt stolz und feiert.
- **Nachzügler:** Wer zehn Sekunden lang vor einem Feuer auf der Straße steht oder weiter als 385 Einheiten zurückliegt, ohne näher zu kommen, gibt auf. Wer uns einmal verloren hat, muss in dieser Zeit wieder heran sein. Nur hinter einem Anführer, der noch nicht gekämpft hat, halten alle durch. Ein Späher, der so umkehrt, hat nichts gesehen und nichts zu erzählen.
- **Zählen:** `WarHud` trennt, wer zwischen den Häusern ist, wer am Seil hängt, wer unten am Tier und wer noch zu weit weg ist, um gesehen oder getroffen zu werden.
- **Beute:** Erschlagene haben oft etwas dabei (Reaver in 28 % der Fälle 5 Stück, Große immer 8 bis 12), zuerst Nahrung, solange die Stadt zu wenig hat. Gestohlenes gibt es zurück, wenn der Dieb noch zu fassen ist.

| Art | Leben | Verhalten |
| --- | --- | --- |
| Reaver | 3 | läuft 39 Einheiten/s, wirft bei einem Lager oder einer schwach bewachten Stelle den Haken, klettert in 5,5 Sekunden hoch. Oben geht er auf Leute los (45 %), stiehlt 14 Stück (25 %) oder legt bis zu drei Feuer (30 %). Verstecken sich alle, zündet er an, was da ist. Wer jemanden erschlagen hat, geht in zwei von fünf Fällen wieder, auf den ersten drei Wegstücken fast immer: Die ersten Angriffe sind eine Warnung |
| Schütze | 2 | hält sich 265 bis 320 Einheiten hinter oder 345 bis 400 vor dem Tier, acht Pfeile im Köcher. Bei Eile kommt er kaum mit und trifft nichts |
| Butcher | 14 | geht neben den Vorderbeinen her und haut ihnen 2,4 % Gesundheit je Hieb ab. Wer ihn mit den Hörnern trifft, wirft ihn zurück und nimmt ihm samt Sturz 6 Leben: Er steht wieder auf, und zwei Stomps braucht es dann immer noch |
| War cart | 16 | bis zu zwei Harpunen. Jede Kette bremst um 22 %, bis zwei freie Hände sie in 4,5 Sekunden losschlagen oder Eile sie in 15 zerreißt. `CartHud` sagt, was davon gerade geschieht, wie viel Eile noch fehlt (`tears_in`), und `BeastHud::haste`, wie lange die Kraft dafür reicht |
| Krähe | 1 | pickt viermal nach Leuten oder Vorräten, dann fliegt sie davon |
| Troll | 12 | steht in den Felsenhöhen am Weg, nie woanders, und wirft alle fünf Sekunden einen Felsbrocken, am liebsten auf Hohes und Breites. 20 Nahrung auf einmal über Bord, und er setzt sich hin und isst. Er wohnt dort und läuft nie weg |
| Hushed | 2 | nur in der Fallen City, siehe dort. Blind, klettert ohne Haken in vier Sekunden, geht zu dem, der Lärm macht, sonst zum Nächsten, ein Hieb nimmt 40 % Leben |
| Ringer | 12 | steht in der Fallen City am Weg und schläft. Wach läutet er, schlägt aber nie zu |

**Wer am Weg wohnt** (`FoeSpec::dwells`, Troll und Ringer), kommt nicht zum Tier, sondern steht schon da, der Troll 1120 Einheiten vor dem Ort der Ansage (`DWELLS_AHEAD`), der Ringer an einem festen Ort des Wegstücks. Der Troll führt einen Angriff nur an, wenn diese Stelle in seiner Landschaft liegt, auch wenn das Tier noch in der davor ist. Hinter einer Gabelung, die noch nicht entschieden ist, steht niemand. Wer eilt, ist früher bei ihm, und die Uhr des Angriffs rechnet das mit.

**Ein neuer Gegner** braucht:

1. `FoeKind` in `api.rs`, ganz hinten, und eine Zeile in `FOES` (`tuning/foes.rs`). Ohne eine Antwort auf jedes Feld übersetzt es nicht: ob er anführt, in der Bande, im Schwarm oder allein kommt, was Hörner, Gebrüll, Bogen und Balliste bei ihm bewirken, wie schnell er ist, von wo er kämpft und ob er blind ist.
2. Sein Verhalten in `foes.rs` (Zweig in `phase_foes`) und seinen Platz am Tier in `send_in` (`raids.rs`). Beides verlangt der Compiler.
3. Einen Platz in `leaders`, `band` oder `reserve` seiner Landschaft (`tuning/lands.rs`), sonst kommt er nie. Eine Begegnung ruft ihn mit `Threat::Band(Art, Anteil)`.
4. Von Hand: `View::hunted` und `strike` der Bots (`crates/cli/src/player`), `tests/pilot/war.rs`, dazu Bild und Texte ([etappen.md](etappen.md)).

Späher, der Zurückgekehrte und die Überläufer sind immer Reavers: Sie gehören zum Clan, nicht zur Landschaft.

Wo sie gern hochkommen (bei Feuerstelle und Lagern, weniger bei Wachhäusern), sagt `Placement::weak_spots`. Beim Setzen eines Postens hängen dort Haken an Seilen im Fell (`reach.ts`).

**Carrion Wyrm** (60 Leben), einmal je Reise auf Wegstück 5, 6 oder 7. Kommt etwas dazwischen, wartet er auf dem nächsten. Solange er da ist, kommt das Tier nicht vorbei, holt aber Atem. Ablauf: Beben, Hervorbrechen, Wiegen (2,5 bis 4,5 s), Ausholen (3 s), Schlag. Nach zwei Schlägen gräbt er sich unter die Füße und rammt den Bauch, dann beginnt es von vorn. Er schlägt nach dem Hals (5 % Gesundheit) oder nach dem vordersten Menschen und Gebäude.

- Horn Toss im Ausholen nimmt ihm 18 und lässt ihn taumeln, zu jeder anderen Zeit nur 3. `WyrmHud::toss_now` sagt, wie lange ein Befehl jetzt noch trifft.
- Stomp, wenn er unter den Hufen ist, nimmt ihm 14, ein Tritt aus dem Liegen 7. `stomp_now` gilt genau so lange, wie ein Befehl ihn trifft, `stomp_soon` sagt vorher, wann es so weit ist. Bolzen nehmen 5, Pfeile 1.
- Solange er den Weg versperrt, kriecht der Frost nur mit einem Drittel seines Tempos: Der Wurm soll gewinnen, nicht das Eis. Vor seinem heißen Blut weicht der Frost 20 Sekunden zurück (`FrostShies::blood`).
- Besiegt macht er das Tier satt und stark (je 35 %). Wer nichts tut, wird ihn nach sechs Schlägen los, aber ohne Lohn (`WyrmLeaves`).

## Schläge des Tiers

| Befehl | Wirkung | Preis | Pause |
| --- | --- | --- | --- |
| `Stomp` | 7 Schaden allen um die Vorderhufe (50 bis 190) | 2,5 % Kraft | 8 s |
| `Toss` | 8 Schaden den vier Vordersten vor dem Kopf (225 bis 430), Menschengroße fliegen davon. Ein Butcher ist zu schwer dafür: 4 | 2 % Kraft | 20 s |
| `Roar` | Krähen fliehen, Angreifer und Hunde im Umkreis von 620 stehen 4 Sekunden starr. Beendet nur, was schon wankt: wenn höchstens 15 Punkte mehr übrig sind, als sie von selbst laufen ließen | 2,5 % Laune | 40 s |
| `Stomp`, erschöpft | ein Tritt aus dem Liegen: 4 Schaden, nur denen direkt an den Vorderbeinen (66 bis 150) | 1,5 % Gesundheit | 12 s |
| `Roar`, erschöpft | heiser: dasselbe im Umkreis von 310 | 1,5 % Gesundheit | 60 s |
| `ShakeOff` | wirft 40 % der Kletterer und 20 % der Feinde zwischen den Häusern ab. Der Stadt schadet es wie 80 % eines Schüttelns im Zorn, festgehalten drei Zehntel davon | 5 % Kraft, 7 % Laune | 60 s |

**Ein Schlag hält sein Versprechen:** `BlowsHud` zählt, wen ein Befehl jetzt träfe, und genau die trifft er, auch wenn sie beim Ausholen weiterlaufen. Jeder Schlag nimmt einem Angriff die Spitze, keiner beendet ihn allein. Ein erschöpftes Tier hat keine Kraft mehr, aber es ist nicht wehrlos: Es tritt und brüllt aus dem Liegen, auf Kosten seiner Gesundheit, nur nie mit dem letzten Rest davon. Horn Toss und Abschütteln verweigert es. Ein bebendes stampft noch und wird dabei 13 % seines Zorns los, alles andere verweigert es. Brüllen kann es sonst immer. `BlowsHud::refused` sagt, welche Schläge es gerade verweigert.

## Verteidigung

- **Wachen** laufen auf dem Rücken Streife, auch wenn ihr Haus auf einem Hochdeck steht, und empfangen Kletterer an der Kante, zuerst die neben einem Nest: Schützen haben keine Schilde. Ein Schild hält 65 % jedes Hiebs ab.
- **To arms!** (`Arms`) ruft freie Hände und Sammler. Sie treffen ein Viertel so oft wie Wachen und langsamer: Sie halten auf, bis Wachen und Schützen da sind. Ist der Angriff vorbei, legen sie die Waffen von selbst weg.
- Alle anderen arbeiten weiter, bis ein Feind auf 75 Einheiten heran ist, und verstecken sich dann. Wer nichts zu tun hat, geht schon in Deckung, wenn Schützen unten stehen. Wer angegriffen wird, wehrt sich.
- **Schützen** schießen zuerst auf Kletterer, dann auf fremde Schützen. Pfeile werden vorgehalten und können danebengehen: 62 % sitzen, bei rennenden Reavers 38, bei Hunden und dem Späher 20. Die Balliste spart ihre Bolzen für Große.
- **Der Pechkessel** gießt, sobald sein Pech heiß ist und jemand in Reichweite über die halbe Flanke hinaus ist, auf alle dort zugleich (3 Schaden). Von unten sieht niemand, wo Pech kocht: Kletterer meiden ihn nicht.
- **Niemand kämpft im Schlaf:** Wachen und Schützen wachen auf, wenn eine Gefahr angesagt wird, und essen dann erst, wenn es sein muss.
- Sind Reavers oder der Wurm unten und näher als 220 Einheiten, steigt niemand mehr hinab. Wer schon unten ist, muss gerufen werden: Reavers gehen auf jeden los, den sie im Umkreis von 330 Einheiten sehen, und auf offener Straße trifft ein Hieb 1,7-mal so schwer.

## Wunden, Tod, Feuer

- **Leben:** Unter 60 % humpelt jemand und arbeitet bis zu 45 % langsamer, unter 30 % geht er zu Boden und schleppt sich ins Bett, es sei denn, er ist am Verhungern: Dann isst er zuerst. Dort heilt er in etwa einer Minute so weit, dass er aufsteht (72 %), am Feuer in der doppelten Zeit. Eine Pflegerin mit einem Kraut bringt auf einen Schlag 34 %. Hunger zehrt bis auf 42 % hinunter. Ein Sturz vom Rücken kostet 14 bis 33 %, ein Hundebiss 52 %.
- **Tote** bleiben liegen. Freie Hände hüllen sie ein, tragen sie zum Seil und lassen sie hinab, am Weg bleibt ein Steinhügel. Unter den Häusern darf dabei nicht gekämpft werden. Tote Angreifer gehen über Bord.
- **Trauer:** Wer ein Gespräch zu Ende führt und noch niemanden hat, findet einen Freund. Stirbt der, verliert er ein Viertel der Stimmung, kniet am Toten und trauert zwei Minuten.
- **Unbestattet:** Nach einer Minute kommen zwei Krähen, und die Stimmung aller sinkt je Totem um 9 %.
- **Feuer** wächst ohne Löschen in gut einer halben Minute zur vollen Höhe, mit viel Holz im Lager deutlich schneller, in der Kälte langsamer. Ab 42 % muss jeder hinaus, ab 55 % springt es auf Nachbarn im Umkreis von 12 Einheiten über, auch auf das Deck darüber. Bis zu vier freie Hände löschen, aber wer nichts mehr im Magen hat, isst erst. Die Feuerstelle verkohlt, brennt aber nie ab.
- **Buch der Namen** (`Record::book`): alle, die mitgezogen sind, mit letztem Beruf, Wegstück und Todesart.

## Das graue Fieber

Regeln in `illness.rs`, Zahlen in `tuning/illness.rs`. Es ist ein eigener Wert am Menschen (`Resident.ill`, 0 bis 100 %) und nie eine Wunde: Kranke bluten nicht und zählen nicht als verwundet. Erst auf dem Höhepunkt zehrt es am Leben.

- **Woher:** ein Lager, in dem jemand hustet (ab Wegstück 3 knapp jedes dritte mit mehreren Leuten, danach zwei Wegstücke lang keines), die Arznei vom Pestkarren oder Tote, die länger als eine Minute auf dem Rücken liegen. Von selbst bricht es höchstens einmal auf zwei Wegstücken aus, nie auf den ersten beiden, nie in der letzten Minute vor einer Grenze, im Kampf, während das Tier bockt oder solange jemand auf uns hört (`fever_may_begin`).
- **Man weiß es vorher:** `SiteInfo::ill` nennt den Hustenden, bevor man ruft, er sitzt abseits der anderen. Wer die Leute holt, bekommt Hände und das Fieber.
- **Verlauf:** Wer sich ansteckt, weiß es rund 80 Sekunden lang nicht, steckt aber schon andere an. Ab 20 % hustet er, und alle wissen es (`FellIll`, mit dem, von dem er es hat). Auf den Beinen steigt es in gut zwei Minuten bis 100 %, ab 60 % legt man sich hin, im Kampf erst ab 85 %. Wer daliegt und allein ist, bei dem steigt es halb so schnell weiter, und bei 100 % reicht das Leben noch knapp zwei Minuten. Kranke arbeiten bis zu 40 % langsamer und steigen nicht hinab.
- **Ansteckung:** unter einem Dach oder näher als 16 Einheiten auf derselben Ebene, 1,5 % je Sekunde und Kranken, beim Pflegen 2 %. In einem Angriff und solange das Tier bockt ruht sie. Gewürfelt wird nur, wenn wirklich ein Kranker neben einem Gesunden ist. Wer gesund wird, ist bis zur übernächsten Grenze gefeit.
- **Niemand wird allein gesund.** Was hilft:

| Hilfe | wirkt | kostet |
| --- | --- | --- |
| Jemand sitzt am Bett (`Act::Watch`) | Das Fieber sinkt langsam. Der engste Freund kommt von selbst, bei schwerem Fieber auch von der Arbeit weg | Er atmet dieselbe Luft |
| Kräuter | Ein Pfleger geht schon zum ersten Husten: dort genügt ein Kraut, bei 60 % sind es drei | Kräuter und Zeit, die dem Tier fehlen. Wächst der Zorn, geht das Tier vor |
| Gelber Lappen (`Isolate`) an Zelt, Cabin, House oder Longhouse | Wer hustet, zieht ein und steckt niemanden mehr an. Das Fieber brennt in zweieinhalb Minuten aus, steigt bis dahin aber weiter: Ab etwa 88 % kommt der Lappen zu spät, dann retten nur Kräuter | Die Gesunden aus dem Haus haben kein Bett, einer von uns muss vor der Tür sitzen, und kein Reisender steigt herauf (`Hindrance::Rag`) |
| Infirmary | drei Betten, das Fieber steigt dort nicht und ist nach hundert Sekunden vorbei | der Ausbau und ein Pfleger, der dem Tier fehlt |

- **Der Rat** nennt genau ein Haus: möglichst viele Kranke bekommen ein Bett, möglichst wenige Gesunde verlieren eines (`best_for_rag`). Sind genug Betten abseits, nennt er keines mehr. Ist der Letzte gesund, kommen alle Lappen von selbst herunter (`FeverOver`).
- **`FeverHud::more`** zählt, wer in der nächsten Minute zu husten beginnt. Das ist abgelesen, nicht geschätzt.
- **Wer allein geht:** Liegt jemand mit mehr als 80 % und wenig Mut ohne Hilfe da, faltet er seine Decke (`BlanketFolded`). Zwanzig Sekunden später steigt er hinab, wenn ihm bis dahin niemand hilft, damit sich niemand mehr ansteckt. Anderthalb Wegstücke weiter steht er gesund am Weg und kommt wieder mit, oder dort liegt ein Steinhügel mit unserer Decke, eins so oft wie das andere (`MetAgain`).
- **`lazar_house`** steht nur am Weg, wenn bei uns jemand hustet. Wer bei der Schwester bleibt, ist aus dem Spiel, jeder Zweite kommt im Frühjahr nach (`CameInSpring`, erst am Ende). Nimmt man sie mit, wird unter dem Lappen und in der Infirmary jeder doppelt so schnell gesund, und sie selbst wird nie krank.

## Weg, Frost, Ende

- 8 Wegstücke. Alle Zahlen einer Landschaft stehen in ihrer Zeile von `LANDS` (`tuning/lands.rs`), die Regeln fragen nach Eigenschaften, nie nach dem Namen. Weideland 2800 bis 3900 Einheiten, flach. Felsenhöhen 1600 bis 2250, steil (20 bis 40 % mehr Kraftverbrauch), kein Gras, wenig zu essen, viel Stein und Kräuter, und Trolle: hart, aber kurz. Ruinen 1800 bis 2600, bis 15 % steil, viel Stein, Balken, etwas Nahrung, wenig Gras und immer Reisende. Das erste ist immer Weideland mit leichtem Anfang. Der Startwert wählt einen von sechs (`OPENINGS`): andere Vorräte, anderer Reichtum, andere Reihenfolge von Holz, Beeren und den ersten Reisenden.
- In den ersten beiden Wegstücken wächst die Stadt, darum liegt dort nie mehr als 1400 Einheiten hinter einem Hain der nächste, auch über die Gabelung hinweg. Wer markiert, was da ist, steht so gut wie nie eine Minute lang ohne Holz und ohne Baustelle da.
- An jeder Gabelung zwei Wege durch zwei verschiedene Landschaften: nie die, in der man ist, und nie die davor, damit drei Wegstücke hintereinander drei Landschaften sind (`lands_ahead` in `route.rs`). Bleiben so keine zwei übrig, darf zuerst die vorige wieder vorkommen, dann die eigene. Von sechs Landschaften bleiben also vier, und zwei davon werden gezogen. Was unsere Stadt dort erwartet, sagt `ForkOption::catch`. An der ersten Gabelung nur Landschaften mit `early`: Dort wächst die Stadt noch und braucht Holz. Die Zeit im normalen Schritt (`ForkOption::ticks`), die Steigung, das Gras (`grass`), wofür die Landschaft bekannt ist (`known`) und was man von weitem sieht (`signs`) stehen immer da, die Zeichen aber nur, wenn sie nicht für beide Wege gelten: Rauch heißt Reisende, Krähen ein Viertel mehr Gefahr bei Angriffen, Ruhe 30 % weniger, und in manche Landschaft folgen uns keine Hunde. Den genauen Ertrag kennt nur ein besetzter Ausguck.
- Die Gabelung kommt 500 Einheiten früher in Sicht als eine Fundstelle. Entschieden ist sie, wenn das Maul den Wegweiser erreicht (340 Einheiten vor der Mitte des Tiers), dann werden auch die Fundstellen dahinter sichtbar. Ohne Wahl geht das Tier hungrig zum Gras, müde um das Steile herum, sonst den kurzen Weg.
- Fundstellen verteilen sich nach der Reichhaltigkeit des Wegstücks (0 bis 3 je Rohstoff, das zeigt der Ausguck), ohne lange Serien. Auf vier von fünf Wegstücken lagern Reisende, ein- bis dreimal (`LandSpec::travellers`, `camps`).
- **Frost:** startet 2400 Einheiten hinter dem Schwanz, 13 Einheiten/s, alle gut vier Minuten 1 schneller. Was er vor dem Wurm verliert, holt er damit im letzten Drittel wieder auf. Überall gilt eine Zahl, der **Vorsprung** (`FrostHud::lead`): wie lange er bis zum Schwanz brauchte, wenn das Tier stehen bliebe, am Anfang gut drei Minuten. `trend` sagt über einige Sekunden gemittelt, ob er aufholt. Auch was Begegnungen und ein Opfer am Frost ändern, steht in dieser Zeit. Unter 45 Sekunden kommt die Warnung, und das Bild wird winterlich (`winter`). Ab 33 Sekunden beißt die Kälte: Hunger und Müdigkeit steigen, ab 30 % Kälte ruhen die Gärten, und das Tier leidet. Ist er da, stirbt das Tier in etwa zweieinhalb Minuten, und alle 20 Sekunden erfriert jemand. Weiter als bis unter das Tier rollt er nicht: Mit Eile kommt man wieder heraus.
- **Die Straße verbrennen** (`burn_road`): Holz kauft Vorsprung. 25 Holz beim ersten Mal, 6 mehr für jedes weitere Mal auf dieser Reise (der Frost gewöhnt sich daran, erst im Tal beginnt es von vorn), dann 90 Sekunden warten. Früher galt an jeder Grenze wieder der erste Preis: Dann war es immer richtig, gleich dahinter ein Feuer zu legen, auch ohne Not. Die Glut kommt vom Herd, und der geht nie aus: Es geht jederzeit, auch im Kampf, im Stehen und wenn das Tier erschöpft daliegt. Hinter dem Schwanz steht 20 Sekunden lang eine Feuerwand (Mitte bei −295, 65 zu beiden Seiten) und bleibt auf der Straße zurück. Der Frost weicht binnen vier Sekunden um 25 Sekunden Vorsprung zurück und kommt von dort wieder. Hunde, die von hinten kommen, kehren vor dem Feuer um; findet das ganze Rudel die Straße brennend, gibt es auf. Angreifer am Boden warten davor, bis es heruntergebrannt ist, und der Countdown rechnet das mit. Führt sie niemand Großes an, geben sie nach zehn Sekunden auf. Wer darin steht, nimmt jede Sekunde 3 Schaden: Bogenschützen hinter dem Schwanz, ein Kriegswagen an seiner Kette. Gegen alles, was vorn, an Seilen, an Bord oder schon an den Beinen ist, hilft es nicht. Unsere eigenen Leute kennen den Weg daran vorbei. **Ohne Holz** brennt zuerst der gute Stuhl, falls einer am Feuer steht (`BurnHud::chair`). Danach kann ein Gebäude ins Feuer, aber nur in echter Not: wenn das Tier erschöpft daliegt oder der Vorsprung unter 45 Sekunden ist. Es trifft, was am nächsten am Schwanz steht und entbehrlich ist, nie Feuerstelle, Seilaufzug, Altar oder ein Hochdeck, das etwas trägt. Alle kommen heraus, aber wer dort gewohnt hat, hat kein Bett mehr, und die Stadt trauert. Ein Haus brennt wie das Holz, das in ihm steckt (`BURN_TIMBER`, `BurnFuel`). Ist das weniger, als das Feuer jetzt kostet, weicht der Frost nur um diesen Teil zurück, und die Wand steht nur so lange, mindestens sechs Sekunden: ein Zelt beim ersten Feuer 10 statt 25 Sekunden Vorsprung und 8 statt 20 Sekunden Feuer. Angreifer geben davor also nicht auf, denn das tun sie erst nach zehn. Beide Testspieler hatten vorher gemerkt, dass ein Wegwerfzelt am Schwanz doppelt so viel brachte wie sein Holz und den stärksten Angriff der Reise beendete. Der Befehl muss die Nummer aus `BurnHud::fuel` nennen, damit niemand aus Versehen sein Haus verbrennt; reicht das Holz inzwischen, bleibt es stehen. `BurntForRoad` sagt, welches es war, und es zählt nicht als verloren. Damit das selten nötig ist, lassen Ausbesserungen das Holz für das nächste Feuer liegen, solange der Vorsprung unter anderthalb Minuten ist. `DeedsHud::burn` nennt Preis, Wartezeit, Gewinn, ein Hindernis und wie viele Verfolger ein Feuer jetzt aufhielte (`holds`), der Kopf des Bildes Ort und Restzeit (`RoadFire`, `RoadFireX`).
- **Das Tal beginnt am Tor:** Auf dem letzten Wegstück endet die Landschaft 590 Einheiten vor dem Ende (`Leg::land_ends`). Dahinter ruft kein Wald, steht kein Wasser und brennt keine Sonne, auch nicht, wenn wir von dort weiterwandern.
- **Punkte** (`Outcome::tally`) bekommt jede Reise, auch eine verlorene: 25 je Wegstück, 40 je lebendem Menschen, 10 je beantworteter Begegnung, 5 je erfülltem Wunsch, 10 je überstandenem Angriff, 100 für den Wurm. Nur was ankommt, zählt dazu: Zustand des Tiers (bis 400, die Hälfte davon Gesundheit), Gebäude (12, ausgebaut 24), Vorräte und Vorsprung (bis 180). Nach dem Weiterwandern addieren sich die Reisen; Blätter gibt es für jede einzeln.
- **Ankunft:** Ab 1050 zwei Blätter, ab 1550 drei. Danach kann man weiterwandern. Der Winter im Tal ist dann vorbei (`winter` in `sim.rs`): Es ist Morgen, denn im Tal scheint immer die Sonne, und die Nacht soll danach nicht plötzlich da sein. Alle sind gesund, satt und ausgeschlafen, niemand blüht mehr, die Dächer sind sauber, das Tier hat mindestens 90 % Gesundheit, und im Lager liegen mindestens 70 Nahrung, 30 Holz, 10 Stein und 8 Kräuter, soweit Platz ist. Es folgen acht neue Wegstücke mit 5200 Einheiten Vorsprung, und jedes Mal ist der Frost 5 % schneller und die Gefahr je Wegstück um 6 größer. Ein friedliches erstes Wegstück gibt es nicht mehr: Keines ist ruhiger als das dritte der ersten Reise. Schwer wird es vor allem, weil die Stadt von Anfang an voll und schwer ist.
- **Niederlage:** Tier tot oder niemand mehr da. `Outcome::cause` sagt, woran es lag: was dem Tier in den letzten anderthalb Minuten am meisten Gesundheit genommen hat (Frost, Hunger, Erschöpfung, zu viel Last, eigene Wunden, Äxte und Speere, Hunde).

## Himmel

Regeln in `sky/`: `day.rs` (die Uhr), `weather.rs` (die Front), `storm.rs` (Böen, Sand, Regen, Brüllen im Nebel), `evening.rs` (Schlaf des Tiers, Abendkreis), `light.rs` (das einzelne Licht am Weg). Jede Zahl steht in `tuning/sky.rs`, was die Oberfläche braucht, in `Hud.sky`.

- **Der Tag** hat 3300 Schritte: Morgen 300, Tag 1800, Abend 300, Nacht 900. Jede Reise beginnt am Morgen. Dunkel wird es in den letzten 200 Schritten des Abends, hell in den letzten 200 der Nacht (`SkyHud::night`, 0 bis 1000). `DayTurns` sagt jeden Wechsel an und zählt beim Einbruch der Nacht die Lampen, für jeden Lebenden eine.
- **Auf dem letzten Wegstück** richtet sich die Uhr nach unserem Weg: Wer eilt, dem vergeht die Nacht schneller, und nach drei Fünfteln der Strecke ist es Tag und bleibt es. Man kommt also immer im Licht an. `SkyHud::left` ist dort 0, weil niemand sagen kann, wie lange die Nacht noch dauert.
- **Was sich ändert**, fragen alle Regeln an einer Stelle (`climate.rs`): `climate().of(SkyPower::Aim, …)` für Sicht, Seil, Zielen, Feuer, Garten, Schwanken, Tempo, Kraft, Hunger, Erholung und Lärm. Keine Regel fragt nach Nacht oder Regen. Kommt etwas dazu, das ebenso wirkt, zum Beispiel die Hitze einer Landschaft, gehört es in `Sim::climate`. Was der Himmel gerade verändert, steht in `SkyHud::effects`.
- **Jede Restzeit** (`begins`, `ends`, `gust`, `torn`, `circle`, `sleeps`) gilt für das Tempo, das das Tier gerade hält, und wird mit jedem Schritt neu gerechnet. Tests lesen sie ab und warten, ob sie stimmt.

### Nacht

- **Rast ist nachts 40 % mehr wert.** Schläft das Tier in einer Nacht keine 25 Sekunden (es liegt, ob aus Müdigkeit oder weil es soll), kostet jeder Schritt danach 8 % mehr Kraft, je Nacht in Folge, höchstens dreimal (`SkyHud::sleepless`). `SkyHud::sleeps` sagt, wie viel ihm heute noch fehlt. Eine gute Nacht macht alles davon wieder gut. Wer seine Rast in die Nacht legt, gewinnt also, wer nie nachts rastet, zahlt jede Nacht mehr.
- **Die Leute** gehen nachts zu Bett, sobald sie unter 60 % Ruhe haben. Wachen, Schützen und Späher schlafen davor, in den letzten 90 Sekunden des Tages. Eine markierte Stelle geht vor: Nachts erntet, wer will, mit müden Leuten.
- **Sicht** 900 → 630 Einheiten, mit Späher 2200 → 1540, nie unter 620 (`READY_AHEAD`), sonst öffnete sich eine Begegnung ungesehen. Was einmal gesehen wurde, bleibt es (`Route::seen`), auch wenn der Späher schläft oder Nebel kommt.
- **Alle treffen schlechter** (× 0,7), Freund und Feind, außer es brennt etwas: Feuer gibt Licht.
- **Angreifer sind Fackeln:** `RaidHud::known` ist `false`, Art und Zahl fehlen, bis die Ersten 330 Einheiten nah sind oder ein Späher wacht. Die Ansage kommt so früh wie am Tag. Drei erkennt man immer (`unmistakable`): den Wurm, weil die Erde bebt, die Herons an Laternen so hoch wie Masten und die Hosts, weil sie summen.
- **Hunde** streifen nachts doppelt so oft umher.
- **Der Abendkreis:** Steht das Tier am Abend oder in den ersten 30 Sekunden der Nacht 15 Sekunden lang, droht nichts und hungert höchstens jeder Dritte (`SkyHud::circle` zählt herunter), setzen sich alle Freien ans Feuer: Mut +8 %, Trauer endet, und jemand erzählt (`EveningCircle`). Zuerst von einem Toten, von dem noch niemand erzählt hat, dann von einer Entscheidung unterwegs, sonst davon, wie jeder an Bord kam. An etwas vorbeizugehen ist keine Geschichte. Einmal je Nacht, und solange sie zusammenkommen, bricht niemand neu gegen uns auf.
- **Ein einzelnes Licht** steht in drei von vier Nächten voraus am Weg (`LightSeen`): ein Lager mit Reisenden, wo wirklich eines liegt, sonst ein Glühwürmchenbaum (Mut +3 %, im Weideland oft, in den Höhen selten, in den Ruinen nie) oder nichts. Ein wacher Späher weiß es vorher, sonst sieht man es aus 450 Einheiten (`LightReached`). Dort fragt nie eine Begegnung: Sonst hörte niemand, was es war.

### Wetter

- **Wetter ist ein Stück Straße**, das uns mit 8 Einheiten je Sekunde entgegenkommt: 1200 Einheiten lang, an beiden Enden 150 weich. Wer rastet, lässt es vorüberziehen, wer eilt, ist schneller hindurch. Höchstens eines je Wegstück, nie auf dem ersten und dem letzten, nie, wo der Wurm wartet, und nie über einer Begegnung: Dann kommt es davor oder danach und ist kürzer. Welches wo aufzieht, steht in `LandSpec::weathers`. Entschieden wird es mit der Wahl des Weges, vorher zeigt der Wegweiser Wolken (`RoadSign::Clouds`). Zu sehen ist es aus 1800 Einheiten.
- **Der Frost frisst das Wetter:** Seine Stärke sinkt mit der Kälte des Frosts, für Regeln, Bild und Oberfläche zugleich (`weather_power`). Ist er da, steht von ihm auch nichts mehr im `Hud`.
- **Regen** löscht jeden Brand, macht Beete anderthalbmal so schnell und spült unsere Blutspur weg. Alle Seile sind ein Drittel langsamer, auch für Angreifer, und die Rückkehr rechnet damit. In den Ruinen ist aller Lärm halb. Die brennende Straße wirft den Frost nur halb so weit zurück (`BurnHud::gain` nennt es).
- **Sturm:** alle 14 Sekunden eine Böe (`Gust`, `WeatherHud::gust` zählt herunter und schweigt, wenn vor dem Ende keine mehr kommt). Sie kostet alles, was auf einem Hochdeck steht, 9 % Zustand, auf jedem Wegstück knapp zwei Prozent mehr, und bis zum Doppelten, je stärker es schwankt, aber nie unter 30 %: Eine Böe bricht nichts. Wer auf einem Deck oder am Seil ist, stürzt manchmal. `Hold on!` senkt den Schaden auf drei Zehntel und hält einen ganzen Sturm lang. Wer am Verhungern ist, isst trotzdem. Solange etwas anderes droht oder fragt, hält der Wind den Atem an. Am Ende sagt `WeatherEnds`, was der Sturm gekostet hat, in Gebäuden und Holz.
- **Nebel:** Sicht 620, alle treffen halb so oft, das Tier ist 15 % langsamer. Niemand greift neu an. Roar reißt ihn für 10 Sekunden auf (`WeatherHud::torn`), heiser für fünf.
- **Sandsturm** (nur in der Dune Sea): Sicht und Zielen wie im Nebel, nur halb so stark. Gärten ruhen, und wer am Boden ist, verliert Leben, bis er umkehrt.
- **Die Laune** leidet unter Regen etwas, unter Sturm und Sand deutlich (`MOOD_WEATHER`).
- **Sturm, Nebel und Sand halten Frieden:** Wer noch nicht unterwegs ist, bleibt zu Hause.

## The Fallen City

Regeln in `lands/ruins.rs`, die Häuser am Weg in `lands/street.rs`, jede Zahl in `tuning/ruins.rs`. Eine Landschaft mit eigener Regel hat genau eine eigene Zahl (`LandSpec::gauge`, `Hud.land`). Hier ist es **`Stir`**: wie viel die Schlafenden von uns gehört haben, 0 bis 1000 Promille, an der Grenze null.

| Quelle | je Sekunde | | einmalig | |
| --- | --- | --- | --- | --- |
| Stand / langsam / normal / Eile | −25 / −15 / +12 / +45 | | Horn (nicht, wenn es den Ringer ablöst) | +250 |
| Stand, und alle halten sich fest | −60 | | Stomp / Toss / Roar | +200 / +120 / +350 |
| Trommler bei der Arbeit | +6 | | jedes Schütteln | +600 |
| jede Baustelle, an der gehämmert wird | +5 | | ein Hieb zwischen den Häusern | +15 |
| jedes Gebäude auf einem Hochdeck, solange wir gehen (Braced Deck +0,5) | +1 | | einer der Unseren wird verletzt | +200 |
| jeder, der Holz oder Stein bricht | +1,5 | | die Glocke des Ringer | +180 |
| blutrotes oder angestacheltes Tier | +6 | | ein geweckter Schlafwandler | +250 |

- **Schwellen:** Ab 400 bessert niemand mehr von selbst etwas aus, bis es wieder unter 300 ist, Aufträge gehen weiter. 700 warnt (`LandWarns`, einmal, bis es wieder unter 400 war), 900 dringend. Bei 1000 stehen sie auf. Bis dahin zeigt das Spiel höchstens 999, also 99 %.
- **Wann niemand aufsteht**, sagt `LandHud::lull`: auf den ersten 400 Einheiten (`Edge`), solange eine Begegnung auf Antwort wartet (`Answer`: Schritte und Hämmer zählen dann auch nicht, lauter kann es nur durch eine laute Tat werden), solange der Wurm angesagt oder da ist (`Wyrm`, die Zahl ruht) und auf den letzten 200 Einheiten (`Border`). `ticks` ist so lange leer, statt eine Null zu zeigen, die nicht eintritt.
- **Schlafwandler:** Ab 400 kommt alle 25 bis 35 Sekunden einer im Schlaf aus einer Tür 400 bis 720 Einheiten vor uns, geht uns 160 entgegen und zurück ins nächste Bett. Er zählt nicht als Angriff, und niemand schlägt nach ihm. Gehen wir neben ihm (110 Einheiten um die Füße) eine Sekunde lang normal oder in Eile, bricht neben ihm jemand Holz oder Stein, oder ist etwas so laut wie ein Horn Toss, wacht er auf und klettert herauf. Die anderen schlafen weiter, kommen aber nach 15 Sekunden hinterher, wenn es über 500 bleibt. Höchstens einer zugleich, nie bei offener Karte, nie wenn der Ringer näher als 720 ist. `LandHud::walker` sagt, wo er ist und ob unsere Schritte ihn wecken würden.
- **The Hushed** kommen in Gruppen aus den nächsten Türen, die erste zu dritt, jede weitere um einen größer, und klettern am Bein daneben herauf. Oben gehen sie zum Lautesten im Umkreis von 90 Einheiten (Kampf vor Hammer vor Trommel) und sonst zum Nächsten, auch ins Zelt und ins Bett. Ein Hieb nimmt 40 % Leben. Wer zusammenbricht, über dem bleiben sie sechs Sekunden stehen, dann suchen sie weiter. Wer liegt, macht kein Geräusch, und sie übergehen ihn, bis sonst niemand mehr zu hören ist. Dann stellen sie sich daneben und erschlagen auch ihn, wenn sie sechs Sekunden gelauscht haben. Auf den Wegstücken 2 und 3 tun sie das nicht und lassen jedem einen Rest Leben. Am Boden merken sie nur, wer Lärm macht.
- **Still sein:** Halten sich alle fest und steht das Tier oder rollt aus (`keeps_still`), stehen auch sie und lauschen. Das ist verlässlich: Von der Taste an treffen sie niemanden, wie viele es auch sind, und von uns schlägt auch keiner zu. Sobald das Tier steht, heißt das im Bild Atemanhalten (`LandHud::still`). Unter 300 verlieren sie uns, klettern hinab und legen sich wieder hin; auf dem Weg ins Bett tut ihnen niemand etwas. Von 1000 dauert das mit Ausrollen eine Viertelminute, und `LandHud::ticks` rechnet von der Taste an damit. Solange sich alle festhalten, geht keine Tür auf, und Bögen, Balliste und Pechkessel ruhen. Von selbst lässt niemand los, solange das Tier steht und jemand über 300 lauscht. Wer am Verhungern ist, isst auch dann.
- **Laut sein:** Solange es lauter als 500 ist, kommt alle 15 Sekunden die nächste Gruppe. Alles, was so laut ist wie ein Schrei (200), ruft sie sofort, frühestens fünf Sekunden nach der letzten. Es sind so viele, wie vier Fünftel der Gefahr des Wegstücks kaufen (Preis 3), abzüglich des Ringer, aber nie weniger als sieben, also zwei Gruppen. Jeder Erschlagene drückt den Mut um 1,5 %, je Wegstück höchstens um 12 % (`HushedMourned` sagt es einmal), und niemand feiert den Sieg. Ist niemand mehr übrig, ist die Stadt leer (`CityEmpty`): Niemand hört uns mehr bis zur Grenze, und vor den nächsten beiden Häusern liegen 44 Nahrung und 14 Kräuter (`Site::find`), soweit der Weg noch reicht.
- **An der Grenze** kommt mit, wer schon klettert oder oben ist, und sucht noch höchstens 20 Sekunden, bis er uns verliert oder fällt. So lange steht `Hud.land` auch in der nächsten Landschaft. Auf dem letzten Wegstück ist das Tor die Grenze: Wer unten ist, bleibt auf der Schwelle stehen und sieht uns nach.
- **The Ringer** steht ab dem dritten Wegstück in jeder Stadt, zwischen 45 und 70 % des Wegs, auf dem Wegband als Glocke. 900 Einheiten vorher sagt `RingerSeen`, wie leise man sein muss. Ist es lauter als 400, während er höchstens 500 vor uns steht, wacht er auf. Der erste Schlag kommt fünf Sekunden später, dann alle fünf, bis wir 150 vorbei sind, und jeder zählt gleich viel (`LandHud::ringer` nennt die Zeit bis zum nächsten). Das Horn im Umkreis von 500 löst ihn ab, wach oder schlafend. Davon wacht niemand auf, aber es ruft wie immer alle zurück und nimmt die Marken von den Fundstellen. Ist er zu weit weg und niemand unten, lehnt das Spiel ab (`TooFarToHear`). Wer unbemerkt vorbeikommt, bekommt 5 % Mut (`RingerPassed`). Schläft oder sitzt er, treffen ihn weder Hörner noch Hufe noch Pfeile. Wer ihn erschlägt, bekommt 12 Stein und verliert 6 % Mut. Ist niemand mehr zu wecken, setzt er sich von selbst.
- **Vor dem Tor** schläft er nicht, sondern lauscht: Seine Grenze ist dort 250, und jeder Schlag ruft eine Gruppe, wie leise es auch sonst ist. Wer darunter bleibt, kommt ohne Kampf ans Ziel.
- **Clan und Hunde** bleiben draußen. Was auf den Clan wartet (Spitzel, Überläufer, das Horn des Königskolosses), wartet weiter.
- **An der Gabelung** steht der Preis in Zeit (`Catch::stops`, `ticks`): gerechnet mit der Länge des Wegstücks, dem normalen Schritt und dem, was in unserer Stadt dauernd Lärm macht, also Trommel, Baustellen und Gebäude auf Hochdecks. Ein Halt nimmt 700 zurück und kostet eine Viertelminute. `suits` heißt: ohne einen Halt.
- **Was bleibt:** Das Kind hinter dem Vorhang wacht nach vier Minuten auf (+9 % Mut), das fremde Buch steht mit 212 Namen in unserem (`Record::carried`), und `Record::passed` weiß von jeder Landschaft, ob dort jemand unseretwegen aufgewacht ist, auch ein Schlafwandler. An der Grenze sagt es `LandLeft`. Wer niemanden geweckt hat, bekommt aus dem letzten Fenster einen Korb (16 Nahrung, 6 Kräuter) und hat selbst gut geschlafen (+6 % Mut, +12 % Kraft des Tiers). Sonst wäre es ebenso gut, sie zu wecken und erst dann die Luft anzuhalten.

**Leise oder laut:** Beides trägt, je nach Stadt (`colossus worth manners`, je 300 Welten). Wer sorgfältig baut, kommt leise in 92 und laut in 83 von 100 Reisen an. Laut spart je Wegstück gut 10 Sekunden Vorsprung, kostet aber je Reise 6,6 statt 1,6 Menschen. Eine Stadt voller Waffen fährt laut besser (83 statt 73), auch weil die offenen Häuser sie nähren. Ohne eine Waffe bricht bei Lärm schon auf Wegstück 2 im Mittel sechsmal jemand schwer verwundet zusammen, ab Wegstück 4 sterben drei und mehr je Durchquerung, und nur 21 von 100 kommen an. Wer nicht auf das Ohr achtet und erst stillsteht, wenn sie auf sind, verliert dabei niemanden, geht aber ohne den Korb und kommt mit jeder Stadt etwas seltener an als der Leise (89, 67 und 84 statt 92, 73 und 87).

## The Dune Sea

Regeln in `lands/desert.rs` (Hitze, Schatten, Vorhersagen) und `lands/dry.rs` (wer darin liegt), jede Zahl in `tuning/desert.rs`. Frühestens das dritte Wegstück. Die eine Zahl ist **`Heat`**, 0 bis 1000 Promille, an der Grenze null.

| | je Sekunde |
| --- | --- |
| in der Sonne: Stand / langsam / normal / Eile | +10 / +13 / +16 / +22 |
| im Gerippe: Stand / im Gehen | −50 / −10 |
| nachts, im Sandsturm und näher als 75 Sekunden am Frost, dessen Wolken auch ein Schatten sind | −30 |

- **Was sie kostet:** Ab 300 brauchen Schritte mehr Kraft (bis +80 %) und alle mehr Essen (bis +50 %), ab 500 ruhen die Gärten. Eine Rast in der Sonne bringt 40 % der üblichen Kraft, eine im Gerippe die volle, und am Tag zählt sie dort als Schlaf des Tiers. Alles läuft über `Sim::climate`.
- **Eile lohnt sich hier, solange das Tier stark ist:** Der Sand ist hart. Über der halben Kraft kostet Eile nur 35 % der Kraft, die sie anderswo kostet, je Weg also wenig mehr als der normale Schritt, und ein Siebtel weniger Hitze, weil sie schneller im Schatten ist. Darunter bricht das Tier bei jedem Schritt ein, und sie kostet das Zweieinhalbfache (`DUNES_HASTE`, `HASTE_NEEDS`; `BeastHud::haste` rechnet mit beidem). Dazu kann niemand hinabsteigen, das Tier wird hungrig und verdrossen, und im Schatten hören es The Dry.
- **Schwellen:** 600 warnt. Ab 700 fällt nach drei Sekunden und dann alle zwölf jemand um, der draußen ist (`Fainted`), zuerst, wer am Boden arbeitet, dann, wer oben arbeitet, dann irgendwer: 35 % Leben, zwei tragen ihn ins Bett (`send_bearers`). Ab 800 steigt niemand mehr hinab (`Hindrance::Heat`). Bei 1000 legt sich das Tier hin, wo es steht (`BeastSinks`), und zehn Sekunden hilft kein Befehl. Danach geht es bei 850 weiter. Das ist keine Schleife: Auch vom schlechtesten Stand aus kommt es in den nächsten Schatten. Wer am Morgen in die ersten Dünen kommt, im normalen Schritt weitergeht und nie rastet, kommt auf jedem Wegstück über 700 und verliert jemanden an die Sonne.
- **Drei Gerippe** je Wegstück, 240 breit, mit 350 bis 560 Einheiten Sonne dazwischen, stehen als `MarkKind::Ribs` auf der Route. Eines ist immer frei, das erste oder das letzte, nie das mittlere. In den anderen liegen **The Dry**, mindestens vier, in der zweiten Gruppe mehr als in der ersten. Wie viele, weiß man 620 Einheiten vorher oder vom Ausguck. Schützen treffen im Gerippe halb so oft.
- **The Dry am Tag:** Sie liegen unter ihren Hügeln (`FoeAct::Lie`), bis das Tier fünf Sekunden bei ihnen steht oder jemand an einer Fundstelle näher als 100 Einheiten arbeitet. Rennt das Tier, hören sie es schon 200 Einheiten vor dem Schatten (`DRY_HEARS_HOOVES`), stehen im Weg und hängen sich an die Beine. So lange kommt es nur im langsamen Schritt weiter. Wer dann noch in den normalen Schritt fällt, kommt an ihnen vorbei. `LandHud::stirs` zählt die fünf Sekunden, `SiteHud::wakes` nennt an der Fundstelle, wie viele aufstünden (`None`: das weiß noch niemand). Auf der Straße sind sie langsamer (1,6) als der normale Schritt (2,0): Wer geht, wird nie geentert, wer steht oder trödelt, schon. Oben trinken sie 10 Nahrung am Lager und suchen dann, wer schläft. Aus dem Schatten tun sie keinen Schritt. Verlieren sie uns, legen sie sich wieder hin.
- **Das Licht** rechnet jeder für seinen Ort in der Welt, darum wandert die Grenze von selbst vom Kopf zum Schwanz über die Stadt. Wer hineingerät, steht starr und zerfällt nach drei Sekunden, wer getrunken hat, nach fünfzehn. Ein Stomp trifft vorher, wer unter den Hufen liegt, und weckt den Rest.
- **Die Nacht dreht alles um:** Schritte kosten 30 % der Kraft, alle essen halb so viel, und es ist kalt (200, nie mehr als die Gärten vertragen, und nie im Bild des Frosts). Aber bei Einbruch der Dunkelheit steht auf, was auf dem Wegstück noch liegt (`NightRaises`), die kleinste Gruppe zuerst, alle 24 Sekunden die nächste, von vorn wie von hinten. Solange jemand unterwegs ist (`LandHud::tonight`), schließt das Tier kein Auge: Eine Rast bringt nur ein Fünftel. Wer sich tags alle Gerippe freigeräumt hat, schläft ungestört und hört am Feuer eine Geschichte. Der Clan bleibt nachts an seinen Feuern und kommt am Morgen.
- **Der Morgen** fegt alle auf einmal weg (`LightSweeps`, `Head.Dawn`), auch im Schatten und auch, wer getrunken hat.
- **Vorhersagen:** `LandHud::shade` nennt den nächsten Schatten, die Zeit dorthin und die Hitze bei der Ankunft, `border` dasselbe für das Ende der Dünen, `out` die Zeit bis hinaus, alles beim gewählten Tempo. `cools` sagt, wie lange man noch stehen muss, `light`, wann es hell wird. Reicht die Kraft nur bis in einen belegten Schatten, steht es vorher unter den Sorgen (`AlertCode::Trapped`). Reicht sie nicht einmal bis dorthin, sagt `ShadeHud::rest`, wie lange das Tier hier rasten muss: Auch in der Sonne ist das besser als umzufallen. Langsam zu gehen hilft nie mehr als so eine Rast, denn es wird dabei nur heißer. Wie lange ein erschöpftes Tier noch liegt (`BeastHud::motion_left`), rechnet Dämmerung, Nacht und Morgen mit (`climate_in`). An der Gabelung stehen Halte, Zeit und der Gewinn, gerechnet mit der Kraft, die das Tier jetzt hat: Bliebe ihm drüben weniger als ein Fünftel, nennt `Catch::rest` die Rast, die es davor braucht. Der Frost geht um die Dünen herum und verliert einmal 520 Einheiten (`LandSpec::delay`). Zu jeder Zahl spielt ein Test nach, ob sie stimmt, zu jedem Rat, ob sein Gegenteil teurer ist.
- **Luftspiegelungen** (`Site::mirage`), ein bis zwei je Wegstück, flimmern. Ein Späher, 300 Einheiten Nähe oder die Dämmerung löst sie auf. Wer hinuntergeht, bringt nach vier Sekunden Sand zurück (−2 % Mut).
- **Sandsturm**, aber nie über den ersten Dünen einer Reise, damit jeder die Sonne kennenlernt: keine Hitze und kein Treffer aus der Ferne, aber wer am Boden ist, verliert Leben. Danach liegt ein neues Wrack mit 16 Holz am Weg (`StormBares`).
- **Clan:** Er kommt nur von hinten, mit drei Zehnteln der Gefahr des Wegstücks (`Raiders::roaming`), zu 70 % Schützen, ab dem fünften mit War cart. Der Rest liegt im Schatten. Nie beide zugleich. Vor dem Tor führt am Tag der Karren an, nachts kommen The Dry. Hunde gehen nicht hinein.
- **Namen:** `tales/dunes.rs` weiß, wen wir begraben haben und wer ihm am nächsten stand. Wer hinausgeht und nicht wiederkommt, steht mit `Loss::Stayed` im Buch, und bei wem. Wer seinen Namen verkauft, heißt überall „Somebody“, und im Buch steht `Named::sold`.

**Eilig, ruhig oder nachts:** Alle drei Wege tragen gleich weit, je nach Stadt (`colossus worth dunes 200`, 1185 Grenzübertritte, jeder auf jede Art viermal zu Ende gespielt): 1321 Punkte eilig, 1318 ruhig, 1320 nachts, je 78 von 100 kommen an. Wer Wachen und mindestens zehn Leute hat, rastet am besten in jedem Schatten (1386 Punkte gegen 1372 eilig und 1382 nachts). Eile ist die beste Wahl ohne Waffen (1271 gegen 1240 und 1254) und mit vollem Lager. Sie heißt hier: rennen, solange das Tier mehr als die halbe Kraft hat, an belegtem Schatten im normalen Schritt vorbei, und darunter rasten wie alle anderen. Wer auch ein müdes Tier hetzt, kommt damit nicht weit: Der Raser kommt noch in 43 von 100 Partien an, ohne diese Grenze waren es 61. Am besten fährt im Mittel, wer nach Lage wechselt (1330).

## The Sporewood

Regeln in `lands/fungal.rs` (Kappen, Blüte, Waldrand) und `lands/hosts.rs` (wer uns holen kommt), die Orte am Weg in `tales/wood.rs`, jede Zahl in `tuning/fungal.rs`. Die eine Zahl ist **`Bloom`**: So viele von uns blühen (`value`), so viele können jemanden festhalten (`limit`). Hier tut nichts weh. Glück ist die Krankheit.

- **Kappen auf unseren Dächern** (`Building.cap`): Jedes Dach keimt im Mittel alle 80 Sekunden, solange das Tier geht, und alle 33, solange es steht. Rast ist Aussaat. Nach 18 Sekunden ist die Kappe reif, nach 30 rot, nach 42 platzt sie. Reif ist sie eine Mahlzeit (3 Nahrung), unter jeder dritten wachsen 2 Kräuter. Wer keinen Beruf hat, schneidet von selbst, die röteste zuerst (`send_trimmers`). Alle anderen warten auf ein Wort. `Trim` schickt sofort, wer am nächsten ist, auch aus dem Bett oder von der Arbeit. `LetGrow` lässt sie an Zelt oder Haus wachsen und sät die erste sofort: Wer dort schläft, blüht mit ihr sicher, und `CapInfo::blooms` nennt vorher die Namen. Das gilt für diesen Wald, im nächsten fragt das Haus neu. Wer sonst im Haus oder daneben ist, blüht jedes zweite Mal.
- **Der Weg hinab:** Wer dort sammelt, kommt in einem von vier Fällen blühend zurück (`SPORES`, steht als `SiteHud::spores` an der Fundstelle).
- **Rauch und Frost:** Eine brennende Straße räuchert alle Dächer aus, und naher Frost tötet jede Kappe (`CapsDie`).
- **Wer blüht** (`Resident.bloom`), isst nicht, ermüdet nicht, arbeitet 30 % schneller und hat vollen Mut. Er kämpft nicht, flieht nicht, löscht nicht, pflegt nicht und hält niemanden fest (`Resident::minds`). Alle 23 Sekunden steht er still und lauscht (`Doing::Listen`). Ein Fieber steht bei ihm still. Pfleger holen mit zwei Kräutern nur so viele zurück, wie am Rand niemand halten könnte.
- **Der Rand:** Auf den letzten 400 Einheiten ruft der Wald alle Blühenden zugleich ans Seil (`WoodCalls`, `Head.EdgeCalls`), im normalen Schritt 20 Sekunden lang. Drei Sekunden stehen sie nur da und lauschen (`EDGE_LISTENS`): Zeit zum Festhalten. Mit `Brace` nimmt jeder Gesunde einen in den Arm, die Freunde zuerst, und wer einen kommen sieht, wartet. Die Paare stehen nebeneinander, damit man sie zählen kann (`pair_spot`). Wer niemanden hat, steigt ohne Eile hinab und bleibt (`Loss::Stayed`): Er winkt zwischen den Stielen, und hinter ihm geht eine Lampe an. Hängt er schon am Seil, holen ihn Kräuter zurück: zwei beim Ersten, für jeden weiteren eines mehr. Wer eine Last trägt, atmet dabei nicht noch einmal Sporen ein. Hinter der Grenze kehrt auch um, wer noch unterwegs ist. **Stehen ist hier der Fehler:** Nach 22 Sekunden reißt sich jede Sekunde einer los. Das Festhalten ermüdet solange nicht.
- **Dahinter** fällt die Blüte bei jedem einzeln ab, zehn bis vierzig Sekunden nach der Grenze: höchstens 20 % satt, 15 % ausgeruht, 25 % weniger Mut. Was noch auf den Dächern wächst, kommt mit hinüber und endet dort.
- **The Hosts** (`host`) kommen von vorn, langsamer als das Tier, klettern acht Sekunden lang, setzen sich neben jemanden und legen den Arm um ihn. Nach fünf Sekunden blüht er. Niemand versteckt sich vor ihnen. Stirbt einer oben, platzt er: Im Umkreis von 40 Einheiten blüht jeder Zweite. Unten und an der Flanke schadet das nicht. Also schießen, Stomp und Pech, solange sie unten sind. Sitzt einer oben, halten sich die Wachen zurück, bis wir zu den Waffen rufen, und ein Schütteln wirft ihn mit 85 % ab (`SHAKES_HOSTS`). Ruft der Rand, gehen sie heim. Ist früher jemand fortgegangen oder geblieben, geht er vor ihnen her (`FriendAmongThem`). Vor dem Tor kommt die ganze Stadt.
- **Unsere Toten** stehen nach 40 Sekunden auf dem Rücken als Host auf und tragen ihren Namen (`DeadGetsUp`). Das Moos wächst vorher (`BodySlot::Moss`). Begraben hilft.
- **Eine Uhr:** Auf den letzten 1500 Einheiten beginnt kein Angriff (`HOSTS_NEED`), denn ruft der Rand, gehen die Hosts heim. Was geplant ist, bricht deshalb 400 Einheiten früher auf, und für einen zweiten Angriff ist im Wald kein Platz. Auf den letzten 700 liegt auch keine Begegnung mehr, das Tier wünscht sich keine Rast, und ein blutrotes verlangt kein Leben (`must_go_on`, `has_its_moment`). Wetter gibt es nicht, und die Hüte nehmen ein Viertel der Sicht.
- **An der Gabelung** steht beides mit unserer Stadt gerechnet: die Dächer (`Catch::amount`) und die freien Hände (`Catch::hands`). Ein Paar hält etwa vier Dächer sauber.
- **Ida:** An der gedeckten Tafel steht ein Stuhl zu viel. Wer als Nächster zum ersten Mal zu uns steigt, heißt so (`names::IDA`, sonst niemand).

**Sauber, glücklich oder gedankenlos** (`colossus worth woods 40`, 229 Grenzübertritte, jeder auf jede Art viermal zu Ende gespielt): Alles zu schneiden ist in 54 von 100 Fällen das Beste, so viele blühen zu lassen, wie wir halten können, in 44. Im Mittel liegen beide fast gleichauf (1339 und 1322 Punkte). Wer sich um die Kappen nicht kümmert und am Rand niemanden festhält, verliert im Mittel fünf bis sechs Leute und kommt in 59 statt 80 von 100 Reisen an. Nur mit dem Frost im Nacken ist er manchmal der Klügere.

## The Shallow Sea

Regeln in `lands/sea.rs` (Tiefen, Wellen, Schwimmen) und `lands/herons.rs` (wer nach unseren Hochdecks greift), die Orte am Weg in `tales/sea.rs`, jede Zahl in `tuning/sea.rs`. Frühestens das dritte Wegstück. Die eine Zahl ist **`Draft`**: was wir wiegen (`value`) und was die nächste Tiefe davon durchlässt (`limit`), beides in Promille der bequemen Last. Das Meer wiegt, was wir gehortet haben.

- **Zwei Tiefen** je Wegstück (`MarkKind::Deep`, 420 Einheiten breit), und hinter jeder mindestens 780 Einheiten flaches Wasser. Wer im normalen Schritt ankommt, darf in die erste 65 bis 71 % der bequemen Last mitnehmen, in die zweite 52 bis 58 %. Es ist Ebbe: Alle zehn Sekunden werden daraus 2 % mehr (`EBB_TICKS`). Wer davor rastet, bringt also mehr hinüber und zahlt mit Vorsprung. `LandHud::deep` rechnet alles für den Augenblick der Ankunft: wie viel sie durchlässt, wie viel wir zu schwer sind, was es kosten wird und wie lange wir warten müssten.
- **Wellen:** In jeder Tiefe rollen drei über uns, nach 22, 48 und 74 % des Wegs. Wer dort steht oder trödelt, bekommt alle acht Sekunden noch eine, und `DeepHud::next` sagt jede an. Sind wir leicht genug, geschieht nichts. Je Prozent zu schwer nimmt die erste 3 % der Vorräte, die beiden anderen je 1,5 %. Die zweite und die dritte beschädigen, was auf dem Rücken steht (2,5 und 2 % je Prozent, am Rand bis zur Hälfte mehr, nie unter 15 %). Ab 10 % zu schwer reißt die letzte ab, was ganz außen steht, aber nie das Feuer und nie einen Aufzug, und ein Seil trägt danach immer. Und das Tier schluckt mit jeder Welle Wasser: 0,18 % Gesundheit je Prozent.
- **Hoch bleibt trocken:** Was auf einem Hochdeck steht, erreichen die Wellen nicht, und das geteerte Lager auch auf dem Rücken nicht (`Building::stays_dry`). Dafür greifen die Herons nach allem, was hoch steht.
- **Über Bord** geht, wer auf dem Rücken steht und sich nicht festhält: 1,5 % je Prozent zu schwer, höchstens 40 % je Welle. Er schwimmt 40 Sekunden lang (`Resident.swims`, `Doing::Swim`) auf das nächste Seil zu, aber einem Tier, das im normalen Schritt weitergeht, schwimmt niemand hinterher: Es muss außerhalb der Tiefe stehen oder langsam gehen. Danach ertrinkt er (`Loss::Drowned`). Wer das Ufer erreicht, hat wieder Boden unter den Füßen. Wer im Meer von der Flanke fällt, wird nass statt verletzt.
- **Waten und Treiben:** Das Wasser trägt vier Zehntel der Last, und eine Rast bringt 10 % mehr Kraft. Aber Waten macht müde, der Weg zählt wie eine Steigung von 12 bis 22 %. Das Rot am Fell verblasst dreimal so schnell. Unten wird gerudert, mit drei Vierteln des Tempos. Es gibt kein Gras, keine Reisenden und keine Hunde.
- **Treibgut** (`Site::find`, `SiteHud::drifts`): alle 330 bis 520 Einheiten treibt etwas mit drei bis sechs Stück heran, zusätzlich zu den Fundstellen, die weiter auseinander liegen als an Land (Treibholz, Untiefen voller Fische, Seekraut). Stein gibt es nicht.
- **The Herons** (`heron`) stehen vor uns im flachen Wasser, gehen dann auf Stelzen, so hoch wie unsere Hochdecks, neben uns her und angeln mit Haken nach dem, was am höchsten steht: dreimal, bis zu sechs Stück auf einmal. Steht kein Lager oben, holt der Haken jedes zweite Mal die Hälfte davon von unten und reißt sonst am Dach. Ist jemand in Reichweite und hält sich niemand fest, sitzt er draußen in fast jedem zweiten Fall im Korb und hinter einem Fenster in jedem fünften (`Hooked`, `PeopleHud::taken`), und der Heron geht mit ihm heim (`Loss::Taken`). Speer und Pech reichen nicht hinauf, Pfeile treffen selten. Ein **Stomp im Wasser** macht eine Welle, die im Umkreis von 150 Einheiten um die Vorderbeine jede Stelze bricht. Wer dann im Korb saß, fällt ins Wasser und schwimmt (`BasketSpills`). In eine Tiefe und an Land folgen sie nicht (`HeronsStay`), und wer dort kehrtmacht, lässt fallen, was er im Korb hat. Auf trockenem Boden wartet keiner. **The Old Heron** (`old_heron`, 14 Leben) führt ab dem vierten Wegstück an und steht vor dem Tor. In ihrem Korb sitzt jedes zweite Mal jemand, den wir verloren glaubten.
- **Eine Uhr:** Hinter jeder der beiden Tiefen wartet jemand (`Route::behind_deep`), hinter der ersten eine kleinere Gruppe, und nur, wenn bis zur nächsten oder bis zum Ufer 750 Einheiten Platz sind (`room_to_wade`). Sie sind schon zehn Sekunden nach der Meldung da. Sonst wäre die Tiefe da, bevor sie angeln können. Näher als 60 Einheiten an einer Tiefe stößt kein Boot mehr ab (`Hindrance::Deep`), und in ihr verlangt kein Ort am Weg eine Antwort. Der Wurm gräbt nicht im Meer, er kommt ein Wegstück später.
- **An der Gabelung** steht, wie viel wir gerade zu schwer für die zweite Tiefe wären, und wie lange die Ebbe dafür bräuchte (`Catch`).
- **Was bleibt:** Wer dem Meer etwas von uns gibt, darf bis zum Ende des Wegstücks 10 % mehr mitnehmen (`give_to_sea`). Die versunkene Stadt liegt deshalb immer vor einer Tiefe. Der gute Stuhl wiegt 60 und bleibt am Feuer, bis uns das Holz für die Straße fehlt (`burn_chair`). Hat das Kind im Leuchtturm Holz für seine Lampe, wartet auf dem nächsten Wegstück jemand, der das Licht gesehen hat. Nehmen wir es mit, sehen wir auf diesem Wegstück ein Viertel weniger weit.

**Leicht, geduldig oder gedankenlos** (`colossus worth tides 40`, 201 Grenzübertritte, jeder auf jede Art viermal zu Ende gespielt): Wer rechtzeitig über Bord wirft, was zu viel ist, fährt in 37 von 100 Fällen am besten, wer davor auf die Ebbe wartet, in 36, wer sich um nichts kümmert, in 18 (mehrere können gleichauf liegen). Im Mittel sind es 1326, 1323 und 1301 Punkte. Mit müdem Tier ist Warten in fast jedem zweiten Fall das Beste, mit dem Frost im Nacken Wegwerfen in zwei von drei.

## Begegnungen

Regeln in `crates/sim/src/tales/`, die Karten mit allen Zahlen als Tabelle in `tuning/tales.rs`.

- **Wann:** die erste nach 3700 bis 4650 Einheiten, danach alle 3100 bis 4600, also etwa alle anderthalb Wegstücke, im Schnitt vier je Reise. Jede kommt höchstens einmal je Reise. `OMENS` legt fest, in welchen Landschaften, ab welchem Wegstück und bei welcher Stufe Rot sie möglich ist. Wessen Text von Gras, Bäumen oder Hügeln spricht, bleibt in solchen Landschaften, die anderen passen überall hin, wo eine Straße über trockenen Boden führt (`ANYWHERE`): Der Knochenschrein braucht ein mindestens beflecktes Tier, das Kalb meidet ein blutrotes. Was der Spieler von früheren Reisen noch nicht kennt (`NewGame::known`), kommt zuerst.
- **Wo:** in der breitesten Lücke zwischen zwei Fundstellen, mindestens 1400 Einheiten vor dem Ziel. Gesehen wird sie wie eine Fundstelle. Vom Ringer bleibt sie mindestens 700 Einheiten weg, damit nicht zwei zugleich etwas wollen, und in den Dünen steht sie in der Sonne (`between_ribs`).
- **Karte:** Sie öffnet sich 470 Einheiten vor der Mitte des Tiers und schließt sich 150 dahinter, das sind bei normalem Tempo gut 30 Sekunden. Wer anhält, hat beliebig viel Zeit. Die letzte Antwort ist immer kostenlos und gilt, wenn niemand entscheidet.
- **Kein Kampf dazwischen:** Ab 1400 Einheiten davor und 15 bis 45 Sekunden danach beginnt kein neuer Angriff. Die Pause ist von Ort zu Ort verschieden, damit niemand mitzählen kann. Läuft noch einer oder sind Hunde da, bleibt die Karte zu. Zieht das Tier kämpfend vorbei, zählt die Begegnung nicht als gesehen. Dasselbe gilt, wenn gerade nichts möglich ist als weiterzugehen.
- **Zeit:** Viele Antworten kosten 4 bis 24 Sekunden Stand. Das Tier hält 200 Einheiten davor von selbst an, vor breiten Dingen 320, bis zu vier Leute klettern hinab und arbeiten dort, auch von einem Seil weit hinten. Dafür werden sie vom Tisch und aus dem Bett geholt, und halten sich gerade alle fest, lassen sie los. Solange kann man es mit der letzten Antwort abbrechen; der Preis ist dann weg.
- **Zu teuer für das Tier:** Bliebe ihm nach einer Antwort weniger als 5 % Kraft (`LAST_STEPS`) oder keine Gesundheit, sagt die Karte es vorher (`ChoiceHud::peril`): Es bricht nach ein paar Schritten zusammen oder stirbt. Verboten ist die Antwort nicht.
- **Neue Leute** laufen wie Reisende zum Seil und klettern hinauf.
- **Wer angreift**, richtet sich wie bei jedem Angriff nach Wegstück und Größe der Stadt und steht auf der Karte. Wer kämpft, kommt sofort, Hunde und Krähen erst, wenn die Arbeit getan ist.

Was auf der Karte steht, tritt ein. Neben Zahlen nennt sie Gaben, die keine Zahl haben (`gifts`: Frieden, Klingen, ein kürzerer Weg …), und wie viel vom Gewinn nicht mehr ins Lager passt (`wasted`). Kann jemand dabei bleiben, steht auch das dort (`Gift::Lost`, „else one of us stays there“). Das Ergebnis (`EncounterEnds`) sagt, ob die Chance aufging, und alles, was gewonnen und verloren ist. Drei Dinge verrät sie nur als Chance, die Wahrheit zeigt sich erst später: ob der Gehängte ein Spitzel ist, ob die Arznei das Fieber trägt, ob die Überläufer treu bleiben. Letzteres hängt an der Stimmung der Stadt: bei 60 % sind es 62 %, je Punkt mehr oder weniger 1,3 Punkte.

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
| Kalb | läuft 3000 Einheiten mit, hebt Stimmung und Laune, spart dem Tier Kraft. Hält Eile nicht durch, und was beißt, geht auch auf das Kalb. Findet es seine Mutter, geht es für immer und dankt mit Gesundheit und 600 Einheiten Vorsprung; die Meldung nennt sie als Zeit. `Record::calves` merkt sich, was aus ihm wurde |
| Horn | Der nächste Angriff flieht, sobald er nah ist |
| Traum | Die nächste Gabelung ist sofort und ganz sichtbar |
| Weißer Hirsch, dem man folgt | Das Wegstück wird 700 Einheiten kürzer. Geht nur, solange dessen Ende außer Sicht ist |

### Ist eine Antwort immer die beste?

`cargo test --release -p colossus-sim --lib weigh -- --ignored --nocapture` setzt 40 Städte eines vernünftigen Spielers in sieben Arten von Not, gibt jede Antwort und zeigt, was sie nach fünf Minuten gegenüber dem Weitergehen gebracht hat (40 Punkte sind ein Mensch). Stand 28.12.2026, Mittel aus zwei Messungen:

- **Hände** sind in fast jeder Lage das Beste, was am Weg liegt: Überläufer aufnehmen +89, die Leute hinter dem Vorhang +75, den Pilzring brechen +80, das brennende Dorf retten +58, einem Hungrigen noch mehr (+178, +144, +141). Sie brauchen aber Betten, und wer auf der Flucht dafür anhält, verliert (−185, −248, −353). Traurigen Städten bringen die Überläufer nichts (−2).
- **Hungrig** locken die dunklen Antworten: das Kalb schlachten +96, die gedeckte Tafel plündern +111, den Hirsch jagen +57. Ohne Not bringen dieselben wenig oder schaden: −60, +31, +8.
- **Vom Frost gejagt** ist fast jeder Halt Verderben, im Mittel −250. Es helfen die Glocke (+996), der Schrein (+938), der Hirsch, dem man folgt (+754), das Horn über dem Meer (+474), Holz für das Licht (+442), das Kalb (+314), der Zoll (+171) und ein gegebenes Leben (+139).
- **Ist das Tier schon blutrot**, bringen Kalb (−5) und Schrein (+9) nichts mehr. Ohne Frost im Nacken lohnt sich der Schrein nie.
- **Ohne Wachen** ist Frieden das Beste, was es zu kaufen gibt: ein gegebenes Leben +144, der Zoll +116.
- **Ohne Not** bringen das zersägte Horn, die Glocke und die Ketten +21 bis +27: Steine, wenn man sie braucht, und sonst wenig.

In 32 von 34 Begegnungen wechselt die beste Antwort mit der Lage. Ausnahmen sind das Brot in der Waage, denn wer zehn Stein übrig hat, macht damit nie etwas falsch, und die Schwester aus dem Lazarett. Der Streufehler liegt bei 20 bis 40 Punkten, auf der Flucht höher. Kleine Unterschiede sagen also nichts, und was Klingen in späteren Kämpfen bringen, sieht die Messung kaum.

`colossus worth answers` zeigt dazu, wie oft fünf Spielweisen jede Antwort geben.

## Abstimmung

Maßstab ist `colossus bots --games 1000`: elf Spielweisen und elf einzelne Entscheidungen, die meisten davon schlechte Gewohnheiten, dazu jede Landschaft im Vergleich, gespielt von Bots mit menschlicher Aufmerksamkeit. Das Programm schreibt das Ergebnis nach [bot-bericht.md](bot-bericht.md). Wer eine Zahl in `tuning.rs` oder `tuning/` ändert, spielt die tausend Partien neu.

`colossus` steht für `cargo run --profile bots -p colossus-cli --`. Die Spielweisen heißen wie im Bericht, zum Beispiel `colossus watch sorgfältig 0`.

| Befehl | zeigt |
| --- | --- |
| `cargo run --profile bots -p colossus-cli -- bots --games 1000 --out docs/bot-bericht.md` | den Bericht, in ein bis zwei Minuten und mit Prüfung auf Überlauf |
| `colossus list <Spielweise> [Partien]` | eine Zeile je Partie |
| `colossus watch <Spielweise> <Welt>` | das Tagebuch einer Partie: jeder Befehl, jedes Ereignis, alle 30 Sekunden der Zustand |
| `colossus stop <Spielweise> <Welt> <Schritt> > stelle.colossus.json` | ein Spielstand dieser Partie nach so vielen Schritten, zehn je Sekunde. Die passende Stelle zeigt `watch` |
| `colossus visit <Landschaft> [--at <Anlass>] [--seed <Welt>] > stelle.colossus.json` | ein Spielstand fünf Sekunden vor einem Anlass in dieser Landschaft, siehe unten |
| `colossus worth buildings [Partien]` | was es kostet, auf ein Gebäude zu verzichten oder damit anzufangen, und was es bringt, nichts, nur eines oder alles andere auszubauen |
| `colossus worth improvements [Partien]` | wie oft jede Spielweise was ausbaut, und wie es ihr ohne ergeht |
| `colossus worth partings [Partien]` | was ein einzelner Ausbau bringt: derselbe Stand einmal mit und einmal ohne ihn zu Ende gespielt, nach Lage getrennt |
| `colossus worth lands [Partien]` | was der Bericht über die Landschaften sagt, mit mehr Partien (sonst 600) und dem Gabelungsversuch nach Lage |
| `colossus worth manners [Partien]` | leise, zu spät leise oder laut durch die Fallen City, eilig, ruhig oder nachts durch die Dune Sea, für drei Arten von Städten |
| `colossus worth dunes [Partien]` | welcher der drei Wege durch die Dünen für welche Stadt der beste ist: Jede Grenze dorthin wird auf jede Art zu Ende gespielt (sonst 100 Partien je Stadt, gut fünf Minuten) |
| `colossus worth woods [Partien]` | dasselbe für den Pilzwald: sauber, glücklich oder gedankenlos hindurch, dazu wie viele blühen, bleiben und sterben |
| `colossus worth tides [Partien]` | dasselbe für das Meer: rechtzeitig leichter werden, auf die Ebbe warten, gedankenlos hindurch oder nach Lage |
| `colossus worth nursing [Partien]` | was gegen das Fieber hilft: der Lappen beim ersten Husten, spät, nur Kräuter oder nichts, auf den Reisen, auf denen es ausbricht |

**In eine Landschaft springen:** `colossus visit highland --at raid` sucht Welt für Welt eine Reise, in der es dazu kommt, und schreibt den Stand davor auf die Standardausgabe, Welt, Spieler, Wegstück und Uhrzeit auf die Fehlerausgabe. Gespielt wird mit `Route::Seek`, der die Landschaft nimmt, wann immer sie angeboten wird, vom sorgfältigen, kriegerischen und roten Spieler. An den Regeln ändert das nichts, der Stand ist erspielt. Er zählt nur, wenn der Anlass auch eintritt, falls danach niemand etwas tut. Das erste Wegstück ist ausgenommen. Landschaften heißen wie in `Biome`, klein geschrieben. `--seed` nennt die erste Welt, in der gesucht wird: Eine andere Zahl gibt eine andere Stadt.

| Anlass | wann |
| --- | --- |
| `begin` (ohne `--at`) | der Übergang in die Landschaft, das Tier steht noch in der vorigen |
| `middle` | die halbe Strecke ist geschafft |
| `fork` | die Gabelung am Ende kommt in Sicht |
| `raid` | ein Angriff wird angesagt oder beginnt |
| `tale` | eine Begegnung öffnet sich |
| `evening`, `night`, `morning` | der Abend, die Nacht oder der Morgen beginnt |
| `rain` (nicht `desert`), `storm` (nicht `ruins`, in `desert` der Sandsturm), `fog` (nur `highland` und `ruins`) | dieses Wetter erreicht uns |
| `stir` (nur `ruins`) | die Warnung bei 700 |
| `walker` (nur `ruins`) | jemand geht im Schlaf über die Straße |
| `awake` (nur `ruins`) | die Hushed stehen auf |
| `ringer` (nur `ruins`) | der Ringer wacht auf |
| `gate` (nicht `meadow` und `highland`) | dasselbe auf dem letzten Wegstück, außerhalb der Fallen City der Angriff vor dem Tor |
| `sun` (nur `desert`) | die Warnung vor der Hitze bei 600 |
| `shade` (nur `desert`) | das Tier tritt unter ein Gerippe |
| `mounds` (nur `desert`) | man sieht, dass im nächsten Schatten jemand liegt |
| `awake` (nur `desert`) | The Dry stehen auf |
| `mirage` (nur `desert`) | eine Luftspiegelung kommt in Sicht |
| `dune`, `seller`, `sled`, `ship` (nur `desert`) | diese Begegnung öffnet sich |
| `sprout`, `red`, `bloom` (nur `fungal`) | die erste Kappe wächst, eine ist rot, eine platzt und jemand blüht |
| `hosts`, `embrace` (nur `fungal`) | einer von ihnen klettert, einer hat jemanden im Arm gehabt |
| `edge` (nur `fungal`), `after` (nur `meadow`) | der Waldrand ruft, die Blüte fällt ab |
| `table`, `beds`, `ring`, `caps` (nur `fungal`) | diese Begegnung öffnet sich |
| `mark`, `deep`, `wave`, `overboard` (nur `sea`) | wir sind zu schwer für die nächste Tiefe, sind in ihr, eine Welle nimmt etwas mit, jemand schwimmt |
| `heron`, `hooked`, `old` (nur `sea`) | die Herons kommen, einer hat jemanden im Korb, The Old Heron kommt |
| `flotsam`, `town`, `chair`, `light`, `great` (nur `sea`) | etwas treibt heran, diese Begegnung öffnet sich |
| `cough`, `fever` | ein Lager kommt in Sicht, in dem jemand hustet, der erste von uns hustet |
| `outbreak`, `blanket`, `again`, `lazar` (nur `meadow`) | mehrere liegen, jemand geht allein, jemand kommt wieder, das Lazarett steht am Weg |

Ein neuer Anlass ist eine Zeile in `OCCASIONS` in `crates/cli/src/visit.rs`: ein Name, die Landschaften, in denen es ihn gibt, und eine Frage an Ereignisse und `Hud`. Ein Test besucht jede Landschaft zu jedem Anlass.

**Der Weg der Bots:** Wer an der Gabelung nach Lage wählt (`Route::Judged`), rechnet mit dem, was der Wegweiser zeigt, in Sekunden Weg: Ertrag, soweit er fehlt, und Gras gegen Zeit und Steigung, dazu die Zeichen am Weg. Müde zählt die Steigung doppelt, mit dem Frost im Nacken die Zeit dreifach (`worth` in `crates/cli/src/player/beast.rs`). Was die Halte in der Fallen City kosten, zählt halb, denn rasten muss das Tier ohnehin. Die anderen nehmen den kürzesten Weg, den sanftesten oder würfeln. Nur `Seek`, `Shun` und `Tour` kennen Namen, sie sind zum Messen da: immer, nie, und zuerst dorthin, wo er noch nicht war. **Wo jemand lauscht** (`Stealth` in `player/habits.rs`, `player/hush.rs`), bleibt der Sorgfältige bei 650 stehen, vor dem Ringer 60 unter dessen Grenze, lässt alle sich festhalten und geht bei 150 weiter. An Schlafwandlern und am Ringer geht er im langsamen Schritt vorbei. Er schickt den Trommler fort, schlägt nicht zu und antwortet dem Ringer mit dem Horn. Der Neuling steht erst bei 850 still und hält sich erst fest, wenn sie wach sind. Der Kriegerische und der Raser sind laut und kämpfen. **Nacht und Wetter** (`Heed` in `player/habits.rs`, `player/sky.rs`): Der Sorgfältige rastet am Tag nur so lange, wie es bis zum Abend reicht, und lässt das Tier nachts ausschlafen, sobald es unter 70 % Kraft hat. Der Abendkreis fällt dann in dieselbe Rast. Eine Rast schiebt er in den Nebel, im Sturm lässt er alle drei Sekunden vor jeder Böe festhalten und eilt hindurch, wenn das Tier Kraft übrig hat, im Nebel brüllt er. Der Neuling denkt nur manchmal daran und rastet nachts erst unter 45 %. »geht durch jede Nacht« und »achtet nicht aufs Wetter« zeigen, was das wert ist.

**Landschaften vergleichen:** `Stretch` (`bots/stretch.rs`) hält je Wegstück fest, was es gekostet und gebracht hat und welche Befehle es verlangte. Verglichen werden nur die Wegstücke 3 bis 7. Diese Zahlen sagen nicht, ob die Wahl gut war, denn starke Städte wählen anders als schwache. Das sagt der Gabelungsversuch (`bots/forks.rs`): derselbe Stand, jeder Weg zu Ende gespielt.

**Das Fieber** (`worth nursing`, 900 Welten, nur die Reisen, auf denen es ausbricht; wie viele ankommen, und wie viele Leute es kostet):

| Spielweise | Lappen beim ersten Husten | Lappen spät | nur Kräuter | nichts |
| --- | --- | --- | --- | --- |
| sorgfältig | 89 %, 0,9 | 83 %, 2,8 | 83 %, 3,7 | 84 %, 4,2 |
| kriegerisch | 63 %, 1,2 | 55 %, 2,5 | 55 %, 3,2 | 56 %, 3,4 |
| Neuling | 61 %, 0,6 | 56 %, 1,6 | 54 %, 1,8 | 53 %, 2,0 |

Der Lappen lohnt sich also für jeden, und am meisten sofort. Verlangt wird er nirgends: Auch wer nichts tut, verliert dadurch selten die Reise, aber viele Leute.

Ziele, an denen die Zahlen hängen:

- Wer sorgfältig spielt, kommt in 85 bis 95 von 100 Partien an, nach 25 bis 30 Minuten, mit zwei bis acht Toten, vier bis neun Kämpfen und meist einem Schütteln oder fast einem. Er verbrennt die Straße ein- bis dreimal je Reise. Die zweite Reise gelingt in etwa jedem dritten Fall.
- Ein Neuling kommt in 40 bis 55 von 100 an und verliert sonst spät, durch eine Kette von Rückschlägen. Beides ist bewusst eher gnädig: Bots klicken schneller als Menschen, und noch kein Mensch hat eine ganze Reise gespielt.
- Wer hortet, hetzt, das Tier vergisst oder den Rücken überlädt, kommt in höchstens 40 von 100 an, und jeder scheitert auf seine Art. Am schwersten hat es, wer immer hetzt oder nur die Stadt im Blick hat: Mit genug Holz baut er mehr, als sein müdes Tier trägt. Kampf und roter Weg (je 60 bis 85) sind echte Möglichkeiten, Blutrausch endet im Untergang. Eine Stadt voller Waffen ist klein und beweglich, darum wiegen Nester und Kessel schwer.
- Drei Minuten lang ist nichts gefährlich, und selten passiert länger als 40 Sekunden nichts.

So steht es am 28.12.2026 (je Spielweise 91 Welten im Bericht, für die ersten drei auch 300 mit `list`): sorgfältig 87 bis 89, roter Weg 80 bis 82, Neuling 45 bis 49, kriegerisch 66, Baumeister 44, gierig 21, nur die Stadt 11, Raser 11. Seit der letzte Kampf wirklich vor dem Tor stattfindet, trennt er: Wer gedankenlos spielt, kommt fünf Punkte seltener an, wer sorgfältig spielt, so oft wie vorher. Wer immer dieselbe Landschaft wählt, kommt fast so oft an, wer viele verschiedene wählt, am häufigsten ([bot-bericht.md](bot-bericht.md)).

**Ist ein Gebäude Pflicht oder Ballast?** (`colossus worth buildings 200`, der sorgfältige Spieler ohne ein Gebäude, und einmal mit ihm als erstem und einem mehr davon.) Fast alles liegt innerhalb des Streufehlers von zwei bis drei Punkten, kein Anfang ist Pflicht und keiner eine Falle. Ausnahmen: Ohne Moss Garden und ohne Guardhouse kommen je vier von hundert weniger an, und ohne Guardhouse sterben anderthalb Leute mehr. Ohne Archers’ Nest kämen vier mehr an (95 statt 91), aber nur, weil der Sorgfältige es schon nach den Zelten baut: Steht es erst nach Garten, Seilaufzug und Wache, kommen mit und ohne Nest 95 an, und mit ihm sterben weniger (2,7 statt 3,3). Entscheidend ist also, was zuerst Holz und Hände bekommt: Ein Garten nach drei Zelten bringt 96, nach dem Nest 90 und nach der Wache 82 von 100 ans Ziel. Früher schien der Garten allen anderen Anfängen weit überlegen. Der Grund war der Vergleichsspieler: Er kam vor lauter Wachen fast nie dazu, einen zu bauen. **Wer etwas misst, misst zuerst den Maßstab.** Ein einzelnes Gebäude prüft `colossus worth buildings 200 Garden`.

Unabhängig davon spielen einfache Spieler in `crates/sim/tests/pilot` in den Tests je 20 Partien, der vernünftige 180 (`cargo test -p colossus-sim --test balance -- --nocapture`):

| Spielweise | Ergebnis |
| --- | --- |
| vernünftig | 139 von 180 kommen an, im Schnitt nach 25 Minuten mit 12 Leuten |
| ebenso, aber ohne Wachen | 62 von 100 |
| ohne Wachen und ohne Schläge des Tiers | 4 von 20 |
| sorgt nur für die Stadt, nie für das Tier | niemand |
| roter Weg | 15 von 20, im Schnitt nach 23 Minuten, mit 8 Leuten und gut halber Gesundheit |
| jede Tat, sooft es geht | niemand |
| tut nichts | verliert im Schnitt nach 11 Minuten |

## Spielstände

Version 2 brachte den roten Weg. Stände der Version 1 lädt `save::upgrade`: Rot, Hunde und die neuen Zähler beginnen bei null. Version 3 brachte Angriffe, Leben, Feuer und das Buch der Namen: Alle sind gesund, das Buch beginnt mit denen, die da sind, und auf dem laufenden Wegstück greift niemand an.

Version 4 brachte die Begegnungen. In älteren Ständen steht die erste ein gutes Stück voraus.

Version 5 brachte Wege, die sich in Steigung und Gefahr unterscheiden, die Punkte für jede Reise und was im Buch der Namen jeder getan hat. In älteren Ständen sind alle Wege gewöhnlich, und gezählt wird von jetzt an. Sie wuchs, während schon damit gespielt wurde; `upgrade` ergänzt, was einem Stand davon fehlt.

Version 6 brachte das Feuer auf der Straße, Version 7 Angriffe in zwei Wellen, Version 8 die Hunde als eigene Todesursache und die Pause zwischen zwei Mal Grasen, Version 9 die Wartezeit der Baustellen, die Reihenfolge der Angreifer und das Kraulen, das nachwirkt. Version 10 merkt sich die Begegnungen als Liste statt als Bits einer Zahl, damit es mehr als 32 geben kann, Version 11, was eine Landschaft von uns gehört hat, Version 12 die Uhrzeit und das Wetter, Version 13 den Ausbau, die Namen an den Häusern und die Toten, nach denen noch keines heißt: In älteren Ständen sind das alle aus dem Buch der Namen. Version 14 brachte das Fieber, Version 15 die Dune Sea, Version 16 den Sporewood, Version 17 das Shallow Sea. Weil die Prüfsumme den ganzen Zustand umfasst, braucht jedes neue Feld eine neue Version, auch eines mit Vorgabewert: Sonst gälten alle Stände von vorher als beschädigt. Ausgenommen ist nur, was im Stand fehlt, solange es leer ist (`skip_serializing_if`). `tests/fixtures/old` enthält von jeder Version einen echten Stand, der nie neu geschrieben wird.
