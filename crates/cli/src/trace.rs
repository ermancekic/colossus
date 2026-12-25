//! Plays reproducible games and writes down what was done and which states
//! came out. A test replays them with the wasm package and compares.

use crate::fickle::Fickle;
use crate::steward::Steward;
use colossus_sim::Sim;
use colossus_sim::api::{Command, NewGame, OutcomeKind};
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
/// Journeys the steward may lose before the trace is given up.
const ATTEMPTS: u64 = 60;

/// Games played at random, one on the Red Way, and one played well until some
/// time after the arrival, so that the whole way is covered.
pub fn full() -> Option<Trace> {
    let mut games: Vec<Game> = (1..=5).map(|seed| fickle(seed, 6_000)).collect();
    games.push((1..=ATTEMPTS).find_map(red_journey)?);
    games.push((1..=ATTEMPTS).find_map(|seed| journey(seed, 25_000))?);
    Some(Trace { every: EVERY, games })
}

/// For the slower round trip through a browser.
pub fn short() -> Trace {
    Trace { every: EVERY, games: (6..=8).map(|seed| fickle(seed, 1_500)).collect() }
}

fn fickle(seed: u64, ticks: u32) -> Game {
    let mut player = Fickle::new(seed);
    play(seed, ticks, |sim| Vec::from_iter(player.command(sim))).0
}

/// `None` if nobody has been offered in time.
fn red_journey(seed: u64) -> Option<Game> {
    let mut steward = Steward::red();
    let (game, seen) = play(seed, 12_000, |sim| steward.commands(sim));
    seen.offering.then_some(game)
}

/// `None` if the goal is not reached.
fn journey(seed: u64, ticks: u32) -> Option<Game> {
    let mut steward = Steward::default();
    let (game, seen) = play(seed, ticks, |sim| steward.commands(sim));
    seen.arrival.then_some(game)
}

/// What has happened in a game that is worth looking for.
#[derive(Default)]
struct Seen {
    arrival: bool,
    offering: bool,
}

fn play(seed: u64, ticks: u32, mut player: impl FnMut(&Sim) -> Vec<Command>) -> (Game, Seen) {
    let options = NewGame { seed: format!("trace-{seed}"), beast_name: "Shaggs".into() };
    let mut sim = Sim::new(&options);
    let mut commands = Vec::new();
    let mut hashes = Vec::new();
    let mut seen = Seen::default();
    for tick in 0..ticks {
        seen.arrival |= sim.outcome().is_some_and(|end| end.kind == OutcomeKind::Arrived);
        for command in player(&sim) {
            // Refused commands stay in: they must leave no trace on either side.
            let accepted = sim.apply(&command).is_ok();
            seen.offering |= accepted && matches!(command, Command::Offer { .. });
            commands.push((tick, command));
        }
        sim.step();
        if (tick + 1).is_multiple_of(EVERY) {
            hashes.push(format!("{:016x}", sim.hash()));
        }
    }
    (Game { options, commands, hashes }, seen)
}

#[cfg(test)]
mod tests {
    use super::*;

    const KINDS: usize = 23;

    /// The match makes sure that nobody forgets a new command here.
    fn index(command: &Command) -> usize {
        match command {
            Command::SetPace { .. } => 0,
            Command::MarkSite { .. } => 1,
            Command::Recall => 2,
            Command::ChooseRoute { .. } => 3,
            Command::Build { .. } => 4,
            Command::Move { .. } => 5,
            Command::Demolish { .. } => 6,
            Command::SetWorkers { .. } => 7,
            Command::Feed => 8,
            Command::Pet => 9,
            Command::Brace { .. } => 10,
            Command::SetReserve { .. } => 11,
            Command::Discard { .. } => 12,
            Command::TravelOn => 13,
            Command::Bleed => 14,
            Command::Goad => 15,
            Command::Offer { .. } => 16,
            Command::Stomp => 17,
            Command::Toss => 18,
            Command::Roar => 19,
            Command::ShakeOff => 20,
            Command::Arms { .. } => 21,
            Command::Decide { .. } => 22,
        }
    }

    fn accepted(trace: &Trace) -> [u32; KINDS] {
        let mut accepted = [0; KINDS];
        for game in &trace.games {
            let mut sim = Sim::new(&game.options);
            let mut now = 0;
            for (tick, command) in &game.commands {
                // Not the clock of the game, which stops when it is over.
                while now < *tick {
                    sim.step();
                    now += 1;
                }
                accepted[index(command)] += u32::from(sim.apply(command).is_ok());
            }
        }
        accepted
    }

    #[test]
    fn the_trace_covers_every_command() {
        let accepted = accepted(&full().expect("the steward never arrives"));
        assert!(accepted.iter().all(|count| *count > 0), "{accepted:?}");
    }
}
