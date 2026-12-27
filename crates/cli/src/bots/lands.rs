//! What the report and `colossus worth lands` tell about the lands. Works with
//! any number of them.

use super::Group;
use super::forks::{Duel, Fork, STATES, TRIES, duel};
use super::report::{mean, number, percent};
use super::stretch::{CHORES, Stretch};
use crate::player::land_name;
use colossus_sim::TICKS_PER_SECOND;
use colossus_sim::api::{Biome, Good};
use std::fmt::{Result, Write};

/// Legs that are compared, counting from 0. The first two are gentle everywhere,
/// and nobody has chosen the first.
const COMPARED: std::ops::RangeInclusive<u32> = 2..=6;
/// Two lands are played differently where one asks for something so many times as
/// often as the other, and for more than a trifle: times a minute.
const UNLIKE: f64 = 1.5;
const TRIFLE: f64 = 0.1;

/// Stretches of one style through one land, on the legs that are compared.
struct Passes<'a> {
    land: Biome,
    all: Vec<&'a Stretch>,
}

impl Passes<'_> {
    fn mean(&self, value: impl Fn(&Stretch) -> f64) -> f64 {
        mean(self.all.iter().map(|stretch| value(stretch)))
    }

    fn minutes(&self) -> f64 {
        self.all.iter().map(|stretch| f64::from(stretch.ticks)).sum::<f64>() / f64::from(60 * TICKS_PER_SECOND)
    }

    /// Share of the time the beast rests or lies.
    fn stood(&self) -> f64 {
        self.mean(|s| f64::from(s.stood)) / self.mean(|s| f64::from(s.ticks)).max(1.0)
    }

    /// How often a minute.
    fn chores(&self) -> [f64; CHORES.len()] {
        let times = |chore: usize| self.all.iter().map(|stretch| stretch.chores[chore]).sum::<u32>();
        std::array::from_fn(|chore| f64::from(times(chore)) / self.minutes().max(1.0))
    }
}

/// One entry per land this style has been in.
fn passes(group: &Group) -> Vec<Passes<'_>> {
    let compared = || group.stories.iter().flat_map(|story| &story.stretches).filter(|s| COMPARED.contains(&s.leg));
    let of = |land: &Biome| Passes { land: *land, all: compared().filter(|stretch| stretch.land == *land).collect() };
    Biome::ALL.iter().map(of).filter(|passes| !passes.all.is_empty()).collect()
}

fn signed(value: f64) -> String {
    let sign = if value > 0.0 { "+" } else { "" };
    format!("{sign}{value:.0}").replace("-0", "0")
}

/// What always and never going through a land leads to, compared with the same
/// player who judges.
pub fn always(text: &mut String, usual: &Group, travellers: &[Group]) -> Result {
    writeln!(text, "Der sorgfältige Spieler mit einer festen Regel für jede Gabelung, in denselben Welten.\n")?;
    let named = travellers.iter().map(|group| (group.style.name(), group));
    ends(text, "Er wählt den Weg …", [("nach Lage", usual)].into_iter().chain(named))
}

/// How the journeys of some players end, one line for each of them.
fn ends<'a>(text: &mut String, who: &str, groups: impl Iterator<Item = (&'a str, &'a Group)>) -> Result {
    writeln!(text, "| {who} | Partien | Ankunft | Minuten | Leute | Tote | Zustand | Punkte |")?;
    writeln!(text, "| --- | --- | --- | --- | --- | --- | --- | --- |")?;
    for (name, group) in groups {
        let mean = |value: fn(&super::Story) -> f64| mean(group.stories.iter().map(value));
        writeln!(
            text,
            "| {name} | {} | {} % | {} | {} | {} | {:.0} % | {:.0} |",
            group.stories.len(),
            group.arrivals(),
            number(mean(super::Story::minutes)),
            number(mean(|story| f64::from(story.people))),
            number(mean(|story| story.deaths.len() as f64)),
            mean(|story| f64::from(story.health) / 10.0),
            mean(|story| f64::from(story.score)),
        )?;
    }
    writeln!(text)
}

