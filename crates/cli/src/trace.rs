//! Plays reproducible games and writes down what was done and which states
//! came out. A test replays them with the wasm package and compares.

use crate::fickle::Fickle;
use crate::random::Random;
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

pub fn trace(games: u64, ticks: u32) -> Trace {
    Trace { every: EVERY, games: (1..=games).map(|seed| play(seed, ticks, &mut |_, _| {})).collect() }
}

/// `watch` sees every command and whether it was accepted.
fn play(seed: u64, ticks: u32, watch: &mut dyn FnMut(&Command, bool)) -> Game {
    let options = NewGame { seed: format!("trace-{seed}"), beast_name: "Zottel".into() };
    let mut sim = Sim::new(&options);
    let mut player = Fickle::new(seed);
    let mut pauses = Random::new(!seed);
    let mut commands = Vec::new();
    let mut hashes = Vec::new();
    let mut next = 0;
    for tick in 0..ticks {
        while next == tick {
            let command = player.command(&sim);
            watch(&command, sim.apply(&command).is_ok());
            commands.push((tick, command));
            next += pauses.below(25) as u32;
        }
        sim.step();
        if (tick + 1) % EVERY == 0 {
            hashes.push(format!("{:016x}", sim.hash()));
        }
    }
    Game { options, commands, hashes }
}
