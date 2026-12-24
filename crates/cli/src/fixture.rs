//! Saves for tests and measurements, made by playing.

use crate::steward::Steward;
use colossus_sim::Sim;
use colossus_sim::api::{BeastMotion, Biome, BuildingKind, Command, ForkHud, NewGame, Pace};

/// Journeys tried in search of the fullest town.
const JOURNEYS: u32 = 40;
/// Ticks per journey at most, about half an hour.
const LONGEST: u32 = 20_000;
/// Ticks until even the most patient beast loses its temper.
const PATIENCE: u32 = 6_000;

/// The liveliest moment of several journeys: many buildings of many kinds,
/// many people, some of them on the ground, and the beast walking.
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

/// The same town a second and a half before the beast shakes itself, after
/// a hasty march through the highlands without food, drum or care.
pub fn shaking() -> Option<Sim> {
    let mut sim = full_town();
    let soothing = |sim: &Sim, id: u32| {
        sim.building(id).is_some_and(|b| matches!(b.kind, BuildingKind::Lodge | BuildingKind::Drum))
    };
    let soothing: Vec<u32> = sim.building_ids().filter(|id| soothing(&sim, *id)).collect();
    for building in soothing {
        let _ = sim.apply(&Command::SetWorkers { building, count: 0 });
    }
    let _ = sim.apply(&Command::SetPace { pace: Pace::Fast });
    for _ in 0..PATIENCE {
        sim.step();
        let hud = sim.hud();
        if hud.beast.motion == BeastMotion::Bristling && hud.beast.motion_left <= 15 {
            return Some(sim);
        }
        let highland = |fork: ForkHud| fork.options.iter().position(|option| option.biome == Biome::Highland);
        if let Some(option) = hud.route.fork.and_then(highland) {
            let _ = sim.apply(&Command::ChooseRoute { option: option as u8 });
        }
    }
    None
}

fn options(journey: u32) -> NewGame {
    NewGame { seed: format!("town-{journey}"), beast_name: "Shaggs".into() }
}

fn life(sim: &Sim) -> usize {
    let hud = sim.hud();
    let walking = hud.beast.motion == BeastMotion::Walking && hud.beast.pace == Pace::Steady;
    // Far enough from the goal that the save can be played on for a while.
    let midway = hud.outcome.is_none() && hud.route.journey_left > 8_000;
    if !walking || !midway || hud.people.on_ground == 0 {
        return 0;
    }
    let mut finished: Vec<BuildingKind> =
        sim.building_ids().filter_map(|id| sim.building(id)).filter(|b| b.progress == 1000).map(|b| b.kind).collect();
    let buildings = finished.len();
    finished.sort();
    finished.dedup();
    2 * (buildings + finished.len()) + hud.people.count as usize
}
