//! Plays reproducible games and writes down what was done and which states
//! came out. A test replays them with the wasm package and compares.

use crate::fickle::Fickle;
use crate::steward::Steward;
use colossus_sim::Sim;
use colossus_sim::api::{Command, NewGame};
use serde::Serialize;

#[derive(Serialize)]
pub struct Trace {
    /// Ticks between two hashes.
    pub every: u32,
    pub games: Vec<Game>,
}

#[derive(Serialize)]
pub struct Game {
    pub options: NewGame,
    /// Ticks already done when the command was given, in order.
    pub commands: Vec<(u32, Command)>,
    pub hashes: Vec<String>,
}

const EVERY: u32 = 100;

/// `games` played at random and one played well, so that it gets far.
pub fn trace(games: u64, ticks: u32, journey: u32) -> Trace {
    let mut played: Vec<Game> = (1..=games)
        .map(|seed| {
            let mut fickle = Fickle::new(seed);
            play(seed, ticks, |sim| Vec::from_iter(fickle.command(sim)))
        })
        .collect();
    let mut steward = Steward::default();
    played.push(play(0, journey, |sim| steward.commands(sim)));
    Trace { every: EVERY, games: played }
}

fn play(seed: u64, ticks: u32, mut player: impl FnMut(&Sim) -> Vec<Command>) -> Game {
    let options = NewGame { seed: format!("trace-{seed}"), beast_name: "Zottel".into() };
    let mut sim = Sim::new(&options);
    let mut commands = Vec::new();
    let mut hashes = Vec::new();
    for tick in 0..ticks {
        for command in player(&sim) {
            // Refused commands stay in: they must leave no trace on either side.
            let _ = sim.apply(&command);
            commands.push((tick, command));
        }
        sim.step();
        if (tick + 1).is_multiple_of(EVERY) {
            hashes.push(format!("{:016x}", sim.hash()));
        }
    }
    Game { options, commands, hashes }
}
