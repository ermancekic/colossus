//! Was it the right way? At every fork of a journey the same moment is played to
//! the end on each of the ways. Who only counts how journeys through a land end
//! compares strong towns with weak ones, because they do not choose alike.

use super::journey::{GIVE_UP, begin, seed};
use super::share_out;
use crate::player::{Habits, Player};
use colossus_sim::Sim;
use colossus_sim::api::{Biome, Command, Good, Hud};
use std::cmp::Ordering;

/// How often each way is played, every time with other luck of the player.
pub const TRIES: u64 = 4;

/// A way from a fork to the end.
#[derive(Clone, Copy)]
pub struct Way {
    pub land: Biome,
    /// Points on average.
    pub score: f64,
    /// Share of the tries that arrived.
    pub arrived: f64,
}

pub struct Fork {
    pub ways: Vec<Way>,
    /// Which one the player took.
    pub taken: usize,
    /// Which of [`STATES`] held.
    pub states: [bool; STATES.len()],
}

/// A state of things, its opposite, and how to tell.
type State = (&'static str, &'static str, fn(&Hud) -> bool);

/// What a choice may depend on.
pub const STATES: [State; 6] = [
    ("Tier satt", "Tier hungrig", |hud| hud.beast.satiety > 600),
    ("Tier stark", "Tier müde", |hud| hud.beast.stamina > 550),
    ("Frost fern", "Frost nah", |hud| hud.frost.lead > 1_000),
    ("viel zu essen", "wenig zu essen", |hud| stock(hud, Good::Food) > 7 * hud.people.count.cast_signed()),
    ("Holz da", "kaum Holz", |hud| stock(hud, Good::Wood) >= 30),
    ("mindestens zehn Leute", "weniger Leute", |hud| hud.people.count >= 10),
];

fn stock(hud: &Hud, good: Good) -> i32 {
    hud.stores.amounts[good.index()]
}

/// The forks of these worlds, as this player comes to them.
pub fn play(habits: Habits, games: usize) -> Result<Vec<Fork>, String> {
    Ok(share_out(games, |world| journey(habits, world as u32))?.into_iter().flatten().collect())
}

fn journey(habits: Habits, world: u32) -> Vec<Fork> {
    let mut sim = begin(world);
    let mut player = Player::new(habits, seed(world));
    let mut forks = Vec::new();
    while sim.outcome().is_none() && sim.tick() < GIVE_UP {
        for command in player.commands(&sim) {
            if let Command::ChooseRoute { option } = command
                && let Some(fork) = sim.hud().route.fork
            {
                let ways = 0..fork.options.len() as u8;
                forks.push(Fork {
                    ways: ways.map(|way| walk(&sim, &player, way, fork.options[usize::from(way)].biome)).collect(),
                    taken: usize::from(option),
                    states: STATES.map(|(.., holds)| holds(&sim.hud())),
                });
            }
            // What is refused changes nothing.
            let _ = sim.apply(&command);
        }
        sim.step();
    }
    forks
}

/// Plays on from here on one of the ways.
fn walk(sim: &Sim, player: &Player, option: u8, land: Biome) -> Way {
    let (mut score, mut arrived) = (0, 0);
    for luck in 0..TRIES {
        let (mut sim, mut player) = (sim.clone(), player.clone());
        player.reseed(luck);
        let _ = sim.apply(&Command::ChooseRoute { option });
        while sim.outcome().is_none() && sim.tick() < GIVE_UP {
            for command in player.commands(&sim) {
                let _ = sim.apply(&command);
            }
            sim.step();
        }
        if let Some(end) = sim.outcome() {
            score += end.score;
            arrived += u32::from(end.kind.arrived());
        }
    }
    Way { land, score: f64::from(score) / TRIES as f64, arrived: f64::from(arrived) / TRIES as f64 }
}

/// One land against another at all forks that offered both.
#[derive(Default)]
pub struct Duel {
    pub forks: usize,
    /// How often the first one was the better way, and how often the second.
    pub won: [usize; 2],
    /// Points and share of arrivals the first one brought more, all together.
    pub points: f64,
    pub arrivals: f64,
    /// Forks at which the player took the better one.
    pub right: usize,
}

/// Forks that count, one land against another.
pub fn duel<'a>(forks: impl Iterator<Item = &'a Fork>, pair: [Biome; 2]) -> Duel {
    let mut duel = Duel::default();
    for fork in forks {
        let place = pair.map(|land| fork.ways.iter().position(|way| way.land == land));
        let [Some(one), Some(other)] = place else { continue };
        let (first, second) = (fork.ways[one], fork.ways[other]);
        duel.forks += 1;
        duel.points += first.score - second.score;
        duel.arrivals += first.arrived - second.arrived;
        let better = match first.score.total_cmp(&second.score) {
            Ordering::Greater => 0,
            Ordering::Less => 1,
            Ordering::Equal => continue,
        };
        duel.won[better] += 1;
        duel.right += usize::from(fork.taken == [one, other][better]);
    }
    duel
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_duel_counts_the_forks_that_offered_both() {
        let [one, other] = [Biome::Meadow, Biome::Highland];
        let fork = |ways: [(Biome, f64); 2], taken| Fork {
            ways: ways.map(|(land, score)| Way { land, score, arrived: score / 1_000.0 }).to_vec(),
            taken,
            states: Default::default(),
        };
        let forks = [
            fork([(one, 900.0), (other, 500.0)], 0),
            // The other way round, and the worse one taken.
            fork([(other, 700.0), (one, 100.0)], 1),
            // Nobody wins.
            fork([(one, 300.0), (other, 300.0)], 0),
            fork([(one, 800.0), (one, 200.0)], 0),
        ];
        let duel = duel(forks.iter(), [one, other]);
        assert_eq!((duel.forks, duel.won, duel.right), (3, [1, 1], 1));
        assert!((duel.points + 200.0).abs() < 1e-9 && (duel.arrivals + 0.2).abs() < 1e-9);
    }
}
