//! Which way through the Dune Sea is the best one, and for whom? Wherever a journey comes
//! into the dunes the same moment is played to the end in every manner there is.

use super::forks::{STATES, TRIES};
use super::journey::{GIVE_UP, begin, seed};
use super::report::percent;
use super::share_out;
use crate::player::{Crossing, Habits, Player};
use colossus_sim::Sim;
use colossus_sim::api::{Biome, BuildingKind, DayPart, Event, Hud};
use std::fmt::{Result as Written, Write};

const WAYS: [(Crossing, &str); 3] =
    [(Crossing::Haste, "eilig"), (Crossing::Shade, "ruhig"), (Crossing::Night, "nachts")];

/// How things stand at the border beside [`STATES`]: guards at their posts, and how long
/// the day still is.
const MORE: [(&str, &str); 2] = [("Wachen da", "keine Wachen"), ("bald Abend", "langer Tag")];
const STANDS: usize = STATES.len() + MORE.len();

/// The end of a journey for each of [`WAYS`]: points and share of arrivals.
pub struct Entry {
    ways: [(f64, f64); WAYS.len()],
    states: [bool; STANDS],
}

fn guards(sim: &Sim) -> bool {
    let armed = |id: u32| {
        sim.building(id).is_some_and(|post| post.kind == BuildingKind::Guardhouse && !post.workers.is_empty())
    };
    sim.building_ids().any(armed)
}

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
            let states = std::array::from_fn(|state| match state {
                _ if state < STATES_END => STATES[state].2(&hud),
                STATES_END => guards(&sim),
                _ => soon_dark(&hud),
            });
            entries.push(Entry { ways: WAYS.map(|(way, _)| cross(&sim, &player, way)), states });
        }
    }
    entries
}

const STATES_END: usize = STATES.len();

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

pub fn write(text: &mut String, entries: &[Entry]) -> Written {
    writeln!(
        text,
        "Der Wüstenversuch: An jeder Grenze zur Wüste wird derselbe Stand auf jede der drei Arten {TRIES} Mal zu Ende gespielt, mit sorgfältigen, kriegerischen und wehrlosen Städten. Wie oft welche die beste war, dazu Punkte und Ankunft (von 100) im Mittel.\n"
    )?;
    let names = WAYS.map(|(_, name)| name).join(" | ");
    writeln!(text, "| Lage | Fälle | {names} | {names} |")?;
    writeln!(text, "|{}", " --- |".repeat(2 + 2 * WAYS.len()))?;
    row(text, "**alle**", entries.iter())?;
    let named = STATES.iter().map(|(yes, no, _)| (*yes, *no)).chain(MORE);
    for (state, (yes, no)) in named.enumerate() {
        for (name, holds) in [(yes, true), (no, false)] {
            row(text, name, entries.iter().filter(|entry| entry.states[state] == holds))?;
        }
    }
    writeln!(text)
}

fn row<'a>(text: &mut String, name: &str, entries: impl Iterator<Item = &'a Entry>) -> Written {
    let (mut best, mut sums, mut all) = ([0; WAYS.len()], [(0.0, 0.0); WAYS.len()], 0);
    for entry in entries {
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