/// Whether the Fallen City can be crossed quietly as well as loudly, by a careful
/// town and by one full of weapons.
pub fn manners(text: &mut String, groups: &[Group]) -> Result {
    writeln!(
        text,
        "Immer durch die Ruinen, sooft es geht: Leise heißt gehen, stehen und lauschen, spät erst dann stillstehen, wenn sie zwischen uns sind, laut heißt weitergehen und kämpfen, bis niemand mehr zu wecken ist.\n"
    )?;
    ends(text, "Spielweise", groups.iter().map(|group| (group.style.name(), group)))?;
    writeln!(
        text,
        "Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, Tote, wie oft jemand schwer verwundet zusammenbrach, der Mut im Mittel, dazu wie viele Schlafwandler kamen und wie viele davon geweckt wurden, wie oft eine Gruppe aufstand, wie viele Gruppen dann im Mittel kamen und wie oft die Stadt am Ende leer war.\n"
    )?;
    writeln!(
        text,
        "| Spielweise | Minuten | steht | Vorsprung | Tote | schwer verwundet | Mut | Schlafwandler | geweckt | aufgewacht | Gruppen | leer |"
    )?;
    writeln!(text, "|{}", " --- |".repeat(12))?;
    for group in groups {
        let Some(city) = passes(group).into_iter().find(|passes| passes.land == Biome::Ruins) else { continue };
        let woken = city.all.iter().filter(|s| s.woken > 0).count();
        let sum = |value: fn(&Stretch) -> u32| city.all.iter().map(|s| value(s)).sum::<u32>() as usize;
        let called = sum(|s| s.woken) as u32;
        writeln!(
            text,
            "| {} | {} | {:.0} % | {} | {} | {} | {:.0} % | {} | {} % | {} % | {} | {} % |",
            group.style.name(),
            number(city.minutes() / city.all.len() as f64),
            100.0 * city.stood(),
            signed(city.mean(|s| f64::from(s.change.lead) / f64::from(TICKS_PER_SECOND))),
            number(city.mean(|s| s.deaths.len() as f64)),
            number(city.mean(|s| f64::from(s.felled))),
            city.mean(|s| f64::from(s.spirit) / 10.0),
            number(city.mean(|s| f64::from(s.walkers))),
            percent(sum(|s| s.startled), sum(|s| s.walkers)),
            percent(woken, city.all.len()),
            number(f64::from(called) / woken.max(1) as f64),
            percent(city.all.iter().filter(|s| s.emptied).count(), city.all.len()),
        )?;
    }
    writeln!(text)?;
    by_leg(text, groups, Biome::Ruins)
}

/// Whether each way through the Dune Sea is the best one for some kind of town.
pub fn crossings(text: &mut String, groups: &[Group]) -> Result {
    writeln!(
        text,
        "Immer durch die Wüste, sooft es geht: Eilig heißt von Schatten zu Schatten laufen und nie halten, solange das Tier rennen kann, ruhig in jedem Schatten rasten, auch neben den Hügeln, nachts im freien Schatten auf den Abend warten und durchgehen.\n"
    )?;
    ends(text, "Spielweise", groups.iter().map(|group| (group.style.name(), group)))?;
    writeln!(
        text,
        "Und je Wegstück dort: Minuten, Anteil der Zeit im Stand, Vorsprung in Sekunden, wie sich Nahrung und Kraft verändert haben, die größte Hitze, wie viele umfielen, wie oft sich das Tier hinlegte, wie viele Dry aufstanden, was sie tranken, Tote und wie oft jemand schwer verwundet zusammenbrach.\n"
    )?;
    writeln!(
        text,
        "| Spielweise | Minuten | steht | Vorsprung | Nahrung | Kraft | Hitze | umgefallen | hingelegt | aufgestanden | getrunken | Tote | schwer verwundet |"
    )?;
    writeln!(text, "|{}", " --- |".repeat(13))?;
    for group in groups {
        let Some(dunes) = passes(group).into_iter().find(|passes| passes.land == Biome::Desert) else { continue };
        let mean = |value: fn(&Stretch) -> f64| number(dunes.mean(value));
        writeln!(
            text,
            "| {} | {} | {:.0} % | {} | {} | {} | {:.0} % | {} | {} | {} | {} | {} | {} |",
            group.style.name(),
            number(dunes.minutes() / dunes.all.len() as f64),
            100.0 * dunes.stood(),
            signed(dunes.mean(|s| f64::from(s.change.lead) / f64::from(TICKS_PER_SECOND))),
            signed(dunes.mean(|s| f64::from(s.change.stores[Good::Food.index()]))),
            signed(dunes.mean(|s| f64::from(s.change.stamina) / 10.0)),
            dunes.mean(|s| f64::from(s.hottest) / 10.0),
            mean(|s| f64::from(s.fainted)),
            mean(|s| f64::from(s.sunk)),
            mean(|s| f64::from(s.dry)),
            mean(|s| f64::from(s.drunk)),
            mean(|s| s.deaths.len() as f64),
            mean(|s| f64::from(s.felled)),
        )?;
    }
    writeln!(text)?;
    by_leg(text, groups, Biome::Desert)
}

