//! Rules of the Fallen City: noise, those who wake from it, and the last
//! watchman.

use super::{game, newcomers, put, rich_game, run};
use crate::Sim;
use crate::api::*;
use crate::foes::{Aim, Foe};
use crate::frame::Head;
use crate::people::Act;
use crate::raids::Raid;
use crate::route::{Landmark, Leg, Site};
use crate::sky::Front;
use crate::tales::Tales;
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
    sim.tales = Tales::new(i32::MAX, &[]);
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

/// A game in which the beast stands, so that only what happens is loud.
fn standing(leg: u32) -> Sim {
    let mut sim = city(leg);
    let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
    run(&mut sim, 60);
    assert_eq!((sim.beast.speed, sim.lands.ruins.stir), (0, 0));
    sim
}

/// Permille of noise that a deed and so many ticks bring, without what the rest
/// takes back.
fn heard(sim: &mut Sim, deed: Option<&Command>, ticks: u32) -> i32 {
    // High enough that nothing is lost at the lower end.
    sim.lands.ruins.stir = FULL / 5;
    if let Some(deed) = deed {
        sim.apply(deed).unwrap_or_else(|why| panic!("{deed:?}: {why:?}"));
    }
    let rest: i32 = STIR_PACE[0] * ticks.cast_signed();
    run(sim, ticks);
    (sim.lands.ruins.stir - FULL / 5 - rest) / 1_000
}

/// One of them among the houses, `x` units from the middle.
fn aboard(sim: &mut Sim, x: i32) -> u32 {
    let id = sim.war.next_id();
    let foe = Foe::new(id, FoeKind::Hushed, 0, x * 1_000, 0);
    sim.war.foes.push(Foe { place: Place::Back, aim: Aim::Kill, ..foe });
    sim.war.raid.get_or_insert_with(Raid::default);
    id
}

