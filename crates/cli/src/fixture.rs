//! Saves for tests and measurements, made by playing.

use crate::steward::Steward;
use colossus_sim::Sim;
use colossus_sim::api::{BeastMotion, BuildingKind, Command, NewGame, Pace};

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

/// The same town a moment before the beast shakes itself.
pub fn shaking() -> Option<Sim> {
    let mut sim = full_town();
    // Nobody left to calm it down.
    let is_lodge = |id: &u32| sim.building(*id).is_some_and(|building| building.kind == BuildingKind::Lodge);
    let lodges: Vec<u32> = sim.building_ids().filter(is_lodge).collect();
    for building in lodges {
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

fn life(sim: &Sim) -> usize {
    let hud = sim.hud();
    let walking = hud.beast.motion == BeastMotion::Walking && hud.beast.pace == Pace::Steady;
    if !walking || hud.outcome.is_some() || hud.people.on_ground == 0 {
        return 0;
    }
    let mut finished: Vec<BuildingKind> =
        sim.building_ids().filter_map(|id| sim.building(id)).filter(|b| b.progress == 1000).map(|b| b.kind).collect();
    let buildings = finished.len();
    finished.sort();
    finished.dedup();
    2 * (buildings + finished.len()) + hud.people.count as usize
}
