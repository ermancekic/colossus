//! Getting around in the town, food, hands and the rope.

use super::*;
use crate::rng::Rng;

/// A town with decks, houses and posts wherever they fit.
fn random_town(seed: u32) -> Sim {
    let mut sim = Sim::new(&NewGame { seed: format!("town {seed}"), beast_name: String::new(), known: vec![] });
    let mut dice = Rng::new([seed, 1], 9);
    for turn in 0..60 {
        // Decks first, so that there is an upper level to build on.
        let kind = if turn < 6 { BuildingKind::Deck } else { BuildingKind::ALL[1 + dice.below(15) as usize] };
        let (col, level) = (dice.below(20) as u8, dice.below(2) as u8);
        if sim.town.fits(kind, col, level, None).is_ok() {
            put(&mut sim, kind, col, level);
        }
    }
    sim
}

#[test]
fn every_way_on_the_back_leads_there() {
    for seed in 0..200 {
        let mut sim = random_town(seed);
        let mut dice = Rng::new([seed, 2], 9);
        let mut person = sim.people[0];
        for _ in 0..12 {
            // Anywhere in some building, up to its very edge.
            let goal = &sim.town.buildings[dice.below(sim.town.buildings.len() as u32) as usize];
            let (x, level) = (goal.left() + dice.range((0, goal.width())), goal.level);
            let from = (person.x, person.level);
            let ticks = (0..700).find(|_| sim.go(&mut person, x, level, WALK));
            assert!(
                ticks.is_some(),
                "seed {seed}: from {from:?} to {:?}, stuck at {} {}",
                (x, level),
                person.x,
                person.h
            );
            assert_eq!((person.x, person.level), (x, level));
        }
        sim.people[0] = person;
    }
}

/// What somebody would see who watches one person: height over the back and place.
fn seen(person: &Resident) -> (i32, i32) {
    let height = match person.place {
        Place::Deck => 1_000,
        Place::Ladder => person.h,
        _ => 0,
    };
    (person.x, height)
}

#[test]
fn nobody_gets_stuck_or_starves_beside_full_stores() {
    for seed in 0..40 {
        let mut sim = random_town(seed);
        newcomers(&mut sim, 12);
        for person in &mut sim.people {
            person.fed = 460_000;
        }
        // Since when somebody who is on the way has not come any further.
        let mut stands: std::collections::BTreeMap<u32, ((i32, i32), u32)> = Default::default();
        for _ in 0..3_500 {
            sim.stores.amounts = [30, 10, 60, 4];
            (sim.beast.satiety, sim.beast.stamina, sim.beast.anger) = (800_000, FULL, 0);
            sim.route.frost_x = sim.beast.x - 3_000_000;
            (sim.war.raid, sim.war.coming) = (None, None);
            sim.war.plans.clear();
            sim.hounds.pause = u32::MAX;
            sim.step();
            for person in sim.people.iter().filter(|person| person.stands_outside()) {
                let walks = matches!(person.doing, Doing::Walk | Doing::Climb | Doing::Limp | Doing::Run);
                let (at, since) = stands.entry(person.id).or_insert((seen(person), sim.tick));
                let now = seen(person);
                if !walks || (now.0 - at.0).abs() > 3_000 || (now.1 - at.1).abs() > 150 {
                    (*at, *since) = (now, sim.tick);
                }
                assert!(sim.tick - *since < 40, "seed {seed}: {person:?} gets nowhere");
                assert!(person.starving == 0, "seed {seed}: {person:?} starves");
            }
        }
    }
}

#[test]
fn a_site_comes_within_reach_once_and_is_then_over() {
    for pace in [Pace::Slow, Pace::Steady, Pace::Fast] {
        let mut sim = rich_game();
        sim.beast.pace = pace;
        run(&mut sim, 60);
        let site = only_site(&mut sim, SiteKind::Berries, 640);
        let mut told: Vec<Chance> = Vec::new();
        for _ in 0..900 {
            (sim.beast.satiety, sim.beast.stamina, sim.beast.anger) = (FULL, FULL, 0);
            let Some(info) = sim.site(site) else { break };
            assert_eq!(info.comes_in.is_some(), info.chance == Chance::Coming, "{pace:?}");
            assert_eq!(info.leaves_in.is_some(), info.chance == Chance::Now, "{pace:?}");
            if told.last() != Some(&info.chance) {
                told.push(info.chance);
            }
            sim.step();
        }
        let expected: &[Chance] = match pace {
            // Nobody catches up with a beast in a hurry.
            Pace::Fast => &[Chance::Coming, Chance::Late, Chance::Gone],
            _ => &[Chance::Coming, Chance::Now, Chance::Late, Chance::Gone],
        };
        assert_eq!(told, expected, "{pace:?}");
    }
}