#[test]
fn every_pace_has_its_noise_and_a_rest_takes_it_back() {
    let mut sim = city(1);
    assert!(game().hud().land.is_none(), "nobody listens in the Meadowlands");
    for (pace, expected) in [(Pace::Steady, 12), (Pace::Fast, 45), (Pace::Slow, -15), (Pace::Rest, -25)] {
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
    let leg = |biome| Leg { biome, length: 2_200_000, steep: 0, ..sim.route.leg };
    let catch = sim.catch_of(&leg(Biome::Ruins)).unwrap();
    assert_eq!((catch.gauge, catch.amount, catch.suits), (Gauge::Stir, 3, false));
    let loud: Vec<_> = catch.causes.iter().map(|reason| (reason.cause, reason.count)).collect();
    assert_eq!(loud, [(LandCause::Drum, 1), (LandCause::Building, 1), (LandCause::Creaking, 1)]);
    assert_eq!(sim.catch_of(&leg(Biome::Meadow)), None);
}

#[test]
fn improving_is_as_loud_as_building_and_rests_while_everybody_holds_on() {
    let mut sim = standing(1);
    let house = put(&mut sim, BuildingKind::House, 14, 0);
    sim.stores.amounts = [40, 20, 60, 0];
    sim.apply(&Command::Improve { building: house }).unwrap();
    let hammers = |sim: &Sim| sim.people.iter().any(|person| person.doing == Doing::Build);
    while !hammers(&sim) {
        run(&mut sim, 1);
    }
    run(&mut sim, 1);
    let told = land(&sim).causes.into_iter().find(|reason| reason.cause == LandCause::Building);
    assert_eq!(told.map(|reason| (reason.count, reason.change)), Some((1, STIR_BUILDS / 100)));
    sim.lands.ruins.stir = STIR_WARNS;
    sim.apply(&Command::Brace { on: true }).unwrap();
    run(&mut sim, 1);
    let left = sim.town.get(house).unwrap().work_left;
    run(&mut sim, 20);
    assert!(!hammers(&sim) && sim.town.get(house).unwrap().work_left == left);
    assert!(land(&sim).causes.iter().all(|reason| reason.cause != LandCause::Building));
    sim.apply(&Command::Brace { on: false }).unwrap();
    run(&mut sim, 20);
    assert!(hammers(&sim) && sim.town.get(house).unwrap().work_left < left);
}

#[test]
fn a_braced_deck_creaks_half_as_loud() {
    let creaking = |braced: bool| {
        let mut sim = city(1);
        for col in [12, 16] {
            let deck = put(&mut sim, BuildingKind::Deck, col, 0);
            sim.town.get_mut(deck).unwrap().grade = braced.into();
            put(&mut sim, BuildingKind::Tent, col, 1);
            put(&mut sim, BuildingKind::Tent, col + 2, 1);
        }
        run(&mut sim, 10);
        let creaks = |causes: &[LandReason]| {
            causes.iter().find(|reason| reason.cause == LandCause::Creaking).map(|reason| (reason.count, reason.change))
        };
        let leg = Leg { biome: Biome::Ruins, length: 2_200_000, steep: 0, ..sim.route.leg };
        assert_eq!(creaks(&sim.catch_of(&leg).unwrap().causes), creaks(&land(&sim).causes), "the same at the fork");
        creaks(&land(&sim).causes)
    };
    assert_eq!((creaking(false), creaking(true)), (Some((4, 4)), Some((4, 2))));
}

#[test]
fn the_fork_tells_what_the_city_costs_in_time() {
    let mut sim = city(1);
    let through = |sim: &Sim, length: i32| {
        let leg = Leg { biome: Biome::Ruins, length: length * 1_000, steep: 0, ..sim.route.leg };
        let catch = sim.catch_of(&leg).unwrap();
        (catch.stops, catch.suits, catch.ticks)
    };
    // As loud as steps alone, reckoned by hand: 1.2 permille a tick.
    assert_eq!(through(&sim, 1_800), (0, true, 0));
    let (stops, suits, ticks) = through(&sim, 2_400);
    assert!(stops == 1 && !suits && (120..=200).contains(&ticks), "{stops}, {ticks}");
    for col in [0, 13] {
        put(&mut sim, BuildingKind::Deck, col, 0);
        put(&mut sim, BuildingKind::Tent, col, 1);
        put(&mut sim, BuildingKind::Tent, col + 2, 1);
    }
    assert_eq!(through(&sim, 2_400).0, 2, "four houses creak on their decks");
    // And it is true: so often a town that never stops would have woken them.
    sim.route.leg.length = 2_400_000;
    let mut heard = 0;
    while sim.route.leg.end() - sim.beast.x > HUSHED_LAST {
        (sim.beast.stamina, sim.beast.satiety, sim.lands.ruins.stir) = (FULL, FULL, 0);
        run(&mut sim, 1);
        heard += sim.lands.ruins.stir;
    }
    assert!((FULL * 16 / 10..FULL * 25 / 10).contains(&heard), "{heard}");
}

#[test]
fn they_wake_from_noise_and_lose_us_when_we_hold_our_breath() {
    let mut sim = woken(4);
    assert_eq!(sim.frame()[Head::Breath as usize], 0);
    let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
    let _ = sim.apply(&Command::Brace { on: true });
    let mut events = Vec::new();
    let mut held = false;
    let (mut ticks, mut announced) = (0, Vec::new());
    while !events.contains(&Event::HushedLoseUs) {
        // The way down is announced as truly as the way up, also while the beast still
        // rolls to a halt.
        let hud = land(&sim);
        assert!(hud.awake && hud.limit == 300, "{hud:?}");
        announced.push(ticks + hud.ticks.expect("it gets quieter").cast_signed());
        events.extend(run(&mut sim, 1));
        held |= sim.frame()[Head::Breath as usize] == 1;
        ticks += 1;
        assert!(ticks < 400, "they never lose us: {:?}", land(&sim));
    }
    assert!(held && ticks > 100, "after {ticks} ticks");
    assert!(announced.iter().all(|then| (then - ticks).abs() <= 5), "after {ticks} ticks, but {announced:?}");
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
                person.x = foe.x;
                person.act = Act::Stand { left: 50 };
                (sim.beast.speed, sim.beast.bracing, sim.beast.brace_left) = (0, true, 9);
                sim.beast.pace = Pace::Rest;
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
    assert_eq!(
        (events.iter().any(|event| matches!(event, Event::CityEmpty { .. })), raids),
        (true, 1),
        "one long night, not many attacks"
    );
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
    assert!(events.contains(&Event::HoundsGone { crushed: 0, barred: true }), "{events:?}");
    assert!(sim.war.plans.is_empty(), "{:?}", sim.war.plans);
    let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
    let events = run(&mut sim, 6_000);
    let hunted = |event: &Event| matches!(event, Event::HoundsComing { .. } | Event::RaidComing { .. });
    assert!(!events.iter().any(hunted), "{events:?}");
}

/// The Ringer so many units ahead of a town in the city.
fn before_the_bell(ahead: i32) -> Sim {
    bell_on(3, ahead)
}

fn bell_on(leg: u32, ahead: i32) -> Sim {
    let mut sim = city(leg);
    sim.route.leg.start -= LAND_PEACE;
    let x = sim.beast.x + ahead * 1_000;
    sim.route.marks = vec![Landmark::new(MarkKind::Bell, x)];
    run(&mut sim, 1);
    sim
}

#[test]
fn the_ringer_sleeps_through_a_quiet_town_and_wakes_from_a_loud_one() {
    let bell = |sim: &Sim| sim.hud().route.marks[0].state;
    let mut sim = before_the_bell(600);
    assert_eq!((sim.war.foes[0].act, bell(&sim)), (FoeAct::Sleep, MarkState::Idle));
    assert!(sim.hud().war.here.is_empty(), "he means no harm");
    while sim.hud().route.marks[0].ahead > -200 {
        sim.lands.ruins.stir = 0;
        assert!(!run(&mut sim, 1).contains(&Event::RingerWakes));
    }
    assert_eq!(sim.war.foes[0].act, FoeAct::Sleep);

    let mut sim = before_the_bell(490);
    sim.noise(STIR_WARNS);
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
fn nobody_rings_for_an_empty_city() {
    let mut sim = before_the_bell(490);
    sim.noise(STIR_CREEPS);
    run(&mut sim, 2);
    assert!(!sim.hud().war.here.is_empty());
    sim.empty_city();
    run(&mut sim, 1);
    assert_eq!((sim.war.foes[0].act, sim.hud().route.marks[0].state), (FoeAct::Sit, MarkState::Over));
    assert!(sim.hud().war.here.is_empty(), "the danger is over");
    sim.finish(OutcomeKind::Arrived);
    assert!(!sim.record.passed.last().unwrap().clean, "nobody sleeps on behind us");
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
            // Into the city whenever there is one, for some only from a later fork on.
            let there = sim.route.options.iter().position(city) == Some(1);
            sim.route.choice = Some(u8::from(there != (sim.route.index < seed % 3)));
            sim.beast.x = sim.route.leg.end() - FORK_LOCK;
            run(&mut sim, 1);
            let (leg, number) = (sim.route.next.unwrap(), sim.route.index + 1);
            let bell = |mark: &&Landmark| mark.kind == MarkKind::Bell && (leg.start..leg.end()).contains(&mark.x);
            let bells = sim.route.marks.iter().filter(bell).count();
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
    let mut left = 0;
    while sim.outcome.is_none() {
        (sim.beast.health, sim.route.frost_x) = (FULL, 0);
        sim.route.choice = (!sim.route.options.is_empty()).then_some(0);
        sim.beast.x = sim.route.leg.end() - if sim.route.next.is_some() { 0 } else { FORK_LOCK };
        left += run(&mut sim, 1).iter().filter(|event| matches!(event, Event::LandLeft { .. })).count();
    }
    assert_eq!(left, LEGS as usize - 1, "at every border but the last");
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

// ---------------------------------------------------------------- noise

#[test]
fn every_loud_deed_is_heard_once_and_fire_is_quiet() {
    let deeds: [(Command, u32, i32); 6] = [
        (Command::Recall, 1, NOISE_HORN),
        (Command::Stomp, STOMP_RISE as u32 + 1, NOISE_STOMP),
        (Command::Toss, TOSS_RISE as u32 + 1, NOISE_TOSS),
        (Command::Roar, ROAR_SOUNDS as u32 + 1, NOISE_ROAR),
        (Command::ShakeOff, 1, NOISE_SHAKE),
        (Command::BurnRoad { building: None }, 5, 0),
    ];
    for (deed, ticks, noise) in deeds {
        let mut sim = standing(4);
        // Somebody whom the horn can call.
        sim.people[0].act = Act::ToLift { lift: 0, site: 0 };
        // Nobody is thrown off and cries.
        sim.people.truncate(1);
        assert_eq!(heard(&mut sim, Some(&deed), ticks), noise / 1_000, "{deed:?}");
    }
    let mut sim = rich_game();
    sim.noise(FULL);
    assert_eq!(sim.lands.ruins.stir, 0, "elsewhere nobody listens");
}

#[test]
fn a_cry_and_a_blow_among_the_houses_are_heard() {
    let mut sim = standing(4);
    let who = sim.people[0].id;
    sim.hurt(who, 1_000, Loss::Pecked, None);
    assert_eq!(sim.lands.ruins.stir, NOISE_SCREAM);

    let mut sim = standing(4);
    let foe = aboard(&mut sim, 0);
    sim.war.foe_mut(foe).unwrap().hp = 1_000;
    sim.people.truncate(1);
    let guard = &mut sim.people[0];
    (guard.x, guard.act) = (ARM / 2, Act::Fight { foe, left: 0 });
    // One blow of ours, and none of theirs while they look for us.
    sim.war.foe_mut(foe).unwrap().wait = 100;
    assert_eq!(heard(&mut sim, None, 1), NOISE_BLOW / 1_000);
}

#[test]
fn whoever_breaks_wood_or_stone_is_heard_and_whoever_picks_is_not() {
    for (kind, change) in [(SiteKind::Rock, 1), (SiteKind::Grove, 1), (SiteKind::Berries, 0), (SiteKind::Herbs, 0)] {
        let mut sim = standing(1);
        let site = site(&mut sim, kind, 0);
        let gatherer = &mut sim.people[0];
        (gatherer.place, gatherer.x) = (Place::Ground, sim.beast.x);
        gatherer.act = Act::Gather { site, left: 50_000 };
        run(&mut sim, 5);
        let causes = land(&sim).causes;
        let told = causes.iter().find(|reason| reason.cause == LandCause::Breaking).map_or(0, |reason| reason.change);
        assert_eq!(told, change, "{kind:?}");
    }
}

/// A site by the road, so many units ahead of the beast.
fn site(sim: &mut Sim, kind: SiteKind, ahead: i32) -> u32 {
    let first = game().route.sites[0].clone();
    let x = sim.beast.x + ahead * 1_000;
    sim.route.sites = vec![Site { id: 77, kind, x, amount: 40, max: 40, marked: true, passed: false, ..first }];
    77
}

#[test]
fn a_crimson_and_a_goaded_beast_growl() {
    let growls = |sim: &Sim| land(sim).causes.iter().any(|reason| reason.cause == LandCause::Growling);
    let mut sim = city(4);
    run(&mut sim, 1);
    assert!(!growls(&sim));
    sim.red.goaded = 10;
    assert!(growls(&sim));
    (sim.red.goaded, sim.red.stage) = (0, 2);
    assert!(growls(&sim));
}

#[test]
fn repairs_rest_as_soon_as_they_creep_about_but_what_was_ordered_goes_on() {
    let hammers = |sim: &Sim| sim.people.iter().filter(|person| person.doing == Doing::Build).count();
    for (stir, finished, busy) in [(0, true, true), (STIR_WARNS, true, false), (STIR_WARNS, false, true)] {
        let mut sim = standing(1);
        let hut = put(&mut sim, BuildingKind::Tent, 0, 0);
        let building = sim.town.get_mut(hut).unwrap();
        if finished {
            building.hp = FULL / 2
        } else {
            building.work_left = 400_000
        }
        let mut most = 0;
        for _ in 0..200 {
            sim.lands.ruins.stir = stir;
            run(&mut sim, 1);
            most = most.max(hammers(&sim));
        }
        assert_eq!(most > 0, busy, "at {stir}, finished: {finished}");
        // And the house says why nobody comes.
        sim.stores.amounts[Good::Wood.index()] = 40;
        let hushed = sim.building(hut).unwrap().trouble == Some(Trouble::Hushed);
        assert_eq!(hushed, finished && !busy, "at {stir}, finished: {finished}");
    }
}

/// It gets louder while they hammer, and quieter while they do not.
#[test]
fn a_hammer_is_not_taken_up_and_laid_down_all_the_time() {
    let mut sim = standing(1);
    let hut = put(&mut sim, BuildingKind::Tent, 0, 0);
    let (mut stir, mut hammered, mut changes) = (STIR_CREEPS - 10_000, false, 0);
    for _ in 0..600 {
        sim.town.get_mut(hut).unwrap().hp = FULL / 2;
        sim.stores.amounts[Good::Wood.index()] = 40;
        sim.lands.ruins.stir = stir;
        run(&mut sim, 1);
        let hammers = sim.people.iter().any(|person| person.doing == Doing::Build);
        stir += if hammers { 2_500 } else { -2_500 };
        changes += u32::from(hammers != hammered);
        hammered = hammers;
    }
    assert!((4..20).contains(&changes), "{changes}");
}

#[test]
fn there_is_one_warning_until_it_has_been_quiet_again() {
    let mut sim = standing(1);
    let warned = |sim: &mut Sim, stir: i32| {
        sim.lands.ruins.stir = stir;
        let events = run(sim, 2);
        let level = sim.hud().alerts.iter().find(|alert| alert.code == AlertCode::Stirring).map_or(0, |a| a.level);
        (events.contains(&Event::LandWarns { gauge: Gauge::Stir }), level)
    };
    assert_eq!(warned(&mut sim, STIR_WARNS - 50_000), (false, 0));
    assert_eq!(warned(&mut sim, STIR_WARNS + 50_000), (true, 2));
    assert_eq!(warned(&mut sim, STIR_URGES + 50_000), (false, 3));
    assert_eq!(warned(&mut sim, STIR_CREEPS + 50_000), (false, 0));
    assert_eq!(warned(&mut sim, STIR_WARNS + 50_000), (false, 2), "they have heard that already");
    assert_eq!(warned(&mut sim, STIR_CREEPS - 50_000), (false, 0));
    assert_eq!(warned(&mut sim, STIR_WARNS + 50_000), (true, 2));
}

#[test]
fn the_wyrm_lets_the_city_hold_its_breath() {
    let mut sim = city(4);
    run(&mut sim, 1);
    sim.lands.ruins.stir = FULL / 2;
    let id = sim.war.next_id();
    sim.war.foes.push(Foe::new(id, FoeKind::Wyrm, 0, sim.beast.x, WYRM_POST));
    sim.war.raid = Some(Raid::default());
    sim.noise(NOISE_ROAR);
    run(&mut sim, 20);
    assert_eq!(sim.lands.ruins.stir, FULL / 2);
    assert_eq!((land(&sim).trend, land(&sim).ticks), (0, None));
}

// ------------------------------------------------------------- the Hushed

#[test]
fn nobody_gets_up_on_the_first_units_nor_on_the_last_ones() {
    let wakes = |behind: i32, left: i32| {
        let mut sim = city(4);
        run(&mut sim, 1);
        (sim.beast.x, sim.route.leg.length) = (sim.route.leg.start + behind, behind + left);
        sim.noise(FULL);
        run(&mut sim, 1);
        sim.lands.ruins.awake
    };
    assert!(!wakes(LAND_PEACE - 10_000, 900_000), "one should be able to look");
    assert!(wakes(LAND_PEACE, 900_000));
    assert!(!wakes(LAND_PEACE, HUSHED_LAST - 10_000), "we would be gone");
}

#[test]
fn they_climb_without_hooks_and_the_beast_does_not_feel_it() {
    let mut sim = woken(4);
    let anger = sim.beast.anger;
    let mut climbed = 0;
    for _ in 0..400 {
        sim.lands.ruins.stir = STIR_CALLS;
        run(&mut sim, 1);
        climbed =
            climbed.max(sim.war.foes.iter().filter(|foe| foe.act == FoeAct::Climb).map(|f| f.age).max().unwrap_or(0));
        if sim.war.foes.iter().any(|foe| foe.aboard()) {
            break;
        }
    }
    assert!((38..=41).contains(&climbed), "up in {climbed} ticks instead of four seconds");
    assert!(sim.war.shots.is_empty() && sim.beast.anger <= anger);
}

#[test]
fn they_go_for_the_loudest_who_is_near() {
    let mut sim = woken(4);
    sim.war.foes.clear();
    let id = aboard(&mut sim, 0);
    let foe = *sim.war.foe(id).unwrap();
    let place = |sim: &mut Sim, index: usize, x: i32, doing: Doing| {
        let person = &mut sim.people[index];
        (person.place, person.level, person.x, person.doing) = (Place::Back, 0, x * 1_000, doing);
        person.id
    };
    sim.people.truncate(3);
    let sits = place(&mut sim, 0, 5, Doing::Sit);
    let builds = place(&mut sim, 1, 40, Doing::Build);
    let fights = place(&mut sim, 2, -80, Doing::Fight);
    assert_eq!(sim.loudest(&foe).map(|person| person.id), Some(fights), "a fight is louder than a hammer");
    place(&mut sim, 2, -95, Doing::Fight);
    assert_eq!(sim.loudest(&foe).map(|person| person.id), Some(builds), "too far to be heard");
    place(&mut sim, 1, 40, Doing::Idle);
    assert_eq!(sim.loudest(&foe).map(|person| person.id), None, "{sits} makes no noise");
}

#[test]
fn nobody_is_harmed_while_nobody_breathes_however_many_of_them_there_are() {
    let mut sim = woken(6);
    for (index, person) in (0..).zip(&mut sim.people) {
        // Every other one has been struck before.
        (person.place, person.x) = (Place::Back, (index - 6) * 10_000);
        person.life = if index % 2 == 0 { FULL } else { FULL / 5 };
    }
    for index in 0..15 {
        aboard(&mut sim, (index - 7) * 9);
    }
    // From the keys on, also while the beast rolls to a halt.
    hold_still(&mut sim);
    let promised = land(&sim).ticks.expect("they lose us");
    let (lives, mut ticks) = (sim.people.iter().map(|person| person.life).collect::<Vec<i32>>(), 0);
    while !run(&mut sim, 1).contains(&Event::HushedLoseUs) {
        ticks += 1;
        let harmed = sim.people.iter().zip(&lives).any(|(person, life)| person.life < *life);
        assert!(sim.people.len() == lives.len() && !harmed, "after {ticks} ticks");
        assert!(ticks <= promised + 5, "they should lose us after {promised} ticks");
    }
}

#[test]
fn on_the_road_they_only_mind_whoever_is_loud() {
    for (kind, comes_home) in [(SiteKind::Rock, true), (SiteKind::Berries, false)] {
        let mut sim = woken(4);
        let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
        let site = site(&mut sim, kind, 0);
        let (x, lift) = (sim.beast.x, sim.town.ropes().next().map(|(lift, _)| lift));
        sim.people.truncate(2);
        for person in &mut sim.people {
            person.job = lift;
            (person.place, person.x, person.act) = (Place::Ground, x, Act::Gather { site, left: 90_000 });
        }
        let info = sim.site(site).unwrap();
        assert_eq!(info.hindrance == Some(Hindrance::Danger), comes_home, "{kind:?}: {:?}", info.hindrance);
        sim.lands.ruins.stir = STIR_CALLS;
        run(&mut sim, 5);
        let home = sim.people.iter().all(|person| matches!(person.act, Act::Home | Act::Ascend { .. }));
        assert_eq!(home, comes_home, "{kind:?}: {:?}", sim.people[0].act);
    }
    // Somebody who does not hear them come is struck down there as well.
    let mut sim = woken(4);
    let site = site(&mut sim, SiteKind::Rock, 0);
    sim.people.truncate(1);
    let near = sim.war.foes[0].x + 20_000;
    let victim = &mut sim.people[0];
    (victim.place, victim.x, victim.doing) = (Place::Ground, near, Doing::Gather);
    victim.act = Act::Gather { site, left: 90_000 };
    assert_eq!(sim.loudest(&sim.war.foes[0]).map(|person| person.id), Some(sim.people[0].id));
}

#[test]
fn the_next_ones_come_as_long_as_it_is_loud_and_a_roar_brings_them_at_once() {
    let groups = |stir: i32, ticks: u32| {
        let mut sim = woken(7);
        let mut events = Vec::new();
        for _ in 0..ticks {
            sim.lands.ruins.stir = stir;
            events.extend(run(&mut sim, 1));
            // Nobody gets to us, and nobody cries.
            sim.war.foes.clear();
        }
        events.iter().filter(|event| matches!(event, Event::HushedWake { .. })).count()
    };
    let soon = 3 * HUSHED_NEXT + 5;
    assert_eq!((groups(STIR_CALLS + 10_000, soon), groups(STIR_CALLS - 10_000, soon)), (3, 0));

    let mut sim = woken(7);
    run(&mut sim, HUSHED_SOON);
    sim.apply(&Command::Roar).unwrap();
    let events = run(&mut sim, ROAR_SOUNDS as u32 + 1);
    assert!(events.iter().any(|event| matches!(event, Event::HushedWake { .. })), "{events:?}");
    let covers = |sim: &Sim| sim.war.foes.iter().filter(|foe| foe.act == FoeAct::Cover).count();
    assert!(covers(&sim) >= 3, "{:?}", sim.war.foes);
    run(&mut sim, ROAR_FREEZES + 1);
    assert_eq!(covers(&sim), 0, "for four seconds");
}

#[test]
fn whoever_goes_back_to_bed_can_be_woken_again() {
    let mut sim = city(4);
    run(&mut sim, 1);
    let beds = sim.lands.ruins.beds;
    let mut sim = wake(sim);
    assert!(sim.lands.ruins.beds < beds);
    sim.lands.ruins.stir = 0;
    let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
    run(&mut sim, 900);
    assert_eq!((sleepers(&sim), sim.war.foes.len()), (0, 0));
    assert_eq!(sim.lands.ruins.beds, beds);
    // The slain stay away.
    let mut sim = wake(sim);
    for foe in &mut sim.war.foes {
        foe.hp = 0;
    }
    run(&mut sim, 1);
    assert!(sim.lands.ruins.beds < beds);
}

#[test]
fn holding_on_is_no_whim_while_somebody_is_about_to_hear_us() {
    let holds = |stir: i32| {
        let mut sim = standing(1);
        sim.apply(&Command::Brace { on: true }).unwrap();
        for _ in 0..BRACE_RELAXES + 20 {
            sim.lands.ruins.stir = stir;
            run(&mut sim, 1);
        }
        sim.beast.bracing
    };
    assert_eq!((holds(STIR_LOSES), holds(0)), (true, false));
}

#[test]
fn nobody_starves_for_the_sake_of_silence() {
    let mut sim = woken(4);
    let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
    sim.war.foes.clear();
    let foe = aboard(&mut sim, 20);
    // Not even those who have just been in a fight go on with it on the way to the table.
    sim.war.arms = true;
    for person in &mut sim.people {
        (person.fed, person.act) = (EAT_FIRST - 50_000, Act::Fight { foe, left: 0 });
    }
    let mut ate = false;
    for _ in 0..200 {
        (sim.beast.bracing, sim.beast.brace_left, sim.lands.ruins.stir) = (true, 9, STIR_CALLS - 9_000);
        run(&mut sim, 1);
        ate |= sim.people.iter().any(|person| person.doing == Doing::Eat);
        assert!(!sim.people.iter().any(|person| person.doing == Doing::Fight), "nobody lifts a hand");
    }
    assert!(ate);
}

#[test]
fn bows_and_horns_reach_them() {
    let mut sim = woken(4);
    let foe = &mut sim.war.foes[0];
    foe.x = sim.beast.x + 300_000;
    let id = foe.id;
    assert!(sim.before_horns().contains(&id));
    sim.apply(&Command::Toss).unwrap();
    run(&mut sim, TOSS_RISE as u32 + 1);
    assert!(sim.war.foe(id).is_none(), "thrown so far that it does not get up again");
}

// ---------------------------------------------------- those who sleepwalk

/// A town in a street with houses, in which somebody has just come out of his door.
fn walker(leg: u32) -> Sim {
    let mut sim = city(leg);
    let (first, x) = (game().route.sites[0].clone(), sim.beast.x);
    sim.route.sites = (0..12).map(|n| Site { id: n, x: x + n.cast_signed() * 280_000, ..first.clone() }).collect();
    run(&mut sim, 1);
    sim.beast.x += LAND_PEACE;
    sim.lands.ruins.stir = STIR_CREEPS - 10_000;
    assert!(!run(&mut sim, 1).contains(&Event::SleepwalkerComes), "nobody has heard anything");
    sim.lands.ruins.stir = STIR_CREEPS;
    assert!(run(&mut sim, 1).contains(&Event::SleepwalkerComes), "{:?}", sim.street());
    sim
}

/// What happens until he is awake or in bed again.
fn until_he_is_gone(sim: &mut Sim) -> Vec<Event> {
    let mut events = Vec::new();
    for _ in 0..500 {
        // Only his part of the noise counts.
        sim.lands.ruins.stir = STIR_CREEPS;
        events.extend(run(sim, 1));
        if land(sim).walker.is_none() {
            break;
        }
    }
    events
}

#[test]
fn whoever_walks_in_his_sleep_harms_nobody_and_goes_back_to_bed() {
    for pace in [Pace::Slow, Pace::Rest] {
        let mut sim = walker(1);
        let beds = sim.lands.ruins.beds;
        let foe = sim.war.foes[0];
        assert!(!foe.hostile() && foe.spared() && sim.war.raid.is_none());
        assert!(sim.hud().war.here.is_empty() && !sim.in_danger(), "that is no attack");
        let _ = sim.apply(&Command::SetPace { pace });
        let walker = land(&sim).walker.unwrap();
        assert!(!walker.wakes && walker.ahead >= 400, "{walker:?}");
        let events = until_he_is_gone(&mut sim);
        assert!(!events.contains(&Event::SleepwalkerWakes) && !sim.lands.ruins.awake, "{pace:?}: {events:?}");
        run(&mut sim, 20);
        assert!(sim.war.foes.is_empty() && sim.lands.ruins.beds == beds + FoeKind::Hushed.spec().price);
        assert!(!sim.lands.ruins.woken, "nobody has been woken");
    }
}

#[test]
fn loud_steps_beside_him_wake_him_and_so_does_whoever_breaks_stone_there() {
    let mut sim = walker(1);
    assert!(land(&sim).walker.unwrap().wakes);
    let events = until_he_is_gone(&mut sim);
    assert!(events.contains(&Event::SleepwalkerWakes), "{events:?}");
    let ruins = &sim.lands.ruins;
    assert_eq!((ruins.awake, ruins.woken, ruins.stir > STIR_CREEPS + NOISE_WALKER * 9 / 10), (true, true, true));
    assert_eq!((sleepers(&sim), sim.hud().war.here.len()), (1, 1), "he is up, the others still sleep");
    assert!(!events.iter().any(|event| matches!(event, Event::HushedWake { .. })));

    let mut sim = walker(1);
    let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
    run(&mut sim, 60);
    let ahead = (sim.war.foes[0].x - sim.beast.x) / 1_000;
    let site = site(&mut sim, SiteKind::Rock, ahead);
    let gatherer = &mut sim.people[0];
    (gatherer.place, gatherer.x) = (Place::Ground, sim.war.foes[0].x);
    gatherer.act = Act::Gather { site, left: 90_000 };
    assert!(until_he_is_gone(&mut sim).contains(&Event::SleepwalkerWakes));
}

#[test]
fn only_one_walks_at_a_time_and_none_while_a_card_asks() {
    let mut sim = walker(4);
    let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
    let mut comes = 0;
    for _ in 0..3 * WALKER_EVERY.1 {
        sim.lands.ruins.stir = STIR_WARNS;
        let events = run(&mut sim, 1);
        comes += events.iter().filter(|event| **event == Event::SleepwalkerComes).count();
        assert!(sim.war.foes.iter().filter(|foe| foe.act == FoeAct::Sleepwalk).count() <= 1);
    }
    assert!((2..=4).contains(&comes), "{comes} in a minute and a half");
    // A loud deed wakes him as well.
    let mut sim = walker(4);
    sim.apply(&Command::Roar).unwrap();
    assert!(run(&mut sim, ROAR_SOUNDS as u32 + 1).contains(&Event::SleepwalkerWakes));
}

// ------------------------------------------------------------- the border

#[test]
fn an_attack_of_the_clan_ends_at_the_border_and_the_first_time_it_is_told() {
    let enter = |sim: &mut Sim| {
        (sim.route.index, sim.route.leg.biome) = (sim.route.index + 1, Biome::Ruins);
        run(sim, 2)
    };
    let outside = || {
        let mut sim = city(3);
        (sim.route.leg.biome, sim.war.planned_for) = (Biome::Meadow, 3);
        run(&mut sim, 1);
        sim
    };
    let told = |events: &[Event]| events.contains(&Event::ClanStaysBehind);

    let mut sim = outside();
    sim.call_foes(&[FoeCount { kind: FoeKind::Reaver, count: 3 }], false);
    assert!(told(&enter(&mut sim)));
    assert!(sim.war.foes.iter().all(|foe| foe.aim == Aim::Flee), "{:?}", sim.war.foes);

    // Announced, but not in sight yet.
    let mut sim = outside();
    sim.announce(vec![FoeCount { kind: FoeKind::Reaver, count: 3 }], false);
    assert!(told(&enter(&mut sim)) && sim.war.coming.is_none());

    // Nobody was after us: once is enough.
    let mut sim = outside();
    assert!(told(&enter(&mut sim)));
    let mut sim = outside();
    sim.record.passed.push(Passage { biome: Biome::Ruins, clean: true });
    assert!(!told(&enter(&mut sim)));

    // The wyrm does not care where we are.
    let mut sim = outside();
    sim.announce(vec![FoeCount { kind: FoeKind::Wyrm, count: 1 }], true);
    enter(&mut sim);
    assert!(sim.war.coming.is_some());
}

// ------------------------------------------------------------- the Ringer

#[test]
fn he_rings_until_we_are_past_him_and_never_strikes() {
    let mut sim = before_the_bell(400);
    sim.lands.ruins.stroll = u32::MAX;
    sim.noise(STIR_CREEPS);
    let life: i32 = sim.people.iter().map(|person| person.life).sum();
    let mut strokes = Vec::new();
    while sim.hud().route.marks[0].state != MarkState::Over {
        let ahead = sim.hud().route.marks[0].ahead;
        sim.lands.ruins.stir = STIR_CREEPS;
        run(&mut sim, 1);
        if sim.lands.ruins.stir > STIR_CREEPS + NOISE_BELL / 2 {
            strokes.push((sim.tick, ahead));
        }
        assert!(ahead > -200, "he does not stop");
    }
    assert!(strokes.windows(2).all(|pair| pair[1].0 - pair[0].0 == RINGER_RINGS), "{strokes:?}");
    assert!(strokes.len() > 3 && strokes.last().unwrap().1 > -160, "{strokes:?}");
    assert_eq!(sim.people.iter().map(|person| person.life).sum::<i32>(), life);
    assert_eq!(sim.war.foes[0].act, FoeAct::Sit);
}

#[test]
fn weapons_only_reach_him_once_he_is_awake() {
    for (awake, shots) in [(false, false), (true, true)] {
        let mut sim = before_the_bell(300);
        let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
        let ballista = put(&mut sim, BuildingKind::Ballista, 14, 0);
        sim.apply(&Command::SetWorkers { building: ballista, count: 1 }).unwrap();
        let hp = sim.war.foes[0].hp;
        for _ in 0..600 {
            sim.lands.ruins.stir = if awake { STIR_WARNS } else { 0 };
            run(&mut sim, 1);
        }
        assert_eq!(sim.war.foes.first().is_none_or(|foe| foe.hp < hp), shots, "awake: {awake}");
    }
    // Two tosses of the horns are enough.
    let mut sim = before_the_bell(300);
    sim.noise(STIR_WARNS);
    let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
    run(&mut sim, 2);
    for _ in 0..2 {
        sim.war.toss_wait = 0;
        sim.apply(&Command::Toss).unwrap();
        run(&mut sim, TOSS_RISE as u32 + 2);
    }
    assert!(sim.war.foes.iter().all(|foe| foe.kind != FoeKind::Ringer), "{:?}", sim.war.foes);
}

#[test]
fn a_save_from_before_the_city_knows_which_leg_it_is_on() {
    let old = include_str!("../../../../tests/fixtures/old/version-10.colossus.json");
    let mut sim = Sim::load(old).unwrap();
    assert!(sim.route.index > 0);
    run(&mut sim, 1);
    assert!(sim.record.passed.is_empty(), "nobody has written down what lies behind us");
}

#[test]
fn the_beast_longs_for_no_horn_where_somebody_sleeps() {
    let wished = |mut sim: Sim| {
        run(&mut sim, 1);
        let mut horn = false;
        for _ in 0..200 {
            horn |= sim.think_of_wish() == Some(Wish::Horn);
        }
        horn
    };
    let mut meadow = city(1);
    meadow.route.leg.biome = Biome::Meadow;
    assert_eq!((wished(meadow), wished(city(1))), (true, false));
}

#[test]
fn what_waits_for_the_clan_does_not_spend_itself_on_the_hushed() {
    let mut sim = city(4);
    let deserter = sim.people[0].id;
    let legacy = &mut sim.tales.legacy;
    (legacy.echo, legacy.deserters) = (true, vec![deserter]);
    let mut sim = wake(sim);
    for _ in 0..300 {
        sim.lands.ruins.stir = STIR_CALLS;
        run(&mut sim, 1);
    }
    sim.lands.ruins.stir = 0;
    let events = run(&mut sim, 900);
    assert!(events.iter().any(|event| matches!(event, Event::RaidEnds { .. })), "{events:?}");
    let proves = |event: &Event| matches!(event, Event::Aftermath { what: Aftermath::DesertersProve, .. });
    assert!(sim.tales.legacy.echo && !events.iter().any(proves), "neither the giants nor the deserters");
}

// ------------------------------------------------- what the testers have found

/// Holds on and stands, and goes on doing so.
fn hold_still(sim: &mut Sim) {
    let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
    let _ = sim.apply(&Command::Brace { on: true });
}

/// Somebody who lies in bed, in the only house of a town that has no other people.
fn abed(sim: &mut Sim) -> u32 {
    let tent = put(sim, BuildingKind::Tent, 14, 0);
    let center = sim.town.get(tent).unwrap().center();
    sim.people.truncate(1);
    let person = &mut sim.people[0];
    (person.home, person.x, person.place) = (Some(tent), center, Place::Inside);
    (person.rest, person.act) = (FULL / 2, Act::Sleep { at: Some(tent), x: center });
    person.id
}

#[test]
fn they_look_for_us_even_in_our_beds_unless_everybody_holds_on() {
    for still in [false, true] {
        let mut sim = standing(1);
        let sleeper = abed(&mut sim);
        aboard(&mut sim, -100);
        sim.lands.ruins.awake = true;
        for _ in 0..200 {
            (sim.lands.ruins.stir, sim.lands.ruins.beds) = (FULL * 9 / 10, 0);
            (sim.beast.bracing, sim.beast.brace_left) = (still, 9);
            run(&mut sim, 1);
        }
        let life = sim.person(sleeper).map_or(0, |person| person.life);
        assert_eq!(life < FULL, !still, "holds on: {still}, life {life}");
    }
}

#[test]
fn whoever_has_gone_down_is_passed_over_until_nobody_else_is_left_to_be_heard() {
    let mut sim = standing(6);
    abed(&mut sim);
    let bed = sim.people[0].home;
    let hurt = aboard(&mut sim, -100);
    sim.lands.ruins.awake = true;
    let mut waited = 0;
    while !sim.people.is_empty() {
        (sim.lands.ruins.stir, sim.lands.ruins.beds) = (FULL * 9 / 10, 0);
        let person = &mut sim.people[0];
        (person.life, person.act) = (FULL / 4, Act::Recover { at: bed, x: person.x });
        let before = (person.x, sim.war.foe(hurt).unwrap().x);
        run(&mut sim, 1);
        waited += u32::from((before.0 - before.1).abs() <= ARM);
        assert!(waited <= HUSHED_HEARKENS + 5, "even that breath is heard after a while");
    }
    assert!(waited >= HUSHED_HEARKENS, "after {waited} ticks");

    // On the first legs nobody dies of them at all.
    let mut sim = standing(1);
    sim.people.truncate(1);
    aboard(&mut sim, 10);
    sim.lands.ruins.awake = true;
    for tick in 0..900 {
        (sim.lands.ruins.stir, sim.lands.ruins.beds) = (FULL * 9 / 10, 0);
        sim.war.raid = Some(Raid::default());
        let before = sim.people[0];
        let events = run(&mut sim, 1);
        assert!(!sim.people.is_empty(), "nobody dies of that so early: {tick}, {before:?}, {events:?}");
    }
}

#[test]
fn every_group_is_larger_and_there_are_two_of_them_even_in_the_smallest_city() {
    for leg in [1, 7] {
        let mut sim = woken(leg);
        let mut groups = vec![sleepers(&sim)];
        for _ in 0..6 * HUSHED_NEXT {
            sim.lands.ruins.stir = FULL;
            sim.people.iter_mut().for_each(|person| person.life = FULL);
            for event in run(&mut sim, 1) {
                if let Event::HushedWake { count } = event {
                    groups.push(count as usize);
                }
            }
        }
        assert!(groups.len() >= 2 && groups[..2] == [3, 4], "{groups:?}");
        // The last two share what is left.
        let growing = groups.windows(2).rev().skip(if leg == 7 { 2 } else { 0 });
        assert!(growing.into_iter().all(|pair| (pair[0]..=pair[0] * 2).contains(&pair[1])), "{groups:?}");
        assert_eq!(groups.iter().sum::<usize>() >= 20, leg == 7, "{groups:?}");
    }
}

#[test]
fn a_cry_brings_the_next_ones_sooner() {
    let next = |cry: bool| {
        let mut sim = woken(7);
        for tick in 0..2 * HUSHED_NEXT {
            sim.lands.ruins.stir = STIR_WARNS;
            // Nobody gets to us, so that nobody else cries.
            sim.war.foes.clear();
            if cry && tick == HUSHED_SOON {
                let who = sim.people[0].id;
                sim.hurt(who, 1_000, Loss::Pecked, None);
            }
            if run(&mut sim, 1).iter().any(|event| matches!(event, Event::HushedWake { .. })) {
                return tick;
            }
        }
        u32::MAX
    };
    assert!((HUSHED_NEXT - 2..=HUSHED_NEXT).contains(&next(false)), "{}", next(false));
    assert!(next(true) <= HUSHED_SOON + 1, "{}", next(true));
}

#[test]
fn nobody_cheers_over_somebody_in_a_nightgown() {
    let mut sim = woken(4);
    let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
    let (grief, mut events) = (sim.grief, Vec::new());
    let price = FoeKind::Hushed.spec().price;
    sim.lands.ruins.beds = 9 * price;
    let slay = |sim: &mut Sim, count: usize| {
        for foe in sim.war.foes.iter_mut().take(count) {
            foe.hp = 0;
        }
        run(sim, 1)
    };
    events.extend(slay(&mut sim, 1));
    assert!((sim.grief - grief - HUSHED_MOURNED * 1_000).abs() < 3_000, "{}", sim.grief);
    while sim.lands.ruins.beds > 0 || sleepers(&sim) > 0 {
        sim.lands.ruins.stir = FULL;
        events.extend(run(&mut sim, 1));
        events.extend(slay(&mut sim, 9));
    }
    events.extend(run(&mut sim, 200));
    assert_eq!(events.iter().filter(|event| **event == Event::HushedMourned).count(), 1, "that is said once");
    assert_eq!(sim.lands.ruins.mourned, HUSHED_MOURNED_MOST, "and there is an end to it");
    assert!(events.iter().any(|event| matches!(event, Event::RaidEnds { .. })) && sim.joy == 0, "that is no victory");
}

#[test]
fn the_houses_of_an_empty_city_stand_open() {
    let mut sim = walker(2);
    sim.stores.amounts = [0; 4];
    let before = sim.route.sites.len();
    let street: Vec<i32> = sim.street().iter().map(|front| front.x).collect();
    for foe in &mut sim.war.foes {
        foe.hp = 0;
    }
    sim.lands.ruins.beds = 0;
    let events = run(&mut sim, 2);
    let finds =
        events.iter().find_map(|event| if let Event::CityEmpty { finds } = event { Some(*finds) } else { None });
    assert_eq!((finds, sim.route.sites.len() - before), (Some(2), 2), "{events:?}");
    assert_eq!(sim.street().iter().map(|front| front.x).collect::<Vec<i32>>(), street, "no house has to go for that");
    let near: Vec<&Site> = sim.route.sites.iter().filter(|site| site.find).collect();
    assert!(near.iter().all(|site| site.x > sim.beast.x + 340_000 && site.amount >= 14), "{near:?}");
    assert!(sim.route.sites.is_sorted_by_key(|site| site.x), "in the order in which we pass them");
}

#[test]
fn nobody_lets_go_while_they_stand_between_us() {
    let mut sim = woken(4);
    hold_still(&mut sim);
    for _ in 0..3 * BRACE_TICKS {
        sim.lands.ruins.stir = STIR_WARNS;
        run(&mut sim, 1);
        assert!(sim.beast.bracing);
    }
    sim.lands.ruins.stir = 0;
    run(&mut sim, BRACE_RELAXES + 10);
    assert!(!sim.beast.bracing, "once it is over they let go by themselves");
}

#[test]
fn no_door_opens_while_we_hold_our_breath_but_at_once_when_somebody_breaks_it() {
    let mut sim = woken(7);
    hold_still(&mut sim);
    let doors = |events: &[Event]| events.iter().any(|event| matches!(event, Event::HushedWake { .. }));
    for _ in 0..3 * HUSHED_NEXT {
        sim.lands.ruins.stir = FULL * 9 / 10;
        assert!(!doors(&run(&mut sim, 1)));
    }
    sim.apply(&Command::Brace { on: false }).unwrap();
    assert!(doors(&run(&mut sim, 2)));
}

#[test]
fn all_weapons_rest_while_we_hold_our_breath() {
    // Whether a kettle, a nest and a ballista go on, with the watchman and climbers in reach.
    let shoots = |still: bool| {
        let mut sim = before_the_bell(300);
        let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
        for (kind, col) in [(BuildingKind::Kettle, 13), (BuildingKind::Nest, 15), (BuildingKind::Ballista, 17)] {
            let post = put(&mut sim, kind, col, 0);
            sim.apply(&Command::SetWorkers { building: post, count: 1 }).unwrap();
        }
        run(&mut sim, 300);
        let hung = sim.town.buildings.iter().find(|post| post.kind == BuildingKind::Kettle).unwrap().center();
        let id = sim.war.next_id();
        let climber = Foe::new(id, FoeKind::Hushed, 0, hung, hung);
        sim.war.foes.push(Foe { place: Place::Rope, aim: Aim::Climb, h: 600, ..climber });
        (sim.lands.ruins.awake, sim.war.raid) = (true, Some(Raid::default()));
        let (mut events, mut shot) = (Vec::new(), false);
        for _ in 0..12 {
            (sim.beast.bracing, sim.beast.brace_left, sim.lands.ruins.stir) = (still, 9, STIR_WARNS);
            events.extend(run(&mut sim, 1));
            shot |= !sim.war.shots.is_empty();
        }
        let poured = events.iter().any(|event| matches!(event, Event::PitchPoured { .. }));
        (poured, shot)
    };
    assert_eq!((shoots(false), shoots(true)), ((true, true), (false, false)));
}

/// The land ends where we are, and behind it lies a meadow.
fn cross_here(sim: &mut Sim) -> Vec<Event> {
    sim.route.leg.length = sim.beast.x - sim.route.leg.start;
    sim.route.next = Some(Leg { biome: Biome::Meadow, start: sim.beast.x, length: 3_000_000, ..sim.route.leg });
    let events = run(sim, 1);
    assert_eq!(sim.route.leg.biome, Biome::Meadow);
    events
}

#[test]
fn whoever_has_woken_nobody_is_thanked_at_the_border() {
    let thanks = |mut sim: Sim, stock: i32| {
        run(&mut sim, 1);
        (sim.stores.amounts, sim.beast.stamina, sim.joy) = ([stock; 4], FULL / 2, 0);
        let events = cross_here(&mut sim);
        let goods =
            events.iter().find_map(|event| if let Event::LandLeft { goods, .. } = event { Some(*goods) } else { None });
        (goods.expect("we are through"), sim.beast.stamina > FULL / 2 + QUIET_RESTS / 2, sim.joy > 0)
    };
    assert_eq!(thanks(city(3), 5), (QUIET_BASKET, true, true));
    assert_eq!(thanks(city(3), 10_000), (Goods::default(), true, true), "there is no room for it");
    assert_eq!(thanks(woken(3), 5), (Goods::default(), false, false));
}

#[test]
fn whoever_is_among_us_at_the_border_comes_along_until_he_loses_us() {
    let cross = || {
        let mut sim = woken(4);
        aboard(&mut sim, 30);
        cross_here(&mut sim);
        sim
    };
    // Loud as ever: they go on for a while, and then they have had enough.
    let mut sim = cross();
    let hud = land(&sim);
    assert!(hud.awake && hud.lull == Some(Lull::Border) && hud.ticks.is_some_and(|ticks| ticks <= HUSHED_FOLLOW));
    assert!(sim.war.foes.iter().any(|foe| foe.aim == Aim::Kill));
    let mut lost = 0;
    while sim.lands.ruins.awake {
        sim.lands.ruins.stir = FULL;
        sim.people.iter_mut().for_each(|person| person.life = FULL);
        sim.war.foes.iter_mut().for_each(|foe| foe.hp = 2);
        let events = run(&mut sim, 1);
        assert!(!events.iter().any(|event| matches!(event, Event::HushedWake { .. })), "nobody sleeps out here");
        lost += 1;
    }
    assert!((HUSHED_FOLLOW - 2..=HUSHED_FOLLOW).contains(&lost), "after {lost} ticks");
    let events = run(&mut sim, 400);
    assert!(sim.war.raid.is_none() && sim.hud().land.is_none(), "{events:?}");
    // Who of them falls out here has been mourned with the others.
    let mut sim = woken(4);
    let slay = |sim: &mut Sim| {
        sim.war.foes.iter_mut().take(1).for_each(|foe| foe.hp = 0);
        run(sim, 1)
    };
    aboard(&mut sim, 30);
    assert!(slay(&mut sim).contains(&Event::HushedMourned));
    cross_here(&mut sim);
    assert!(!slay(&mut sim).contains(&Event::HushedMourned));
    // Quiet: as everywhere.
    let mut sim = cross();
    hold_still(&mut sim);
    sim.lands.ruins.stir = STIR_LOSES + 20_000;
    assert!(run(&mut sim, 60).contains(&Event::HushedLoseUs));
}

#[test]
fn he_is_seen_before_he_can_hear_us_and_needs_a_while_to_wake() {
    let mut sim = before_the_bell(1_000);
    let mut seen = None;
    while sim.route.marks[0].x - sim.beast.x > 510_000 {
        sim.lands.ruins.stir = STIR_WARNS;
        let events = run(&mut sim, 1);
        seen = seen.or(events.contains(&Event::RingerSeen { asleep: true, limit: 400 }).then_some(sim.tick));
        assert!(!events.contains(&Event::RingerWakes));
    }
    let told = sim.tick - seen.expect("he stands there for everybody to see");
    assert!(told > 100, "ten seconds to get quiet, not {told} ticks");
    for leg in [3, LEGS - 1] {
        let mut sim = bell_on(leg, 490);
        sim.lands.ruins.stir = STIR_WARNS;
        let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
        run(&mut sim, 1);
        let mut ticks = 0;
        let announced = land(&sim).ringer.unwrap().rings;
        assert!(announced.is_some_and(|ticks| ticks >= 48), "{announced:?}");
        while sim.war.foes[0].deeds == 0 {
            let before = sim.lands.ruins.stir;
            run(&mut sim, 1);
            ticks += 1;
            assert!(sim.lands.ruins.stir - before <= NOISE_BELL, "a stroke is a stroke, also before the gate");
            assert!(ticks < 100, "he never rings");
        }
        assert!((48..=54).contains(&ticks), "rings after {ticks} ticks");
    }
}

#[test]
fn whoever_gets_past_him_quietly_is_glad_of_it() {
    for (leg, stir, limit) in [(3, STIR_CREEPS, 400), (LEGS - 1, RINGER_LISTENS, 250)] {
        let passes = |stir: i32| {
            let mut sim = bell_on(leg, 520);
            assert_eq!(land(&sim).ringer.unwrap().limit, limit);
            let mut events = Vec::new();
            while sim.hud().route.marks[0].ahead > -160 {
                sim.lands.ruins.stir = stir;
                events.extend(run(&mut sim, 1));
            }
            (events, sim)
        };
        let (events, sim) = passes(stir - 20_000);
        assert!(events.contains(&Event::RingerPassed { asleep: leg == 3 }), "{events:?}");
        assert!(!events.contains(&Event::RingerWakes) && sim.joy > 0);
        assert_eq!(sim.hud().route.marks[0].state, MarkState::Over);
        let (events, sim) = passes(stir + 20_000);
        assert!(events.contains(&Event::RingerWakes) && !events.contains(&Event::RingerPassed { asleep: leg == 3 }));
        assert_eq!(sim.joy, 0);
    }
}

#[test]
fn the_horn_relieves_him_also_in_his_sleep_and_nobody_wakes_from_it() {
    let mut sim = before_the_bell(700);
    sim.lands.ruins.stir = FULL / 10;
    assert_eq!(sim.apply(&Command::Recall), Err(Reject::TooFarToHear));
    assert!(!land(&sim).ringer.unwrap().hears_horn);
    let mut sim = before_the_bell(450);
    assert!(land(&sim).ringer.unwrap().hears_horn);
    let marked = site(&mut sim, SiteKind::Berries, 300);
    sim.apply(&Command::Recall).unwrap();
    assert!(sim.lands.ruins.stir < 5_000 && sim.war.foes[0].act == FoeAct::Sit);
    assert!(!sim.route.site(marked).unwrap().marked, "that is what it costs");
    assert!(run(&mut sim, 1).contains(&Event::RingerAnswered));
    // It has to stay so, whatever the horns of the beast do beside him.
    sim.beast.x = sim.war.foes[0].x - 300_000;
    sim.apply(&Command::Toss).unwrap();
    let events = run(&mut sim, 60);
    assert!(sim.war.foes[0].act == FoeAct::Sit && sim.war.foes[0].hp == FoeKind::Ringer.spec().hp, "{events:?}");
}

#[test]
fn before_the_gate_every_stroke_calls_a_group_unless_nobody_breathes() {
    for still in [false, true] {
        let mut sim = bell_on(LEGS - 1, 490);
        if still {
            hold_still(&mut sim);
        } else {
            let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
        }
        let mut strokes = Vec::new();
        for _ in 0..160 {
            // Far below what calls the others.
            sim.lands.ruins.stir = STIR_LOSES + 10_000;
            if still {
                sim.lands.ruins.awake = true;
            }
            strokes.extend(run(&mut sim, 1).into_iter().filter(|event| matches!(event, Event::HushedWake { .. })));
        }
        let expected = if still { 0..=0 } else { 2..=3 };
        assert!(expected.contains(&strokes.len()), "still: {still}, {strokes:?}");
    }
}

#[test]
fn through_the_gate_only_those_among_us_come_along() {
    let mut sim = woken(LEGS - 1);
    run(&mut sim, 30);
    aboard(&mut sim, 0);
    sim.route.leg.length = sim.beast.x + GATE_BEFORE_END + 1_000 - sim.route.leg.start;
    let _ = sim.apply(&Command::SetPace { pace: Pace::Slow });
    let events = run(&mut sim, 2);
    let (hud, below) = (land(&sim), sim.war.foes.iter().filter(|foe| foe.place == Place::Ground).count());
    assert!(hud.awake && hud.lull == Some(Lull::Border) && hud.ticks.unwrap() <= HUSHED_FOLLOW, "{hud:?}");
    assert!(below > 0 && sim.war.foes.iter().all(|foe| foe.hostile() == (foe.place != Place::Ground)), "{events:?}");
    for _ in 0..HUSHED_FOLLOW {
        (sim.beast.speed, sim.beast.pace, sim.lands.ruins.stir) = (0, Pace::Rest, FULL);
        sim.people.iter_mut().for_each(|person| person.life = FULL);
        assert!(!run(&mut sim, 1).iter().any(|event| matches!(event, Event::HushedWake { .. })));
    }
    assert!(sim.hud().land.is_none(), "it is over, and nobody listens in the valley");
    assert!(sim.war.foes.iter().all(|foe| !foe.hostile() || foe.aim == Aim::Retreat));
}

#[test]
fn behind_the_gate_they_stand_and_look_after_us() {
    let mut sim = woken(LEGS - 1);
    run(&mut sim, 30);
    aboard(&mut sim, 0);
    let ringer = Foe { act: FoeAct::Ring, ..Foe::new(990, FoeKind::Ringer, 0, sim.beast.x, 0) };
    sim.war.foes.push(ringer);
    sim.route.leg.length = sim.beast.x + GOAL_STOP - sim.route.leg.start;
    sim.finish(OutcomeKind::Arrived);
    run(&mut sim, 400);
    let gate = sim.route.leg.end() - GATE_BEFORE_END;
    let hushed: Vec<&Foe> = sim.war.foes.iter().filter(|foe| foe.kind == FoeKind::Hushed).collect();
    assert!(hushed.len() >= 4 && hushed.iter().all(|foe| !foe.hostile() && foe.place == Place::Ground), "{hushed:?}");
    assert!(hushed.iter().all(|foe| foe.act == FoeAct::Listen && (foe.x - gate).abs() < 60_000), "{hushed:?}");
    assert_eq!(sim.war.foes.iter().find(|foe| foe.kind == FoeKind::Ringer).unwrap().act, FoeAct::Sit);
}

#[test]
fn nobody_overlooks_that_the_town_lies_there_while_they_are_among_us() {
    let level = |down: usize| {
        let mut sim = woken(4);
        for person in sim.people.iter_mut().take(down) {
            person.life = DOWN_BELOW - 1;
        }
        let alerts = sim.hud().alerts;
        alerts.iter().find(|alert| alert.code == AlertCode::Wounded).map(|alert| (alert.level, alert.people.len()))
    };
    // Twelve of us: in a fight only the most urgent worries are shown.
    assert_eq!((level(0), level(3), level(4)), (None, Some((2, 3)), Some((3, 4))));
}

#[test]
fn while_they_are_awake_nobody_looks_up_at_the_sky() {
    // A nightfall on which the beast stands, and rain within sight.
    let looks_up = |mut sim: Sim| {
        let ahead = sim.beast.x + FRONT_SEEN - 100_000;
        sim.sky.front = Some(Front::new(Weather::Rain, ahead, ahead + FRONT_LENGTH));
        sim.sky.time = DAY_TICKS - DAY[DayPart::Night.index()] - 1;
        let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
        let awake = sim.lands.ruins.awake;
        let mut said = 0;
        for tick in 0..250 {
            let sky = |event: &Event| {
                matches!(event, Event::WeatherSighted { .. } | Event::LightSeen { .. } | Event::EveningCircle { .. })
            };
            said += run(&mut sim, 1).iter().filter(|event| sky(event)).count();
            if sim.lands.ruins.awake != awake {
                assert!(tick > 100, "asleep again after {tick} ticks");
                break;
            }
            assert_eq!(awake, sim.hud().sky.circle.is_none() && said == 0, "after {tick} ticks");
        }
        said
    };
    assert_eq!(looks_up(woken(3)), 0);
    assert!(looks_up(city(3)) > 1);
}
