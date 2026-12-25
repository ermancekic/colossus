//! Is any answer always the best one? Measured, not guessed: towns of a sensible
//! player in seven kinds of need give every answer, and some minutes later we
//! see what each of them was worth compared with walking past.
//!
//! `cargo test --release -p colossus-sim --lib weigh -- --ignored --nocapture`

use crate::Sim;
use crate::api::*;
use crate::tuning::*;
use colossus_sim::pilot::{Pilot, new_game};

const TOWNS: u32 = 40;
const TICKS: u32 = 3_000;
const THREADS: usize = 4;

#[derive(Clone, Copy, Debug)]
enum Need {
    None,
    Hungry,
    Chased,
    Wounded,
    Sad,
    Red,
    Unguarded,
}

const NEEDS: [Need; 7] = [Need::None, Need::Hungry, Need::Chased, Need::Wounded, Need::Sad, Need::Red, Need::Unguarded];

/// A town on the third leg, not under attack.
fn town(seed: u32) -> Option<Sim> {
    let mut sim = new_game(seed);
    let mut pilot = Pilot::sensible();
    loop {
        pilot.play(&mut sim);
        sim.step();
        if sim.outcome.is_some() || sim.tick > 12_000 {
            return None;
        }
        let busy = sim.war.alarm() || sim.hounds.hunting().next().is_some() || sim.beast.stamina < 400_000;
        if sim.tick > 6_500 && !busy {
            return Some(sim);
        }
    }
}

fn suffer(sim: &mut Sim, need: Need) {
    match need {
        Need::None => {}
        Need::Hungry => {
            sim.stores.amounts[Good::Food.index()] = 4;
            sim.beast.satiety = 250_000;
            for person in &mut sim.people {
                person.fed = person.fed.min(350_000);
            }
        }
        Need::Chased => sim.route.frost_x = sim.beast.x + TAIL - 350_000,
        Need::Wounded => sim.beast.health = 280_000,
        Need::Sad => {
            sim.grief = 380_000;
            (sim.beast.mood, sim.beast.memory) = (330_000, -100_000);
            for person in &mut sim.people {
                person.spirit = 230_000;
            }
        }
        Need::Red => sim.redden(620_000),
        Need::Unguarded => {
            let guards = |kind| matches!(kind, BuildingKind::Guardhouse | BuildingKind::Nest);
            for building in sim.town.buildings.iter_mut().filter(|building| guards(building.kind)) {
                building.wanted = 0;
            }
            for index in 0..sim.people.len() {
                if sim.post_of(&sim.people[index]).is_some_and(guards) {
                    sim.people[index].job = None;
                }
            }
        }
    }
}

/// What the town is worth some minutes after an answer, `None` if it is refused.
fn worth(town: &Sim, need: Need, kind: Encounter, choice: usize) -> Option<i32> {
    let mut sim = town.clone();
    suffer(&mut sim, need);
    let room = STAG_ROOM - (sim.route.leg.end() - sim.beast.x);
    if kind == Encounter::Stag && room > 0 {
        // The stag never stands near the end of a leg.
        sim.route.next = None;
        sim.route.leg.length += room;
    }
    sim.raise(kind, sim.beast.x + 300_000);
    sim.tales.next = i32::MAX;
    sim.tales.wayside.as_mut()?.state = WaysideState::Open;
    sim.apply(&Command::Decide { choice: choice as u8 }).ok()?;
    let mut pilot = Pilot::sensible();
    for _ in 0..TICKS {
        pilot.play(&mut sim);
        sim.step();
    }
    let lost = sim.outcome.as_ref().is_some_and(|end| !end.kind.arrived());
    let score: i32 = sim.tally(OutcomeKind::Arrived).iter().map(|entry| entry.points).sum();
    Some(if lost { 0 } else { score + sim.spirit() / 4 - sim.red.level / 5_000 })
}

/// Points an answer brings compared with the last one, and in how many towns
/// it was possible.
fn gain(towns: &[Sim], need: Need, kind: Encounter, choice: usize) -> (i32, i32) {
    let last = choices(kind).len() - 1;
    let gains: Vec<i32> = towns
        .iter()
        .filter_map(|town| Some(worth(town, need, kind, choice)? - worth(town, need, kind, last)?))
        .collect();
    let count = gains.len() as i32;
    (gains.iter().sum::<i32>() / count.max(1), count)
}

#[test]
#[ignore = "takes a minute and prints a table for tuning"]
fn weigh() {
    let towns: Vec<Sim> = (0..TOWNS).filter_map(town).collect();
    let answers = |kind: Encounter| (0..choices(kind).len() - 1).map(move |choice| (kind, choice));
    let rows: Vec<(Encounter, usize)> = Encounter::ALL.iter().flat_map(|kind| answers(*kind)).collect();
    let tell = |(kind, choice): &(Encounter, usize)| {
        let cells = NEEDS.map(|need| match gain(&towns, need, *kind, *choice) {
            (_, 0) => format!("{:>11}", "-"),
            (points, count) => format!("{points:>5} ({count:>2}) "),
        });
        format!("{:24}{}", format!("{:?}", choices(*kind)[*choice].good.0), cells.concat())
    };
    println!("{:24}{}", format!("{} towns", towns.len()), NEEDS.map(|need| format!("{need:>9?}  ")).concat());
    std::thread::scope(|scope| {
        let parts = rows.chunks(rows.len().div_ceil(THREADS));
        let work: Vec<_> = parts.map(|part| scope.spawn(|| part.iter().map(tell).collect::<Vec<_>>())).collect();
        for row in work.into_iter().flat_map(|part| part.join().unwrap()) {
            println!("{row}");
        }
    });
}
