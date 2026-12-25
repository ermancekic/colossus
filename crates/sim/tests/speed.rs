//! How fast the game runs. Meaningful in release builds only:
//! `cargo test --release -p colossus-sim --test speed -- --ignored --nocapture`

mod pilot;

use colossus_sim::Sim;
use pilot::{Pilot, new_game};
use std::time::Instant;

/// People in a town that counts as grown.
const GROWN: u32 = 14;

/// A game at the moment when so many live in the town.
fn grown_town(seed: u32) -> Option<Sim> {
    let mut sim = new_game(seed);
    let mut pilot = Pilot::sensible();
    while sim.outcome().is_none() {
        pilot.play(&mut sim);
        sim.step();
        if sim.hud().people.count >= GROWN {
            return Some(sim);
        }
    }
    None
}

#[test]
#[ignore = "measures time, for release builds"]
fn runs_a_hundred_thousand_ticks_per_second() {
    let sim = (0..40).find_map(grown_town).expect("no town grows");
    let mut ticks = 0;
    let start = Instant::now();
    for _ in 0..200 {
        let mut copy = sim.clone();
        for _ in 0..1_000 {
            copy.step();
            ticks += 1;
        }
        copy.take_events();
    }
    let rate = f64::from(ticks) / start.elapsed().as_secs_f64();
    println!("{} people, {rate:.0} ticks per second", sim.hud().people.count);
    assert!(rate > 100_000.0, "only {rate:.0} ticks per second");
}
