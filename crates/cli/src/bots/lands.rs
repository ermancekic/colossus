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
    writeln!(text, "The careful player with one fixed rule for every fork, in the same worlds.\n")?;
    let named = travellers.iter().map(|group| (group.style.name(), group));
    ends(text, "This player takes the way …", [("as it fits", usual)].into_iter().chain(named))
}

/// How the journeys of some players end, one line for each of them.
fn ends<'a>(text: &mut String, who: &str, groups: impl Iterator<Item = (&'a str, &'a Group)>) -> Result {
    writeln!(text, "| {who} | Games | Arrived | Minutes | People | Dead | Health | Points |")?;
    writeln!(text, "| --- | --- | --- | --- | --- | --- | --- | --- |")?;
    for (name, group) in groups {
        let mean = |value: fn(&super::Story) -> f64| mean(group.stories.iter().map(value));
        writeln!(
            text,
            "| {name} | {} | {}% | {} | {} | {} | {:.0}% | {:.0} |",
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
        "Always through the Fallen City, as often as possible: quiet means walking, standing and listening, late means standing still only once they are among us, loud means walking on and fighting until nobody is left to wake.\n"
    )?;
    ends(text, "Style", groups.iter().map(|group| (group.style.name(), group)))?;
    writeln!(
        text,
        "And for each stretch there: minutes, share of the time standing, lead in seconds, dead, how often somebody broke down badly wounded, the mean spirit, how many sleepwalkers came and how many of them were woken, how often a group got up, how many groups came then on average, and how often the city was empty in the end.\n"
    )?;
    writeln!(
        text,
        "| Style | Minutes | stands | Lead | Dead | badly wounded | Spirit | Sleepwalkers | woken | got up | Groups | empty |"
    )?;
    writeln!(text, "|{}", " --- |".repeat(12))?;
    for group in groups {
        let Some(city) = passes(group).into_iter().find(|passes| passes.land == Biome::Ruins) else { continue };
        let woken = city.all.iter().filter(|s| s.woken > 0).count();
        let sum = |value: fn(&Stretch) -> u32| city.all.iter().map(|s| value(s)).sum::<u32>() as usize;
        let called = sum(|s| s.woken) as u32;
        writeln!(
            text,
            "| {} | {} | {:.0}% | {} | {} | {} | {:.0}% | {} | {}% | {}% | {} | {}% |",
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
        "Always through the Dune Sea, as often as possible: in haste means running from shade to shade and never stopping as long as the beast can run, calm means resting in every shade, also beside the mounds, at night means waiting for the evening in an empty shade and then walking through.\n"
    )?;
    ends(text, "Style", groups.iter().map(|group| (group.style.name(), group)))?;
    writeln!(
        text,
        "And for each stretch there: minutes, share of the time standing, lead in seconds, how food and strength changed, the greatest heat, how many fainted, how often the beast lay down, how many of the Dry got up, what they drank, dead, and how often somebody broke down badly wounded.\n"
    )?;
    writeln!(
        text,
        "| Style | Minutes | stands | Lead | Food | Strength | Heat | fainted | lay down | got up | drunk | Dead | badly wounded |"
    )?;
    writeln!(text, "|{}", " --- |".repeat(13))?;
    for group in groups {
        let Some(dunes) = passes(group).into_iter().find(|passes| passes.land == Biome::Desert) else { continue };
        let mean = |value: fn(&Stretch) -> f64| number(dunes.mean(value));
        writeln!(
            text,
            "| {} | {} | {:.0}% | {} | {} | {} | {:.0}% | {} | {} | {} | {} | {} | {} |",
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
    writeln!(text, "The same from stretch to stretch: the dead, and in brackets the badly wounded.\n")?;
    let legs = 1..8;
    let names: Vec<String> = legs.clone().map(|leg| format!("{}", leg + 1)).collect();
    writeln!(text, "| Style | {} |", names.join(" | "))?;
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
        "Means per stretch, only stretches {} to {}. “Stands” is the share of the time in which the beast rests or lies. For the goods: what was gathered, and in brackets how the stores changed. Strength, health and mean anger in percentage points, the lead in seconds.\n",
        COMPARED.start() + 1,
        COMPARED.end() + 1,
    )?;
    writeln!(
        text,
        "| Style | Land | Share | Minutes | stands | Wood | Stone | Food | Herbs | Strength | Health | Lead | People | Dead | Fights | Anger | Shakes | ends here |"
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
                format!("{}%", percent(passes.all.len(), legs)),
                number(passes.minutes() / passes.all.len() as f64),
                format!("{:.0}%", 100.0 * passes.stood()),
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
                format!("{}%", percent(passes.all.iter().filter(|s| s.lost).count(), passes.all.len())),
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
        "Commands per minute on the same stretches. Blows are Stomp, Horn Toss, Roar and Shake them off.\n"
    )?;
    writeln!(text, "| Style | Land | {} |", CHORES.join(" | "))?;
    writeln!(text, "|{}", " --- |".repeat(2 + CHORES.len()))?;
    for group in groups {
        for passes in passes(group) {
            let chores = passes.chores().map(|times| format!("{times:.2}"));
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
                "- **{} and {}**: {} of {} values differ by at least half{}{}.",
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
        "The fork experiment: the careful player travels, and at every fork the same moment is played to its end {TRIES} times with each way. “Points” and “Arrived” (of 100) say how much more the first way brought on average, “chosen well” how often the player took the better one.\n"
    )?;
    writeln!(text, "| Between | Forks | better: the first | the second | Points | Arrived | chosen well |")?;
    writeln!(text, "|{}", " --- |".repeat(7))?;
    let mut row = |name: &str, duel: Duel| {
        let each = |sum: f64| sum / duel.forks.max(1) as f64;
        writeln!(
            text,
            "| {name} | {} | {}% | {}% | {} | {} | {}% |",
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
            row(&format!("**{} or {}**", land_name(*one), land_name(*other)), all)?;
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