/// What a land costs in blood, from the first legs to the last.
fn by_leg(text: &mut String, groups: &[Group], land: Biome) -> Result {
    writeln!(text, "Dasselbe von Wegstück zu Wegstück: Tote und in Klammern schwer Verwundete.\n")?;
    let legs = 1..8;
    let names: Vec<String> = legs.clone().map(|leg| format!("{}", leg + 1)).collect();
    writeln!(text, "| Spielweise | {} |", names.join(" | "))?;
    writeln!(text, "|{}", " --- |".repeat(1 + legs.len()))?;
    for group in groups {
        let cells: Vec<String> = legs
            .clone()
            .map(|leg| {
                let stretches = group.stories.iter().flat_map(|story| &story.stretches);
                let there: Vec<&Stretch> = stretches.filter(|s| s.land == land && s.leg == leg).collect();
                let mean = |value: fn(&Stretch) -> f64| number(mean(there.iter().map(|s| value(s))));
                format!("{} ({})", mean(|s| s.deaths.len() as f64), mean(|s| f64::from(s.felled)))
            })
            .collect();
        writeln!(text, "| {} | {} |", group.style.name(), cells.join(" | "))?;
    }
    writeln!(text)
}

/// What a leg through each land takes and gives.
pub fn balance(text: &mut String, groups: &[Group]) -> Result {
    writeln!(
        text,
        "Mittel je Wegstück, nur die Wegstücke {} bis {}. »Steht« ist der Anteil der Zeit, in der das Tier rastet oder liegt. Bei den Vorräten steht, was gesammelt wurde, und in Klammern, wie sich das Lager verändert hat. Kraft, Gesundheit und Zorn (im Mittel) in Prozentpunkten, Vorsprung in Sekunden.\n",
        COMPARED.start() + 1,
        COMPARED.end() + 1,
    )?;
    writeln!(
        text,
        "| Spielweise | Landschaft | Anteil | Minuten | steht | Holz | Stein | Nahrung | Kräuter | Kraft | Gesundheit | Vorsprung | Leute | Tote | Kämpfe | Zorn | Schütteln | endet hier |"
    )?;
    writeln!(text, "|{}", " --- |".repeat(18))?;
    for group in groups {
        let lands = passes(group);
        let legs: usize = lands.iter().map(|passes| passes.all.len()).sum();
        for passes in &lands {
            let good = |good: &Good| {
                let index = good.index();
                let won = passes.mean(|s| f64::from(s.gathered[index]));
                format!("{won:.0} ({})", signed(passes.mean(|s| f64::from(s.change.stores[index]))))
            };
            let mut cells = vec![
                group.style.name().into(),
                land_name(passes.land).into(),
                format!("{} %", percent(passes.all.len(), legs)),
                number(passes.minutes() / passes.all.len() as f64),
                format!("{:.0} %", 100.0 * passes.stood()),
            ];
            cells.extend(Good::ALL.iter().map(good));
            cells.extend([
                signed(passes.mean(|s| f64::from(s.change.stamina) / 10.0)),
                signed(passes.mean(|s| f64::from(s.change.health) / 10.0)),
                signed(passes.mean(|s| f64::from(s.change.lead) / f64::from(TICKS_PER_SECOND))),
                number(passes.mean(|s| f64::from(s.change.people))),
                number(passes.mean(|s| s.deaths.len() as f64)),
                number(passes.mean(|s| f64::from(s.fights))),
                number(passes.mean(|s| f64::from(s.anger) / 10.0)),
                number(passes.mean(|s| f64::from(s.shakes))),
                format!("{} %", percent(passes.all.iter().filter(|s| s.lost).count(), passes.all.len())),
            ]);
            writeln!(text, "| {} |", cells.join(" | "))?;
        }
    }
    writeln!(text)
}

