//! How fast the game runs. Meaningful in release builds only:
//! `cargo test --release -p colossus-sim --test speed -- --ignored --nocapture`

mod pilot;

use colossus_sim::Sim;
use pilot::{Pilot, new_game};
use std::time::Instant;

/// The most crowded moment of several journeys, and the thick of their hardest fight.
fn busy_games() -> (Sim, Sim) {
    let mut crowded = (0, new_game(0));
    let mut fight = (0, new_game(0));
    for seed in 0..10 {
        let mut sim = new_game(seed);
        let mut pilot = Pilot::sensible();
        while sim.outcome().is_none() && sim.tick() < 24_000 {
            pilot.play(&mut sim);
            sim.step();
            if !sim.tick().is_multiple_of(50) {
                continue;
            }
            let hud = sim.hud();
            let foes: u32 = hud.war.here.iter().map(|foes| foes.count).sum();
            if hud.people.count > crowded.0 {
                crowded = (hud.people.count, sim.clone());
            }
            if foes * hud.people.count > fight.0 {
                fight = (foes * hud.people.count, sim.clone());
            }
        }
    }
    (crowded.1, fight.1)
}

fn rate(sim: &Sim, ticks: u32) -> f64 {
    let rounds = 200_000 / ticks;
    let start = Instant::now();
    for _ in 0..rounds {
        let mut copy = sim.clone();
        for _ in 0..ticks {
            copy.step();
        }
        copy.take_events();
    }
    f64::from(rounds * ticks) / start.elapsed().as_secs_f64()
}

#[test]
#[ignore = "measures time, for release builds"]
fn runs_a_hundred_thousand_ticks_per_second() {
    let (crowded, fight) = busy_games();
    // A fight is soon over, so only its first seconds count.
    for (what, sim, ticks) in [("crowded", crowded, 1_000), ("fight", fight, 100)] {
        let hud = sim.hud();
        let rate = rate(&sim, ticks);
        println!("{what}: {} people, {:?}, {rate:.0} ticks per second", hud.people.count, hud.war.here);
        assert!(rate > 100_000.0, "only {rate:.0} ticks per second");
    }
}
