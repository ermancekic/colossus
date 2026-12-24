//! Saves for tests and measurements, made by playing.

use crate::steward::Steward;
use crate::town::buildings;
use colossus_sim::Sim;
use colossus_sim::api::{BeastMotion, Command, Job, NewGame, Pace};

/// Journeys tried in search of the fullest town.
const JOURNEYS: u32 = 12;
/// Ticks per journey at most, about half an hour.
const LONGEST: u32 = 20_000;
/// Ticks until even the most patient beast loses its temper.
const PATIENCE: u32 = 6_000;

/// The liveliest moment of several journeys: many buildings, many people,
/// some of them on the ground, and the beast walking.
pub fn full_town() -> Sim {
    let mut fullest = (0, Sim::new(&options(0)));
    for journey in 0..JOURNEYS {
        let mut sim = Sim::new(&options(journey));
        let mut steward = Steward::default();
        for _ in 0..LONGEST {
            for command in steward.commands(&sim) {
                let _ = sim.apply(&command);
            }
            sim.step();
            if sim.tick().is_multiple_of(50) {
                let life = life(&sim);
                if life > fullest.0 {
                    fullest = (life, sim.clone());
                }
            }
        }
    }
    fullest.1
}

/// The same town a moment before the beast shakes itself.
pub fn shaking() -> Option<Sim> {
    let mut sim = full_town();
    let keepers: Vec<u32> = buildings(&sim)
        .iter()
        .filter_map(|building| sim.building(building.id))
        .filter(|info| {
            info.workers.iter().any(|worker| sim.resident(worker.id).and_then(|r| r.job) == Some(Job::Keeper))
        })
        .map(|info| info.id)
        .collect();
    for building in keepers {
        let _ = sim.apply(&Command::SetWorkers { building, count: 0 });
    }
    let _ = sim.apply(&Command::SetPace { pace: Pace::Fast });
    for _ in 0..PATIENCE {
        sim.step();
        let beast = sim.hud().beast;
        if beast.motion == BeastMotion::Bristling && beast.motion_left <= 5 {
            return Some(sim);
        }
    }
    None
}

fn options(journey: u32) -> NewGame {
    NewGame { seed: format!("town-{journey}"), beast_name: "Zottel".into() }
}

fn life(sim: &Sim) -> u32 {
    let hud = sim.hud();
    let walking = hud.beast.motion == BeastMotion::Walking && hud.beast.pace == Pace::Steady;
    if !walking || hud.outcome.is_some() || hud.people.on_ground == 0 {
        return 0;
    }
    let finished = buildings(sim).iter().filter(|building| building.finished).count() as u32;
    2 * finished + hud.people.count
}