/// Whether a land is played differently: what the player does there how often.
pub fn fingerprints(text: &mut String, groups: &[Group]) -> Result {
    writeln!(
        text,
        "Befehle je Minute auf denselben Wegstücken. Schläge sind Stomp, Horn Toss, Roar und Shake them off.\n"
    )?;
    writeln!(text, "| Spielweise | Landschaft | {} |", CHORES.join(" | "))?;
    writeln!(text, "|{}", " --- |".repeat(2 + CHORES.len()))?;
    for group in groups {
        for passes in passes(group) {
            let chores = passes.chores().map(|times| format!("{times:.2}").replace('.', ","));
            writeln!(text, "| {} | {} | {} |", group.style.name(), land_name(passes.land), chores.join(" | "))?;
        }
    }
    writeln!(text)?;
    let lands = groups.first().map(passes).unwrap_or_default();
    for (index, one) in lands.iter().enumerate() {
        for other in &lands[index + 1..] {
            let unlike: Vec<&str> = one
                .chores()
                .into_iter()
                .zip(other.chores())
                .zip(CHORES)
                .filter(|((one, other), _)| (one - other).abs() > TRIFLE && one.max(*other) >= UNLIKE * one.min(*other))
                .map(|(_, chore)| chore)
                .collect();
            writeln!(
                text,
                "- **{} und {}**: {} von {} Werten unterscheiden sich um mindestens die Hälfte{}{}.",
                land_name(one.land),
                land_name(other.land),
                unlike.len(),
                CHORES.len(),
                if unlike.is_empty() { "" } else { ": " },
                unlike.join(", "),
            )?;
        }
    }
    writeln!(text)
}

/// Which of two ways was the better one, for each pair of lands. In detail also
/// how that depends on how things stood.
pub fn duels(text: &mut String, forks: &[Fork], detailed: bool) -> Result {
    writeln!(
        text,
        "Der Gabelungsversuch: Der sorgfältige Spieler reist, und an jeder Gabelung wird derselbe Stand mit jedem Weg {TRIES} Mal zu Ende gespielt. »Punkte« und »Ankunft« (von 100) sagen, was der erste Weg im Mittel mehr brachte, »gut gewählt«, wie oft der Spieler den besseren nahm.\n"
    )?;
    writeln!(text, "| Lage | Gabelungen | besser: die erste | die zweite | Punkte | Ankunft | gut gewählt |")?;
    writeln!(text, "|{}", " --- |".repeat(7))?;
    let mut row = |name: &str, duel: Duel| {
        let each = |sum: f64| sum / duel.forks.max(1) as f64;
        writeln!(
            text,
            "| {name} | {} | {} % | {} % | {} | {} | {} % |",
            duel.forks,
            percent(duel.won[0], duel.forks),
            percent(duel.won[1], duel.forks),
            signed(each(duel.points)),
            signed(100.0 * each(duel.arrivals)),
            percent(duel.right, duel.won.iter().sum()),
        )
    };
    for (index, one) in Biome::ALL.iter().enumerate() {
        for other in &Biome::ALL[index + 1..] {
            let pair = [*one, *other];
            let all = duel(forks.iter(), pair);
            if all.forks == 0 {
                continue;
            }
            row(&format!("**{} oder {}**", land_name(*one), land_name(*other)), all)?;
            for (state, (yes, no, _)) in STATES.iter().enumerate().filter(|_| detailed) {
                for (name, holds) in [(yes, true), (no, false)] {
                    let part = duel(forks.iter().filter(|fork| fork.states[state] == holds), pair);
                    if part.forks > 0 {
                        row(name, part)?;
                    }
                }
            }
        }
    }
    writeln!(text)
}
