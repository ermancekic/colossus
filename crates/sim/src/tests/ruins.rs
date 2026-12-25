//! Rules of the Fallen City: noise, those who wake from it, and the last
//! watchman.

use super::{game, newcomers, put, rich_game, run};
use crate::Sim;
use crate::api::*;
use crate::frame::Head;
use crate::people::Act;
use crate::route::{Landmark, Site};
use crate::tuning::*;

/// A town of twelve that has just come through the gate of the city, on this leg.
fn city(leg: u32) -> Sim {
    let mut sim = rich_game();
    newcomers(&mut sim, 6);
    for person in &mut sim.people {
        (person.fed, person.rest) = (FULL, FULL);
    }
    sim.beast.x = 3_000_000;
    sim.route.frost_x = 0;
    sim.route.sites.clear();
    sim.guests.clear();
    sim.route.options.clear();
    (sim.route.before, sim.route.index) = (Some(Biome::Meadow), leg);
    (sim.route.leg.biome, sim.route.leg.start, sim.route.leg.length) = (Biome::Ruins, sim.beast.x, 90_000_000);
    // Nothing else happens in there.
    (sim.beast.wish_pause, sim.war.wyrm_leg) = (u32::MAX, u32::MAX);
    sim
}

fn land(sim: &Sim) -> LandHud {
    sim.hud().land.expect("a number of its own")
}

fn woken(leg: u32) -> Sim {
    wake(city(leg))
}

/// Loud enough to wake them, past the first units of the city.
fn wake(mut sim: Sim) -> Sim {
    run(&mut sim, 1);
    sim.beast.x += LAND_PEACE;
    sim.noise(FULL);
    let events = run(&mut sim, 1);
    assert!(events.iter().any(|event| matches!(event, Event::HushedWake { count: 3..=4 })), "{events:?}");
    sim
}

fn sleepers(sim: &Sim) -> usize {
    sim.war.foes.iter().filter(|foe| foe.kind == FoeKind::Hushed && foe.hostile()).count()
}

#[test]
fn every_pace_has_its_noise_and_a_rest_takes_it_back() {
    let mut sim = city(1);
    assert!(game().hud().land.is_none(), "nobody listens in the Meadowlands");
    for (pace, expected) in [(Pace::Steady, 12), (Pace::Fast, 45), (Pace::Slow, -8), (Pace::Rest, -25)] {
        let _ = sim.apply(&Command::SetPace { pace });
        run(&mut sim, 60);
        let hud = land(&sim);
        assert_eq!((hud.trend, hud.causes[0].cause, hud.causes[0].change), (expected, LandCause::Pace, expected));
        assert_eq!(sim.frame()[Head::Stir as usize], hud.value);
        // It tells when it will be too loud, and that is true.
        if let Some(ticks) = hud.ticks {
            let then = hud.value + hud.trend * ticks.cast_signed() / 10;
            assert!((then - 1_000).abs() <= 2, "{hud:?}");
        }
        assert_eq!(hud.ticks.is_some(), expected > 0);
    }
}

#[test]
fn hammers_the_drum_and_houses_on_decks_are_heard() {
    let mut sim = city(1);
    put(&mut sim, BuildingKind::Deck, 12, 0);
    put(&mut sim, BuildingKind::Tent, 12, 1);
    let drum = put(&mut sim, BuildingKind::Drum, 16, 0);
    sim.apply(&Command::SetWorkers { building: drum, count: 1 }).unwrap();
    run(&mut sim, 100);
    let quiet = land(&sim);
    let change = |hud: &LandHud, cause| hud.causes.iter().find(|r| r.cause == cause).map(|r| r.change);
    assert_eq!((change(&quiet, LandCause::Drum), change(&quiet, LandCause::Creaking)), (Some(6), Some(1)));
    sim.apply(&Command::Build { kind: BuildingKind::Store, col: 0, level: 0 }).unwrap();
    while !sim.people.iter().any(|person| person.doing == Doing::Build) {
        run(&mut sim, 1);
    }
    run(&mut sim, 1);
    assert_eq!(change(&land(&sim), LandCause::Building), Some(5));
    // The fork reckons with the same things before we go there.
    let catch = sim.catch_of(Biome::Ruins).unwrap();
    assert_eq!((catch.gauge, catch.amount, catch.suits), (Gauge::Stir, 3, false));
    let loud: Vec<_> = catch.causes.iter().map(|reason| (reason.cause, reason.count)).collect();
    assert_eq!(loud, [(LandCause::Drum, 1), (LandCause::Building, 1), (LandCause::Creaking, 1)]);
    assert_eq!(sim.catch_of(Biome::Meadow), None);
}

