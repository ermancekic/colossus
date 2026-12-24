//! Whole journeys with simple players. Prints a table with `--nocapture`.

mod pilot;

use colossus_sim::api::*;
use pilot::{Pilot, new_game};

struct Report {
    kind: OutcomeKind,
    minutes: f32,
    hud: Hud,
}

fn journey(seed: u32, mut pilot: Option<Pilot>) -> Report {
    let mut sim = new_game(seed);
    while sim.outcome().is_none() && sim.tick() < 60 * 600 {
        if let Some(pilot) = &mut pilot {
            pilot.play(&mut sim);
        }
        sim.step();
        sim.take_events();
    }
    let hud = sim.hud();
    let end = hud.outcome.clone().expect("a journey ends within an hour");
    let minutes = end.ticks as f32 / 600.0;
    println!(
        "{seed:3} {:?} {minutes:5.1} min  people {:2}  health {:4}  mood {:4}  frost {:5}  load {:4}  score {:4}  leaves {}  {:?}",
        end.kind,
        end.people,
        hud.beast.health,
        hud.beast.mood,
        hud.frost.distance,
        hud.load.weight * 1_000 / hud.load.comfort,
        end.score,
        end.leaves,
        end.record,
    );
    Report { kind: end.kind, minutes, hud }
}

#[test]
fn sensible_play_reaches_the_valley() {
    let reports: Vec<Report> = (0..20).map(|seed| journey(seed, Some(Pilot::sensible()))).collect();
    let arrived: Vec<&Report> = reports.iter().filter(|report| report.kind == OutcomeKind::Arrived).collect();
    assert!(arrived.len() >= 18, "only {} of 20 arrived", arrived.len());
    let good = arrived.iter().filter(|r| (22.0..=32.0).contains(&r.minutes) && r.hud.beast.health >= 600).count();
    assert!(good >= 18, "only {good} good arrivals");
    let towns = arrived.iter().filter(|r| (15..=25).contains(&r.hud.people.count)).count();
    assert!(towns >= 14, "only {towns} towns of the right size");
}

#[test]
fn careless_play_loses_or_arrives_battered() {
    for seed in 0..20 {
        let report = journey(seed, Some(Pilot::careless()));
        let battered = report.hud.beast.health < 500 || report.hud.people.count < 8;
        assert!(report.kind != OutcomeKind::Arrived || battered, "seed {seed} got away with it");
    }
}

#[test]
fn doing_nothing_loses() {
    for seed in 0..20 {
        let report = journey(seed, None);
        assert!(report.kind != OutcomeKind::Arrived, "seed {seed}");
        assert!((10.0..=18.0).contains(&report.minutes), "seed {seed} ended after {} minutes", report.minutes);
    }
}
