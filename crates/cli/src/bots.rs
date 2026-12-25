//! Lets the steward play many journeys and reports how they went.

use crate::steward::Steward;
use colossus_sim::api::NewGame;
use colossus_sim::{Sim, TICKS_PER_SECOND};

/// Ticks after which a journey counts as unfinished: an hour.
const GIVE_UP: u32 = 60 * 60 * TICKS_PER_SECOND;

pub fn report(games: u32, red: bool) {
    println!(
        "game  end         min  leaves  score  people  lost  buildings  lost  shakes  joined  wishes  crushed  torn  offered  devoured  red"
    );
    let mut arrived = 0;
    for game in 1..=games {
        let mut sim = Sim::new(&NewGame { seed: format!("bot-{game}"), beast_name: "Shaggs".into() });
        let mut steward = if red { Steward::red() } else { Steward::default() };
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
        arrived += u32::from(end.kind.arrived());
        let record = &end.record;
        println!(
            "{game:4}  {:10}  {:3}  {:6}  {:5}  {:6}  {:4}  {:9}  {:4}  {:6}  {:6}  {:6}  {:7}  {:4}  {:7}  {:8}  {:3}",
            format!("{:?}", end.kind),
            end.ticks / 60 / TICKS_PER_SECOND,
            end.leaves,
            end.score,
            end.people,
            record.people_lost,
            sim.building_ids().count(),
            record.buildings_lost,
            record.shakes,
            record.joined,
            record.wishes_granted,
            record.hounds_crushed,
            record.torn,
            record.offered,
            record.devoured,
            record.reddest,
        );
    }
    println!("{arrived} of {games} arrived");
}