#[test]
fn they_wake_from_noise_and_lose_us_when_we_hold_our_breath() {
    let mut sim = woken(4);
    assert_eq!(sim.frame()[Head::Breath as usize], 0);
    let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
    let _ = sim.apply(&Command::Brace { on: true });
    let mut events = Vec::new();
    let mut held = false;
    let mut ticks = 0;
    while !events.contains(&Event::HushedLoseUs) {
        // The way down is announced as truly as the way up.
        let hud = land(&sim);
        assert!(hud.awake && hud.limit == 300, "{hud:?}");
        if hud.trend == STIR_BREATH / 100 {
            let then = hud.value + hud.trend * hud.ticks.unwrap().cast_signed() / 10;
            assert!((then - hud.limit).abs() <= 7, "{hud:?}");
        }
        events.extend(run(&mut sim, 1));
        held |= sim.frame()[Head::Breath as usize] == 1;
        ticks += 1;
        assert!(ticks < 400, "they never lose us: {:?}", land(&sim));
    }
    assert!(held && ticks > 100, "after {ticks} ticks");
    events.extend(run(&mut sim, 600));
    assert_eq!(sleepers(&sim), 0, "nobody is up any more");
    assert!(events.iter().any(|event| matches!(event, Event::RaidEnds { .. })), "{events:?}");
    assert!(!land(&sim).over, "most of them still sleep");
    sim.finish(OutcomeKind::Arrived);
    assert_eq!(sim.record.passed.last(), Some(&Passage { biome: Biome::Ruins, clean: false }));
}

#[test]
fn whoever_is_loud_is_struck_and_whoever_is_quiet_is_not() {
    // The strength that is left to somebody who stands beside them.
    let left = |loud: bool| {
        let mut sim = woken(1);
        sim.people.truncate(1);
        for _ in 0..400 {
            sim.lands.ruins.stir = STIR_CALLS;
            let Some(foe) = sim.war.foes.iter().find(|foe| foe.aboard()).copied() else {
                run(&mut sim, 1);
                continue;
            };
            let person = &mut sim.people[0];
            if loud {
                // Walks up to them, but never strikes.
                person.act = Act::Fight { foe: foe.id, left: 50 };
            } else {
                person.x = foe.x + HUSHED_GRASP + 1_000;
                person.act = Act::Stand { left: 50 };
            }
            run(&mut sim, 1);
            if sim.people.is_empty() || sim.people[0].life < FULL / 2 {
                return 0;
            }
        }
        sim.people[0].life
    };
    assert_eq!((left(true), left(false)), (0, FULL));
}

#[test]
fn an_empty_city_hears_nothing_any_more() {
    let mut sim = woken(1);
    let mut events = Vec::new();
    for _ in 0..4_000 {
        // Nobody keeps quiet, and nobody gets through.
        sim.noise(FULL);
        for foe in &mut sim.war.foes {
            foe.hp = if foe.aboard() { 0 } else { foe.hp };
        }
        events.extend(run(&mut sim, 1));
    }
    let raids = events.iter().filter(|event| matches!(event, Event::RaidEnds { .. })).count();
    assert_eq!((events.contains(&Event::CityEmpty), raids), (true, 1), "one long night, not many attacks");
    let hud = land(&sim);
    assert!(hud.over && hud.value == 0 && hud.causes.is_empty(), "{hud:?}");
    assert_eq!(sim.frame()[Head::Stir as usize], -1);
    assert_eq!(sim.lands.ruins.beds, 0);
}

#[test]
fn neither_clan_nor_hounds_follow_us_in_there() {
    let mut sim = city(4);
    sim.beast.x -= 1_000;
    (sim.route.index, sim.route.leg.biome) = (3, Biome::Meadow);
    run(&mut sim, 1);
    sim.call_pack(5);
    run(&mut sim, HOWL_TICKS + 5);
    assert_eq!(sim.hounds.hunting().count(), 5);
    (sim.route.index, sim.route.leg.biome) = (4, Biome::Ruins);
    let events = run(&mut sim, 2);
    assert!(events.iter().any(|event| matches!(event, Event::HoundsGone { .. })), "{events:?}");
    assert!(sim.war.plans.is_empty(), "{:?}", sim.war.plans);
    let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
    let events = run(&mut sim, 6_000);
    let hunted = |event: &Event| matches!(event, Event::HoundsComing { .. } | Event::RaidComing { .. });
    assert!(!events.iter().any(hunted), "{events:?}");
}

