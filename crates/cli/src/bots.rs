//! Lets the steward play many journeys and reports how they went.

use crate::steward::Steward;
use crate::town::buildings;
use colossus_sim::api::{NewGame, OutcomeKind};
use colossus_sim::{Sim, TICKS_PER_SECOND};

/// Ticks after which a journey counts as unfinished: an hour.
const GIVE_UP: u32 = 60 * 60 * TICKS_PER_SECOND;

pub fn report(games: u32) {
    println!("game  end         min  leaves  score  people  lost  buildings  lost  shakes  joined  wishes");
    let mut arrived = 0;
    for game in 1..=games {
        let mut sim = Sim::new(&NewGame { seed: format!("bot-{game}"), beast_name: "Zottel".into() });
        let mut steward = Steward::default();
        while sim.outcome().is_none() && sim.tick() < GIVE_UP {
            for command in steward.commands(&sim) {
                let _ = sim.apply(&command);
            }
            sim.step();
        }
        let Some(end) = sim.outcome() else {
            println!("{game:4}  unfinished");
            continue;
        };
        arrived += u32::from(end.kind == OutcomeKind::Arrived);
        let record = &end.record;
        println!(
            "{game:4}  {:10}  {:3}  {:6}  {:5}  {:6}  {:4}  {:9}  {:4}  {:6}  {:6}  {:6}",
            format!("{:?}", end.kind),
            end.ticks / 60 / TICKS_PER_SECOND,
            end.leaves,
            end.score,
            end.people,
            record.people_lost,
            buildings(&sim).len(),
            record.buildings_lost,
            record.shakes,
            record.joined,
            record.wishes_granted,
        );
    }
    println!("{arrived} of {games} arrived");
}
