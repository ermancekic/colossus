//! Which way through a land is the best one, and for whom? Wherever a journey comes to its
//! border the same moment is played to the end in every manner there is.

use super::forks::{STATES, TRIES};
use super::journey::{GIVE_UP, begin, seed};
use super::report::percent;
use super::share_out;
use crate::player::{Crossing, DREAMY, HAPPY, HEEDLESS, Habits, LIGHT, PATIENT, Player, Route, SAILOR, TIDY, Way};
use colossus_sim::Sim;
use colossus_sim::api::{Biome, BuildingKind, DayPart, Event, Good, Hud, Loss};
use std::fmt::{Result as Written, Write};

/// The ways through one land.
pub struct Trial {
    land: Biome,
    /// What the table is about.
    title: &'static str,
    ways: &'static [(Way, &'static str)],
    /// The towns each of the ways is meant for.
    meant: &'static [Meant],
}

pub static DUNES: Trial = Trial {
    land: Biome::Desert,
    title: "Der Wüstenversuch: An jeder Grenze zur Wüste",
    ways: &[
        (Way::Dunes(Crossing::Haste), "eilig"),
        (Way::Dunes(Crossing::Shade), "ruhig"),
        (Way::Dunes(Crossing::Night), "nachts"),
        (Way::Dunes(Crossing::Judged), "nach Lage"),
    ],
    meant: &MEANT,
};

pub static WOODS: Trial = Trial {
    land: Biome::Fungal,
    title: "Der Waldversuch: An jeder Grenze zum Pilzwald",
    ways: &[(Way::Wood(TIDY), "sauber"), (Way::Wood(HAPPY), "glücklich"), (Way::Wood(DREAMY), "gedankenlos")],
    meant: &[
        ("für die Sauberen: ein Paar freie Hände auf vier Dächer", |_, hud| clean(hud)),
        ("für die Glücklichen: mindestens zehn Leute, leeres Lager oder wenig Mut", |_, hud| {
            let fed = hud.stores.amounts[Good::Food.index()] > 4 * hud.people.count.cast_signed();
            hud.people.count >= 10 && (!fed || hud.people.spirit < 500)
        }),
        ("kleine Stadt, höchstens acht Leute", |_, hud| hud.people.count <= 8),
    ],
};

pub static TIDES: Trial = Trial {
    land: Biome::Sea,
    title: "Der Meerversuch: An jeder Grenze zum Meer",
    ways: &[
        (Way::Sea(LIGHT), "leicht"),
        (Way::Sea(PATIENT), "geduldig"),
        (Way::Sea(HEEDLESS), "gedankenlos"),
        (Way::Sea(SAILOR), "nach Lage"),
    ],
    meant: &[
        ("für die Leichten: volles Lager, Frost nah", |_, hud| {
            hud.stores.used * 10 > hud.stores.capacity * 7 && hud.frost.lead < 1_500
        }),
        ("für die Geduldigen: weiter Vorsprung, müdes Tier", |_, hud| {
            hud.frost.lead > LONG_LEAD && hud.beast.stamina < 600
        }),
        ("schwer: über 95 Prozent Last", |_, hud| hud.load.weight * 100 > hud.load.comfort * 95),
        ("leicht: unter 80 Prozent Last", |_, hud| hud.load.weight * 100 < hud.load.comfort * 80),
    ],
};

fn clean(hud: &Hud) -> bool {
    let roofs = hud.land.as_ref().and_then(|land| land.caps.as_ref()).map_or(0, |caps| caps.roofs);
    hud.people.idle * 4 >= roofs
}

/// Lead, ticks, with which somebody has time to wait for the evening.
const LONG_LEAD: u32 = 1_500;