/// The Ringer so many units ahead of a town in the city.
fn before_the_bell(ahead: i32) -> Sim {
    let mut sim = city(3);
    let x = sim.beast.x + ahead * 1_000;
    sim.route.marks = vec![Landmark { kind: MarkKind::Bell, x, state: MarkState::Idle }];
    run(&mut sim, 1);
    sim
}

#[test]
fn the_ringer_sleeps_through_a_quiet_town_and_wakes_from_a_loud_one() {
    let bell = |sim: &Sim| sim.hud().route.marks[0].state;
    let mut sim = before_the_bell(600);
    assert_eq!(sim.war.foes[0].act, FoeAct::Sleep);
    assert!(sim.hud().war.here.is_empty(), "he means no harm");
    while sim.hud().route.marks[0].ahead > -200 {
        sim.lands.ruins.stir = 0;
        assert!(!run(&mut sim, 1).contains(&Event::RingerWakes));
    }
    assert_eq!(bell(&sim), MarkState::Idle);

    let mut sim = before_the_bell(490);
    sim.noise(STIR_CREEPS);
    let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
    assert!(run(&mut sim, 2).contains(&Event::RingerWakes));
    assert_eq!(bell(&sim), MarkState::Active);
    let before = land(&sim).value;
    run(&mut sim, 100);
    let hud = land(&sim);
    assert!(hud.value > before && hud.causes.iter().any(|reason| reason.cause == LandCause::Ringing), "{hud:?}");

    // Somebody else has the watch.
    sim.apply(&Command::Recall).unwrap();
    assert!(run(&mut sim, 1).contains(&Event::RingerAnswered));
    assert_eq!((bell(&sim), sim.war.foes[0].act), (MarkState::Over, FoeAct::Sit));
    assert_eq!(sim.apply(&Command::Recall), Err(Reject::NoEffect));
}

#[test]
fn he_was_only_on_duty() {
    let mut sim = before_the_bell(300);
    sim.stores.amounts = [0, 0, 50, 0];
    sim.noise(STIR_CREEPS);
    run(&mut sim, 2);
    let (stone, grief) = (sim.stores.get(Good::Stone), sim.grief);
    sim.war.foes[0].hp = 0;
    let events = run(&mut sim, 1);
    assert!(events.iter().any(|event| matches!(event, Event::FoesSlain { kind: FoeKind::Ringer, .. })), "{events:?}");
    assert_eq!(sim.stores.get(Good::Stone), stone + RINGER_BELL);
    assert!(sim.grief > grief + RINGER_MOURNED * 900);
    assert_eq!(sim.hud().route.marks[0].state, MarkState::Over);
}

#[test]
fn a_bell_stands_in_every_city_from_the_third_leg_on() {
    let mut seen = [0; LEGS as usize];
    for seed in 0..60 {
        let mut sim = Sim::new(&NewGame { seed: format!("bell {seed}"), beast_name: String::new(), known: vec![] });
        while sim.route.index < LEGS - 1 {
            let city = |leg: &crate::route::Leg| leg.biome == Biome::Ruins;
            // Into the city whenever there is one, for some only from the second fork on.
            let there = sim.route.options.iter().position(city) == Some(1);
            sim.route.choice = Some(u8::from(there != (seed % 2 == 1 && sim.route.index == 0)));
            sim.beast.x = sim.route.leg.end() - FORK_LOCK;
            run(&mut sim, 1);
            let (leg, number) = (sim.route.next.unwrap(), sim.route.index + 1);
            let bells = sim.route.marks.iter().filter(|mark| (leg.start..leg.end()).contains(&mark.x)).count();
            let expected = city(&leg) && number >= 2;
            assert_eq!(bells, usize::from(expected), "leg {number} through {:?}", leg.biome);
            seen[number as usize] += bells;
            sim.beast.x = leg.start;
            run(&mut sim, 1);
        }
    }
    assert!(seen[2..].iter().all(|bells| *bells > 0), "{seen:?}");
}

#[test]
fn the_record_tells_of_every_land_once() {
    let mut sim = game();
    while sim.outcome.is_none() {
        (sim.beast.health, sim.route.frost_x) = (FULL, 0);
        sim.route.choice = (!sim.route.options.is_empty()).then_some(0);
        sim.beast.x = sim.route.leg.end() - if sim.route.next.is_some() { 0 } else { FORK_LOCK };
        run(&mut sim, 1);
    }
    let passed = &sim.record.passed;
    assert_eq!((passed.len(), passed[0].biome), (LEGS as usize, Biome::Meadow));
    assert!(passed.iter().all(|land| land.clean));
    sim.apply(&Command::TravelOn).unwrap();
    sim.beast.x = sim.route.leg.end();
    run(&mut sim, 2);
    assert_eq!((sim.route.index, sim.record.passed.len()), (LEGS, LEGS as usize));
}

