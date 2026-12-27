//! Which way through the Dune Sea is the best one, and for whom? Wherever a journey comes
//! into the dunes the same moment is played to the end in every manner there is.

use super::forks::{STATES, TRIES};
use super::journey::{GIVE_UP, begin, seed};
use super::report::percent;
use super::share_out;
use crate::player::{Crossing, Habits, Player};
use colossus_sim::Sim;
use colossus_sim::api::{Biome, BuildingKind, DayPart, Event, Good, Hud};
use std::fmt::{Result as Written, Write};

const WAYS: [(Crossing, &str); 4] = [
    (Crossing::Haste, "eilig"),
    (Crossing::Shade, "ruhig"),
    (Crossing::Night, "nachts"),
    (Crossing::Judged, "nach Lage"),
];

/// Lead, ticks, with which somebody has time to wait for the evening.
const LONG_LEAD: u32 = 1_500;

/// A kind of town at the border, and how to tell.
type Meant = (&'static str, fn(&Sim, &Hud) -> bool);

/// The towns each of the ways is meant for.
const MEANT: [Meant; 4] = [
    ("für die Eiligen: Tier stark, Lager voll oder Frost nah", |_, hud| {
        let fed = hud.stores.amounts[Good::Food.index()] > 4 * hud.people.count.cast_signed();
        hud.beast.stamina > 550 && (fed || hud.frost.lead < 1_000)
    }),
    ("für die Ruhigen: Wachen und mindestens zehn Leute", |sim, hud| guards(sim) && hud.people.count >= 10),
    ("für die Nacht: keine Wachen, weiter Vorsprung, bald Abend", |sim, hud| {
        !guards(sim) && hud.frost.lead > LONG_LEAD && soon_dark(hud)
    }),
    ("für die Nacht: erstes Gerippe frei, weiter Vorsprung, bald Abend", |_, hud| {
        let first = hud.route.marks.iter().filter(|mark| mark.ahead > 0).min_by_key(|mark| mark.ahead);
        first.is_some_and(|mark| mark.sleepers.unwrap_or(0) == 0) && hud.frost.lead > LONG_LEAD && soon_dark(hud)
    }),
];

/// The end of a journey for each of [`WAYS`]: points and share of arrivals.
pub struct Entry {
    town: &'static str,
    ways: [(f64, f64); WAYS.len()],
    states: [bool; STATES.len()],
    guards: bool,
    soon_dark: bool,
    meant: [bool; MEANT.len()],
}

fn guards(sim: &Sim) -> bool {
    let mans = |id: u32| {
        sim.building(id).is_some_and(|post| post.kind == BuildingKind::Guardhouse && !post.workers.is_empty())
    };
    sim.building_ids().any(mans)
}

/// The first shade that is free may be left in the dark.
fn soon_dark(hud: &Hud) -> bool {
    match hud.sky.part {
        DayPart::Day => hud.sky.left < 700,
        DayPart::Evening | DayPart::Night => true,
        DayPart::Morning => false,
    }
}

/// Every time these towns enter the dunes in so many worlds.
pub fn play(towns: &[Habits], games: usize) -> Result<Vec<Entry>, String> {
    let journeys = share_out(games * towns.len(), |job| journey(towns[job % towns.len()], (job / towns.len()) as u32))?;
    Ok(journeys.into_iter().flatten().collect())
}

fn journey(habits: Habits, world: u32) -> Vec<Entry> {
    let (mut sim, mut player) = (begin(world), Player::new(habits, seed(world)));
    let mut entries = Vec::new();
    while sim.outcome().is_none() && sim.tick() < GIVE_UP {
        for command in player.commands(&sim) {
            // What is refused changes nothing.
            let _ = sim.apply(&command);
        }
        sim.step();
        if sim.take_events().iter().any(|event| matches!(event, Event::LegBegins { biome: Biome::Desert, .. })) {
            let hud = sim.hud();
            entries.push(Entry {
                town: habits.name,
                ways: WAYS.map(|(way, _)| cross(&sim, &player, way)),
                states: STATES.map(|(.., holds)| holds(&hud)),
                guards: guards(&sim),
                soon_dark: soon_dark(&hud),
                meant: MEANT.map(|(_, holds)| holds(&sim, &hud)),
            });
        }
    }
    entries
}

/// Plays on from the border in this manner.
fn cross(sim: &Sim, player: &Player, way: Crossing) -> (f64, f64) {
    let (mut score, mut arrived) = (0, 0);
    for luck in 0..TRIES {
        let (mut sim, mut player) = (sim.clone(), player.crossing(way));
        player.reseed(luck);
        while sim.outcome().is_none() && sim.tick() < GIVE_UP {
            for command in player.commands(&sim) {
                let _ = sim.apply(&command);
            }
            sim.step();
        }
        if let Some(end) = sim.outcome() {
            score += end.score;
            arrived += u32::from(end.kind.arrived());
        }
    }
    (f64::from(score) / TRIES as f64, f64::from(arrived) / TRIES as f64)
}

pub fn write(text: &mut String, towns: &[Habits], entries: &[Entry]) -> Written {
    writeln!(
        text,
        "Der Wüstenversuch: An jeder Grenze zur Wüste wird derselbe Stand auf jede dieser Arten {TRIES} Mal zu Ende gespielt. Wie oft welche die beste war, dazu Punkte und Ankunft (von 100) im Mittel.\n"
    )?;
    let names = WAYS.map(|(_, name)| name).join(" | ");
    writeln!(text, "| Lage | Fälle | {names} | {names} |")?;
    writeln!(text, "|{}", " --- |".repeat(2 + 2 * WAYS.len()))?;
    row(text, "**alle**", entries, |_| true)?;
    for town in towns {
        row(text, town.name, entries, |entry| entry.town == town.name)?;
    }
    for (state, (yes, no, _)) in STATES.iter().enumerate() {
        row(text, yes, entries, |entry| entry.states[state])?;
        row(text, no, entries, |entry| !entry.states[state])?;
    }
    row(text, "Wachen da", entries, |entry| entry.guards)?;
    row(text, "keine Wachen", entries, |entry| !entry.guards)?;
    row(text, "bald Abend", entries, |entry| entry.soon_dark)?;
    row(text, "langer Tag", entries, |entry| !entry.soon_dark)?;
    for (way, (name, _)) in MEANT.iter().enumerate() {
        row(text, name, entries, |entry| entry.meant[way])?;
    }
    writeln!(text)
}

fn row(text: &mut String, name: &str, entries: &[Entry], holds: impl Fn(&Entry) -> bool) -> Written {
    let (mut best, mut sums, mut all) = ([0; WAYS.len()], [(0.0, 0.0); WAYS.len()], 0);
    for entry in entries.iter().filter(|entry| holds(entry)) {
        all += 1;
        let most = entry.ways.iter().map(|(score, _)| *score).fold(f64::MIN, f64::max);
        for (way, (score, arrived)) in entry.ways.iter().enumerate() {
            best[way] += usize::from(*score >= most);
            sums[way] = (sums[way].0 + score, sums[way].1 + arrived);
        }
    }
    let each = f64::from(all.max(1) as u32);
    let best = best.map(|count| format!("{} %", percent(count, all))).join(" | ");
    let means = sums.map(|(score, arrived)| format!("{:.0} ({:.0})", score / each, 100.0 * arrived / each)).join(" | ");
    writeln!(text, "| {name} | {all} | {best} | {means} |")
}
