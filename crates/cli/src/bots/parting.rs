//! What it is worth to improve one building at one moment. The game parts there:
//! in one half it is done, in the other nothing is, and the same player plays both
//! to the end. By chance alone they go far apart, so only the average counts.

use super::{journey, report, spread};
use crate::player::{CAREFUL, Habits, Player, Town};
use colossus_sim::Sim;
use colossus_sim::api::{BuildingKind, Command, Hud};
use std::error::Error;

/// Ticks of the first moment, and between two of them.
const FIRST: u32 = 4_000;
const EVERY: u32 = 2_500;
/// How often each half is played, with different luck.
const TRIES: u64 = 2;

/// Improves nothing by itself.
const PLAIN: Habits = Habits { town: Town { improves: &[], ..CAREFUL.town }, ..CAREFUL };

/// In what state the town is: its name, that of the opposite, and whether it is so.
type Plight = (&'static str, &'static str, fn(&Hud) -> bool);
const PLIGHTS: [Plight; 5] = [
    ("no free bed", "free beds", |hud| hud.people.beds <= hud.people.count),
    ("heavy", "light", |hud| hud.load.weight * 100 > hud.load.comfort * 88),
    ("frost near", "frost far", |hud| hud.frost.lead < 900),
    ("late", "early", |hud| hud.route.leg >= 4),
    ("little wood", "much wood", |hud| hud.stores.amounts[0] < 40),
];

/// How a game ended.
#[derive(Clone, Copy)]
struct End {
    score: f64,
    people: f64,
    arrived: f64,
}

/// What one improvement has changed.
struct Parting {
    kind: BuildingKind,
    plight: [bool; PLIGHTS.len()],
    gain: End,
}

fn finish(mut sim: Sim, mut player: Player) -> End {
    while sim.outcome().is_none() && sim.tick() < 60 * journey::MINUTE {
        for command in player.commands(&sim) {
            let _ = sim.apply(&command);
        }
        sim.step();
        sim.take_events();
    }
    let end = sim.outcome();
    End {
        score: end.map_or(0.0, |end| f64::from(end.score)),
        people: f64::from(sim.hud().people.count),
        arrived: f64::from(u8::from(end.is_some_and(|end| end.kind.arrived()))),
    }
}

/// All the partings of one world.
fn part(world: u32) -> Vec<Parting> {
    let mut sim = journey::begin(world);
    let mut player = Player::new(PLAIN, journey::seed(world));
    let mut partings = Vec::new();
    while sim.outcome().is_none() && sim.tick() < 60 * journey::MINUTE {
        if sim.tick() >= FIRST && (sim.tick() - FIRST).is_multiple_of(EVERY) {
            partings.extend(part_here(&sim, &player));
        }
        for command in player.commands(&sim) {
            let _ = sim.apply(&command);
        }
        sim.step();
        sim.take_events();
    }
    partings
}

fn part_here(sim: &Sim, player: &Player) -> Vec<Parting> {
    let better = |id: &u32| {
        let mut sim = sim.clone();
        let kind = sim.building(*id)?.kind;
        sim.apply(&Command::Improve { building: *id }).ok().map(|()| (kind, sim))
    };
    let mut halves: Vec<(BuildingKind, Sim)> =
        sim.building_ids().collect::<Vec<u32>>().iter().filter_map(better).collect();
    // One of each kind is enough.
    halves.sort_by_key(|(kind, _)| *kind);
    halves.dedup_by_key(|(kind, _)| *kind);
    let hud = sim.hud();
    let plight = PLIGHTS.map(|(_, _, is)| is(&hud));
    let mut partings = Vec::new();
    for luck in (1..=TRIES).filter(|_| !halves.is_empty()) {
        let usual = finish(sim.clone(), player.with_luck(luck));
        for (kind, better) in &halves {
            let end = finish(better.clone(), player.with_luck(luck));
            let gain = End {
                score: end.score - usual.score,
                people: end.people - usual.people,
                arrived: end.arrived - usual.arrived,
            };
            partings.push(Parting { kind: *kind, plight, gain });
        }
    }
    partings
}

/// Mean and its standard error.
fn average(values: &[f64]) -> (f64, f64) {
    let mean = report::mean(values.iter().copied());
    let spread = report::mean(values.iter().map(|value| (value - mean).powi(2)));
    (mean, (spread / values.len().max(1) as f64).sqrt())
}

/// Points one improvement brings on average, in towns of every kind.
pub fn improvements(games: usize) -> Result<(), Box<dyn Error>> {
    let partings: Vec<Parting> = spread(games, |world| part(world as u32))?.into_iter().flatten().collect();
    for spec in Sim::catalog().improved {
        let all: Vec<&Parting> = partings.iter().filter(|parting| parting.kind == spec.kind).collect();
        let tell = |name: &str, some: &[&Parting]| {
            let of = |value: fn(&End) -> f64| average(&some.iter().map(|one| value(&one.gain)).collect::<Vec<f64>>());
            let (score, people, arrived) = (of(|end| end.score), of(|end| end.people), of(|end| end.arrived * 100.0));
            println!(
                "{:<8} {name:<12} {:5}  score {:+6.1} ± {:4.1}  people {:+5.2} ± {:4.2}  arrive {:+5.1} ± {:3.1} %",
                format!("{:?}", spec.kind),
                some.len(),
                score.0,
                score.1,
                people.0,
                people.1,
                arrived.0,
                arrived.1,
            );
        };
        tell("always", &all);
        for (index, (name, other, _)) in PLIGHTS.iter().enumerate() {
            let (some, rest): (Vec<&Parting>, Vec<&Parting>) = all.iter().partition(|parting| parting.plight[index]);
            tell(name, &some);
            tell(other, &rest);
        }
    }
    Ok(())
}
