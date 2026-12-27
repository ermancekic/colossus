//! Plays reproducible games and writes down what was done and which states
//! came out. A test replays them with the wasm package and compares.

use crate::fickle::Fickle;
use crate::player::{CAREFUL, DARING, HAPPY, Habits, LATE, Player, RED, Route};
use colossus_sim::Sim;
use colossus_sim::api::{Biome, Command, Event, Hud, NewGame, OutcomeKind};
use serde::Serialize;
use std::collections::BTreeSet;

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
/// Journeys that may be lost before the trace is given up.
const ATTEMPTS: u64 = 60;
/// Journeys tried in search of one through every land.
const TOURS: u64 = 40;

/// Games played at random, one on the Red Way, one played well until some time
/// after the arrival, with hounds, a fire, a burial and an attack before a signpost on
/// the way, and one that is loud in as many lands as possible, so that every part of the
/// game is covered.
pub fn full() -> Option<Trace> {
    let mut games: Vec<Game> = (1..=5).map(|seed| fickle(seed, 6_000)).collect();
    games.push((1..=ATTEMPTS).find_map(red_journey)?);
    games.push((1..=ATTEMPTS).find_map(|seed| journey(seed, 25_000))?);
    games.push(tour()?);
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
    let mut player = Player::new(RED, seed);
    let (game, seen) = play(seed, 12_000, |sim| player.commands(sim));
    seen.offering.then_some(game)
}

/// `None` if the goal is not reached, or if nothing bad has happened before.
fn journey(seed: u64, ticks: u32) -> Option<Game> {
    let mut player = Player::new(CAREFUL, seed);
    let (game, seen) = play(seed, ticks, |sim| match sim.outcome() {
        // Refused after a lost game, which does no harm.
        Some(_) => vec![Command::TravelOn],
        None => player.commands(sim),
    });
    (seen.arrival && seen.fire && seen.burial && seen.torn && seen.hounds).then_some(game)
}

/// The first journey through every land on which the last watchman wakes up, a yellow rag
/// is hung and a cap bursts, or the one that comes closest to that. Whoever is quiet in
/// time never meets him, and whoever leaves everybody behind who coughs has no fever.
fn tour() -> Option<Game> {
    let loud = Habits { stealth: LATE, nursing: DARING, wood: HAPPY, ..CAREFUL.going(Route::Tour) };
    let mut best: Option<(Game, (usize, u32))> = None;
    for seed in 1..=TOURS {
        let mut player = Player::new(loud, seed);
        let (game, seen) = play(seed, 18_000, |sim| player.commands(sim));
        let covers = (seen.lands.len(), [seen.rag, seen.ringer, seen.cap].map(u32::from).iter().sum());
        if best.as_ref().is_none_or(|(_, most)| covers > *most) {
            best = Some((game, covers));
        }
        if covers == (Biome::ALL.len(), 3) {
            break;
        }
    }
    best.map(|(game, _)| game)
}

/// What has happened in a game that is worth looking for.
#[derive(Default)]
struct Seen {
    lands: BTreeSet<Biome>,
    arrival: bool,
    offering: bool,
    fire: bool,
    burial: bool,
    /// An attack has been announced while a fork still waited for an answer.
    torn: bool,
    ringer: bool,
    rag: bool,
    cap: bool,
    hounds: bool,
}

fn play(seed: u64, ticks: u32, mut player: impl FnMut(&Sim) -> Vec<Command>) -> (Game, Seen) {
    let options = NewGame { seed: format!("trace-{seed}"), beast_name: "Shaggs".into(), known: vec![] };
    let mut sim = Sim::new(&options);
    let mut commands = Vec::new();
    let mut hashes = Vec::new();
    let mut seen = Seen { lands: BTreeSet::from([sim.hud().route.biome]), ..Seen::default() };
    for tick in 0..ticks {
        seen.arrival |= sim.outcome().is_some_and(|end| end.kind == OutcomeKind::Arrived);
        for command in player(&sim) {
            // Refused commands stay in: they must leave no trace on either side.
            let accepted = sim.apply(&command).is_ok();
            seen.offering |= accepted && matches!(command, Command::Offer { .. });
            seen.rag |= accepted && matches!(command, Command::Isolate { .. });
            commands.push((tick, command));
        }
        sim.step();
        for event in sim.take_events() {
            seen.fire |= matches!(event, Event::FireBreaksOut { .. });
            seen.burial |= matches!(event, Event::Buried { .. });
            seen.ringer |= matches!(event, Event::RingerWakes);
            seen.hounds |= matches!(event, Event::HoundsGone { .. });
            seen.cap |= matches!(event, Event::CapBursts { .. });
            seen.torn |= matches!(event, Event::RaidComing { .. }) && has_to_choose(&sim.hud());
            if let Event::LegBegins { biome, .. } = event {
                seen.lands.insert(biome);
            }
        }
        if (tick + 1).is_multiple_of(EVERY) {
            hashes.push(format!("{:016x}", sim.hash()));
        }
    }
    (Game { options, commands, hashes }, seen)
}

/// Long enough before the signpost, and nothing else asks for anything.
fn has_to_choose(hud: &Hud) -> bool {
    let fork = hud.route.fork.as_ref();
    hud.encounter.is_none() && fork.is_some_and(|fork| fork.choice.is_none() && fork.ahead > 450)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::bots::seen::{COMMANDS, command_index};

    fn accepted(trace: &Trace) -> [u32; COMMANDS.len()] {
        let mut accepted = [0; COMMANDS.len()];
        for game in &trace.games {
            let mut sim = Sim::new(&game.options);
            let mut now = 0;
            for (tick, command) in &game.commands {
                // Not the clock of the game, which stops when it is over.
                while now < *tick {
                    sim.step();
                    now += 1;
                }
                accepted[command_index(command)] += u32::from(sim.apply(command).is_ok());
            }
        }
        accepted
    }

    #[test]
    fn the_trace_covers_every_command() {
        let accepted = accepted(&full().expect("nobody ever arrives"));
        let never: Vec<&str> =
            COMMANDS.iter().zip(accepted).filter(|(_, count)| *count == 0).map(|(name, _)| *name).collect();
        assert!(never.is_empty(), "never accepted: {never:?}");
    }
}