#[test]
fn a_child_that_was_put_to_sleep_wakes_later() {
    let mut sim = game();
    sim.lands.ruins.child = Some(CHILD_SLEEPS);
    assert!(!run(&mut sim, CHILD_SLEEPS).contains(&Event::ChildAwake));
    assert!(run(&mut sim, 1).contains(&Event::ChildAwake));
    assert!(sim.joy > 0 && sim.lands.ruins.child.is_none());
}

#[test]
fn houses_stand_where_nothing_else_does_and_never_move() {
    let (mut houses, mut arches) = (0, 0);
    for seed in 0..12 {
        let mut sim = Sim::new(&NewGame { seed: format!("street {seed}"), beast_name: String::new(), known: vec![] });
        sim.route.options[0].biome = Biome::Ruins;
        sim.route.choice = Some(0);
        sim.beast.x = sim.route.leg.end() - FORK_LOCK;
        run(&mut sim, 1);
        let leg = sim.route.next.unwrap();
        let mut known: Vec<(i32, usize)> = Vec::new();
        // Until the last of them has been left behind.
        while sim.beast.x < leg.end() + SITE_FORGOTTEN {
            (sim.beast.health, sim.route.frost_x, sim.route.choice) = (FULL, 0, None);
            sim.beast.x += 40_000;
            run(&mut sim, 1);
            let near = |x: i32| (x - sim.beast.x).abs() < 550_000;
            let street = sim.street();
            let seen: Vec<(i32, usize)> =
                street.iter().map(|front| (front.x, front.look)).filter(|f| near(f.0)).collect();
            assert!(known.iter().all(|front| !near(front.0) || seen.contains(front)), "gone: {known:?}, {seen:?}");
            assert!(
                seen.iter()
                    .all(|front| known.contains(front) || !(-300_000..300_000).contains(&(front.0 - sim.beast.x)))
            );
            known.extend(seen.iter().filter(|front| !known.contains(front)).copied().collect::<Vec<_>>());
            for front in &street {
                assert!((leg.start..leg.end()).contains(&front.x), "outside of the city");
                let half = if front.look == ARCH { ARCH_ROOM } else { HOUSE_ROOM } / 2;
                let clear = |x: i32, room: i32| (x - front.x).abs() >= half + room;
                assert!(sim.route.sites.iter().all(|site| clear(site.x, SITE_TAKES)), "{front:?} on a site");
                assert!(sim.route.marks.iter().all(|mark| clear(mark.x, MARK_TAKES)), "{front:?} on the Ringer");
                assert!(sim.tales.wayside.iter().all(|tale| clear(tale.x, TALE_TAKES)), "{front:?} on an encounter");
            }
        }
        let gates = known.iter().filter(|front| front.1 == ARCH).count();
        assert!(gates <= 2, "{gates} arches");
        (houses, arches) = (houses + known.len() - gates, arches + gates);
    }
    assert!(houses > 12 * 5 && arches > 6, "{houses} houses and {arches} arches in twelve cities");
}

#[test]
fn they_come_out_of_the_doors_and_go_back_through_them() {
    let mut sim = city(1);
    let (first, x) = (game().route.sites[0].clone(), sim.beast.x);
    sim.route.sites = (0..8).map(|n| Site { id: n, x: x + n.cast_signed() * 280_000, ..first.clone() }).collect();
    let mut sim = wake(sim);
    let doors: Vec<i32> = sim.street().iter().filter_map(|front| front.door()).collect();
    let at_a_door = |x: i32| doors.iter().any(|door| (0..2 * HUSHED_APART).contains(&(x - door)));
    assert!(sim.war.foes.iter().all(|foe| foe.act == FoeAct::Rise && at_a_door(foe.x)), "{:?}", sim.war.foes);
    let mut places: Vec<i32> = sim.war.foes.iter().map(|foe| foe.x).collect();
    places.dedup();
    assert_eq!(places.len(), sim.war.foes.len(), "one behind the other");
    run(&mut sim, 40);
    sim.lands.ruins.stir = 0;
    let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
    let mut asleep = 0;
    for _ in 0..200 {
        run(&mut sim, 1);
        for foe in sim.war.foes.iter().filter(|foe| foe.act == FoeAct::Lie) {
            assert!(doors.contains(&foe.x), "lies down in the street");
            asleep += 1;
        }
    }
    assert!(asleep > 0 && sim.war.foes.is_empty(), "{asleep}, {:?}", sim.war.foes);
}
