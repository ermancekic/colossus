//! Saves for tests, measurements and pictures, each reached by real play.

use crate::player::{CAREFUL, Habits, Player, RED, WARLIKE};
use colossus_sim::Sim;
use colossus_sim::api::{BeastMotion, Biome, BuildingKind, Command, ForkHud, Hud, Job, NewGame, Pace};

/// Journeys tried in search of the best moment.
const JOURNEYS: u32 = 40;
/// Ticks per journey at most, about an hour.
const LONGEST: u32 = 36_000;
/// Ticks between two looks.
const EVERY: u32 = 10;
/// Ticks until even the most patient beast loses its temper.
const PATIENCE: u32 = 6_000;

pub fn make(name: &str) -> Result<Sim, String> {
    let found = match name {
        "full-town" => best(CAREFUL, full_town),
        "shaking" => best(CAREFUL, full_town).and_then(shaking),
        "battle" => best(WARLIKE, battle),
        "wyrm" => best(WARLIKE, wyrm),
        "red" => best(RED, red),
        _ => return Err(format!("there is no save called {name}: full-town, shaking, battle, wyrm, red")),
    };
    found.ok_or_else(|| format!("no journey comes to {name}"))
}

/// The moment of many journeys that is worth most. Zero is worth nothing.
fn best(habits: Habits, worth: fn(&Sim, &Hud) -> u32) -> Option<Sim> {
    let mut best = (0, None);
    for journey in 0..JOURNEYS {
        let options = NewGame { seed: format!("town-{journey}"), beast_name: "Shaggs".into() };
        let mut sim = Sim::new(&options);
        let mut player = Player::new(habits, journey.into());
        while sim.outcome().is_none() && sim.tick() < LONGEST {
            for command in player.commands(&sim) {
                let _ = sim.apply(&command);
            }
            sim.step();
            if sim.tick().is_multiple_of(EVERY) {
                let value = worth(&sim, &sim.hud());
                if value > best.0 {
                    best = (value, Some(sim.clone()));
                }
            }
        }
    }
    best.1
}

/// Finished buildings, above all how many kinds of them, and people.
fn size(sim: &Sim, hud: &Hud) -> u32 {
    let mut kinds: Vec<BuildingKind> =
        sim.building_ids().filter_map(|id| sim.building(id)).filter(|b| b.progress == 1_000).map(|b| b.kind).collect();
    let buildings = kinds.len();
    kinds.sort();
    kinds.dedup();
    (2 * buildings + 5 * kinds.len()) as u32 + hud.people.count
}

/// Far enough from the goal that the save can be played on for a while.
fn midway(hud: &Hud) -> bool {
    hud.outcome.is_none() && hud.route.journey_left > 6_000
}

/// Many buildings of many kinds, many people, some of them on the ground, and
/// the beast walking in peace.
fn full_town(sim: &Sim, hud: &Hud) -> u32 {
    let walking = hud.beast.motion == BeastMotion::Walking && hud.beast.pace == Pace::Steady;
    let peace = hud.war.here.is_empty() && hud.war.coming.is_none() && hud.hounds.count == 0;
    if walking && peace && midway(hud) && hud.people.on_ground > 0 { size(sim, hud) } else { 0 }
}

/// Attackers among the houses of a defended town, and something burns.
fn battle(sim: &Sim, hud: &Hud) -> u32 {
    let war = &hud.war;
    let foes: u32 = war.here.iter().map(|foes| foes.count).sum();
    let guards = hud.people.jobs.iter().any(|job| job.job == Job::Guard && job.filled > 1);
    // Right after a roar everybody stands stiff.
    let stiff = war.blows.roar > 340;
    if !midway(hud) || war.wyrm.is_some() || war.aboard < 2 || war.fires == 0 || !guards || foes < 5 || stiff {
        return 0;
    }
    size(sim, hud) + 6 * war.aboard.min(4) + 2 * foes.min(9) + 6 * war.fires.min(2) + 5 * war.here.len() as u32
}

/// The great fight has just begun, before a town that can take it.
fn wyrm(sim: &Sim, hud: &Hud) -> u32 {
    let fresh = hud.war.wyrm.as_ref().is_some_and(|wyrm| wyrm.strength > 800 && wyrm.toss_now.is_some());
    if fresh { size(sim, hud) } else { 0 }
}

/// The Red Colossus with a town that still lives.
fn red(sim: &Sim, hud: &Hud) -> u32 {
    let walking = hud.beast.motion == BeastMotion::Walking;
    if walking && midway(hud) && hud.beast.stage == 3 && hud.people.count > 5 { size(sim, hud) } else { 0 }
}

/// The same town a second and a half before the beast shakes itself, after
/// a hasty march through the highlands without food, drum or care.
fn shaking(mut sim: Sim) -> Option<Sim> {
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
        let peace = hud.war.here.is_empty() && hud.hounds.count == 0;
        if hud.beast.motion == BeastMotion::Bristling && hud.beast.motion_left <= 15 && peace {
            return Some(sim);
        }
        let highland = |fork: ForkHud| fork.options.iter().position(|option| option.biome == Biome::Highland);
        if let Some(option) = hud.route.fork.and_then(highland) {
            let _ = sim.apply(&Command::ChooseRoute { option: option as u8 });
        }
    }
    None
}