/// A kind of town at the border, and how to tell.
type Meant = (&'static str, fn(&Sim, &Hud) -> bool);

const MEANT: [Meant; 3] = [
    // Only above half its strength haste is cheap, so it takes more than that.
    ("für die Eiligen: Tier sehr stark, Lager voll oder Frost nah", |_, hud| {
        let fed = hud.stores.amounts[Good::Food.index()] > 4 * hud.people.count.cast_signed();
        hud.beast.stamina > 750 && (fed || hud.frost.lead < 1_000)
    }),
    ("für die Ruhigen: Wachen und mindestens zehn Leute", |sim, hud| guards(sim) && hud.people.count >= 10),
    ("für die Nacht: keine Wachen, weiter Vorsprung, bald Abend", |sim, hud| {
        !guards(sim) && hud.frost.lead > LONG_LEAD && soon_dark(hud)
    }),
];

/// The end of a journey for each of the ways: points and share of arrivals. And what
/// happened until the next border: in bloom or in the water, stayed there, dead, food won.
pub struct Entry {
    town: &'static str,
    ways: Vec<(f64, f64)>,
    leg: Vec<[f64; 4]>,
    states: [bool; STATES.len()],
    guards: bool,
    soon_dark: bool,
    meant: Vec<bool>,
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

/// Every time these towns come to that border in so many worlds.
pub fn play(trial: &Trial, towns: &[Habits], games: usize) -> Result<Vec<Entry>, String> {
    let towns: Vec<Habits> = towns.iter().map(|town| town.going(Route::Seek(trial.land))).collect();
    let journeys =
        share_out(games * towns.len(), |job| journey(trial, towns[job % towns.len()], (job / towns.len()) as u32))?;
    Ok(journeys.into_iter().flatten().collect())
}

fn journey(trial: &Trial, habits: Habits, world: u32) -> Vec<Entry> {
    let (mut sim, mut player) = (begin(world), Player::new(habits, seed(world)));
    let mut entries = Vec::new();
    while sim.outcome().is_none() && sim.tick() < GIVE_UP {
        for command in player.commands(&sim) {
            // What is refused changes nothing.
            let _ = sim.apply(&command);
        }
        sim.step();
        let enters = |event: &Event| matches!(event, Event::LegBegins { biome, .. } if *biome == trial.land);
        if sim.take_events().iter().any(enters) {
            let hud = sim.hud();
            let crossed: Vec<_> = trial.ways.iter().map(|(way, _)| cross(&sim, &player, *way)).collect();
            entries.push(Entry {
                town: habits.name,
                ways: crossed.iter().map(|(end, _)| *end).collect(),
                leg: crossed.iter().map(|(_, leg)| *leg).collect(),
                states: STATES.map(|(.., holds)| holds(&hud)),
                guards: guards(&sim),
                soon_dark: soon_dark(&hud),
                meant: trial.meant.iter().map(|(_, holds)| holds(&sim, &hud)).collect(),
            });
        }
    }
    entries
}

/// Plays on from the border in this manner.
fn cross(sim: &Sim, player: &Player, way: Way) -> ((f64, f64), [f64; 4]) {
    let (mut score, mut arrived) = (0, 0);
    let mut sums = [0; 4];
    for luck in 0..TRIES {
        let (mut sim, mut player) = (sim.clone(), player.through(way));
        player.reseed(luck);
        let (leg, food) = (sim.hud().route.leg, sim.hud().stores.amounts[Good::Food.index()]);
        let mut there = true;
        while sim.outcome().is_none() && sim.tick() < GIVE_UP {
            for command in player.commands(&sim) {
                let _ = sim.apply(&command);
            }
            sim.step();
            let events = sim.take_events();
            if there {
                for event in events {
                    match event {
                        Event::CapBursts { names, .. } | Event::HostBursts { names, .. } => {
                            sums[0] += names.len() as i32
                        }
                        Event::Blooms { .. } | Event::Swims { .. } => sums[0] += 1,
                        Event::PersonLost { loss: Loss::Stayed | Loss::Drowned | Loss::Taken, .. } => sums[1] += 1,
                        Event::PersonLost { .. } => sums[2] += 1,
                        _ => {}
                    }
                }
                if sim.hud().route.leg != leg {
                    there = false;
                    sums[3] += sim.hud().stores.amounts[Good::Food.index()] - food;
                }
            }
        }
        if let Some(end) = sim.outcome() {
            score += end.score;
            arrived += u32::from(end.kind.arrived());
        }
    }
    let each = |sum: i32| f64::from(sum) / TRIES as f64;
    ((f64::from(score) / TRIES as f64, f64::from(arrived) / TRIES as f64), sums.map(each))
}

pub fn write(text: &mut String, trial: &Trial, towns: &[Habits], entries: &[Entry]) -> Written {
    writeln!(
        text,
        "{} wird derselbe Stand auf jede dieser Arten {TRIES} Mal zu Ende gespielt. Wie oft welche die beste war, dazu Punkte und Ankunft (von 100) im Mittel.\n",
        trial.title
    )?;
    let names = trial.ways.iter().map(|(_, name)| *name).collect::<Vec<_>>().join(" | ");
    writeln!(text, "| Lage | Fälle | {names} | {names} |")?;
    writeln!(text, "|{}", " --- |".repeat(2 + 2 * trial.ways.len()))?;
    let ways = trial.ways.len();
    row(text, "**alle**", ways, entries, |_| true)?;
    for town in towns {
        row(text, town.name, ways, entries, |entry| entry.town == town.name)?;
    }
    for (state, (yes, no, _)) in STATES.iter().enumerate() {
        row(text, yes, ways, entries, |entry| entry.states[state])?;
        row(text, no, ways, entries, |entry| !entry.states[state])?;
    }
    row(text, "Wachen da", ways, entries, |entry| entry.guards)?;
    row(text, "keine Wachen", ways, entries, |entry| !entry.guards)?;
    row(text, "bald Abend", ways, entries, |entry| entry.soon_dark)?;
    row(text, "langer Tag", ways, entries, |entry| !entry.soon_dark)?;
    for (way, (name, _)) in trial.meant.iter().enumerate() {
        row(text, name, ways, entries, |entry| entry.meant[way])?;
    }
    writeln!(text, "\nBis zur nächsten Grenze im Mittel: blühen oder schwimmen, bleiben, sterben, Nahrung.\n")?;
    for town in towns {
        for (way, (_, name)) in trial.ways.iter().enumerate() {
            let there: Vec<&[f64; 4]> = entries.iter().filter(|e| e.town == town.name).map(|e| &e.leg[way]).collect();
            let mean = |index: usize| there.iter().map(|leg| leg[index]).sum::<f64>() / there.len().max(1) as f64;
            let [blooms, stay, die, food] = [0, 1, 2, 3].map(mean);
            writeln!(text, "- {}, {name}: {blooms:.1} · {stay:.2} · {die:.2} · {food:+.0}", town.name)?;
        }
    }
    writeln!(text)
}

fn row(text: &mut String, name: &str, ways: usize, entries: &[Entry], holds: impl Fn(&Entry) -> bool) -> Written {
    let (mut best, mut sums, mut all) = (vec![0; ways], vec![(0.0, 0.0); ways], 0);
    for entry in entries.iter().filter(|entry| holds(entry)) {
        all += 1;
        let most = entry.ways.iter().map(|(score, _)| *score).fold(f64::MIN, f64::max);
        for (way, (score, arrived)) in entry.ways.iter().enumerate() {
            best[way] += usize::from(*score >= most);
            sums[way] = (sums[way].0 + score, sums[way].1 + arrived);
        }
    }
    let each = f64::from(all.max(1) as u32);
    let best: Vec<String> = best.into_iter().map(|count| format!("{} %", percent(count, all))).collect();
    let mean = |(score, arrived): (f64, f64)| format!("{:.0} ({:.0})", score / each, 100.0 * arrived / each);
    let means: Vec<String> = sums.into_iter().map(mean).collect();
    let (best, means) = (best.join(" | "), means.join(" | "));
    writeln!(text, "| {name} | {all} | {best} | {means} |")
}
