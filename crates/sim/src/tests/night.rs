//! What the night does, and what it is good for.

use super::sky::{carefree, journey, run_strolling, stroll, until};
use super::*;
use crate::graves::Rest;
use crate::sky::Front;
use crate::tales::Tales;
use std::collections::BTreeSet;

const NIGHT_BEGINS: u32 = DAY_TICKS - DAY[3];

/// In the middle of the night, on a leg on which anything may happen.
fn at_night(seed: u32) -> Sim {
    let mut sim = journey(seed);
    sim.route.index = 2;
    sim.war.planned_for = 2;
    sim.sky.time = NIGHT_BEGINS + 10;
    stroll(&mut sim);
    assert_eq!(sim.night(), 1_000);
    sim
}

fn band(count: u32) -> Vec<FoeCount> {
    vec![FoeCount { kind: FoeKind::Reaver, count }]
}

#[test]
fn what_has_been_seen_once_stays_in_sight() {
    let mut sim = journey(4);
    let lookout = put(&mut sim, BuildingKind::Lookout, 14, 0);
    sim.apply(&Command::SetWorkers { building: lookout, count: 1 }).unwrap();
    run_strolling(&mut sim, 100);
    // Whoever camps there would want a bed.
    let far = |sim: &Sim| {
        let sites = sim.hud().route.sites;
        sites.iter().rfind(|site| site.kind != SiteKind::Travellers).map(|site| (site.id, site.ahead)).unwrap()
    };
    let (last, away) = far(&sim);
    assert!(away > 1_600);

    // Nobody up there any more, and then it gets dark and foggy.
    sim.apply(&Command::Demolish { building: lookout }).unwrap();
    sim.sky.time = NIGHT_BEGINS + 10;
    let x = sim.beast.x;
    sim.sky.front = Some(Front::new(Weather::Fog, x - FRONT_LENGTH / 2, x + FRONT_LENGTH / 2));
    stroll(&mut sim);
    assert_eq!(sim.sight(), READY_AHEAD);
    assert_eq!(far(&sim).0, last);
    assert!(sim.site(last).is_some());
    sim.apply(&Command::MarkSite { site: last, on: true }).unwrap();
}

#[test]
fn sight_never_fails_so_far_that_something_opens_unseen() {
    let mut opened = 0;
    for seed in 0..30 {
        let mut sim = journey(seed);
        let mut seen = 0;
        while sim.outcome.is_none() {
            sim.route.choice = (!sim.route.options.is_empty()).then_some((seed % 2) as u8);
            let events = stroll(&mut sim);
            assert!(sim.sight() >= READY_AHEAD);
            assert!(sim.seen() >= seen, "the road does not vanish again");
            seen = sim.seen();
            if events.iter().any(|event| matches!(event, Event::EncounterOpens { .. })) {
                assert!(sim.hud().encounter.is_some());
                opened += 1;
            }
        }
    }
    assert!(opened > 30, "only {opened} cards");
}

#[test]
fn at_night_everybody_goes_to_bed_but_the_watch_and_whoever_is_sent() {
    let asleep = |sim: &Sim, id: u32| matches!(sim.people.iter().find(|p| p.id == id).unwrap().act, Act::Sleep { .. });
    let tired = |sim: &mut Sim| {
        for person in &mut sim.people {
            (person.fed, person.rest, person.act) = (FULL, NIGHT_SLEEP_BELOW - 50_000, Act::Stand { left: 5 });
        }
    };
    let town = |time: u32| {
        let mut sim = journey(1);
        newcomers(&mut sim, 6);
        for (kind, col) in [(BuildingKind::Guardhouse, 14), (BuildingKind::Garden, 0)] {
            let building = put(&mut sim, kind, col, 0);
            sim.apply(&Command::SetWorkers { building, count: 2 }).unwrap();
        }
        run_strolling(&mut sim, 20);
        sim.sky.time = time;
        tired(&mut sim);
        sim
    };
    let sleepers = |time: u32| {
        let mut sim = town(time);
        run_strolling(&mut sim, 20);
        let of = |kind| {
            let there = sim.people.iter().filter(|person| sim.post_of(person) == Some(kind));
            there.map(|person| asleep(&sim, person.id)).collect::<Vec<bool>>()
        };
        (of(BuildingKind::Guardhouse), of(BuildingKind::Garden))
    };
    let (morning, afternoon) = (DAY[0] + 100, DAY[0] + DAY[1] - 300);
    assert_eq!(sleepers(morning), (vec![false; 2], vec![false; 2]));
    assert_eq!(sleepers(afternoon), (vec![true; 2], vec![false; 2]), "the watch sleeps before the night");
    assert_eq!(sleepers(NIGHT_BEGINS + 10), (vec![false; 2], vec![true; 2]));

    // A chosen site comes first: then they are tired, but go.
    let mut sim = town(NIGHT_BEGINS + 10);
    let site = only_site(&mut sim, SiteKind::Berries, 420);
    sim.apply(&Command::MarkSite { site, on: true }).unwrap();
    run_strolling(&mut sim, 80);
    assert!(sim.people.iter().any(|person| person.place == Place::Ground), "nobody goes");
}

#[test]
fn a_night_without_sleep_makes_every_step_harder_until_there_is_a_better_one() {
    let strain = |sim: &Sim| sim.climate().of(SkyPower::Strain, 1_000);
    let mut sim = journey(5);
    let mut pass = |rests: bool| {
        sim.sky.time = NIGHT_BEGINS - 1;
        // Refused if it is its pace already.
        let _ = sim.apply(&Command::SetPace { pace: if rests { Pace::Rest } else { Pace::Steady } });
        let told = loop {
            // Far enough from the last leg, on which the night is as long as we need.
            sim.route.legs = sim.route.index + LEGS;
            let turned = stroll(&mut sim).into_iter().find_map(|event| match event {
                Event::DayTurns { part: DayPart::Morning, sleepless, .. } => Some(sleepless),
                _ => None,
            });
            if let Some(sleepless) = turned {
                break sleepless;
            }
        };
        assert_eq!(sim.hud().sky.sleepless, told);
        (told, strain(&sim))
    };
    assert_eq!(pass(false), (1, 1_080));
    assert_eq!(pass(false), (2, 1_160));
    assert_eq!([pass(false), pass(false)], [(3, 1_240); 2], "it does not get any worse");
    assert_eq!(pass(true), (0, 1_000));
}

#[test]
fn the_beast_has_slept_after_as_long_as_it_was_said() {
    let mut sim = at_night(5);
    assert_eq!(sim.hud().sky.sleeps, BEAST_SLEEPS);
    sim.apply(&Command::SetPace { pace: Pace::Rest }).unwrap();
    while sim.beast.motion != BeastMotion::Resting {
        stroll(&mut sim);
    }
    let missing = sim.hud().sky.sleeps;
    run_strolling(&mut sim, missing - 1);
    assert_eq!(sim.hud().sky.sleeps, 1);
    run_strolling(&mut sim, 1);
    sim.apply(&Command::SetPace { pace: Pace::Steady }).unwrap();
    assert_eq!(sim.hud().sky.sleeps, 0);
    until(&mut sim, |event| matches!(event, Event::DayTurns { sleepless: 0, .. }));
    assert_eq!((sim.hud().sky.sleeps, sim.hud().sky.sleepless), (0, 0));
}

#[test]
fn a_rest_is_worth_more_at_night() {
    // The same way with a rest of the same length, once by day and once by night.
    let strength = |rests_at: u32| {
        let mut sim = journey(6);
        sim.sky.time = DAY[0] + 900;
        sim.beast.stamina = FULL;
        for tick in 0..2_800 {
            if tick == rests_at || tick == rests_at + 400 {
                let pace = if tick == rests_at { Pace::Rest } else { Pace::Steady };
                sim.apply(&Command::SetPace { pace }).unwrap();
            }
            let stamina = sim.beast.stamina;
            carefree(&mut sim);
            sim.beast.stamina = stamina;
            run(&mut sim, 1);
        }
        sim.beast.stamina
    };
    let (by_day, by_night) = (strength(100), strength(1_500));
    assert!(by_night > by_day + 80_000, "{by_day} and {by_night}");
}

#[test]
fn in_the_dark_attackers_are_torches_until_they_are_close() {
    let mut sim = at_night(7);
    sim.announce(band(5), false);
    let told = sim.take_events();
    assert!(matches!(&told[..], [Event::RaidComing { foes, known: false, .. }] if foes.is_empty()), "{told:?}");
    let mut dark = 0;
    let begun = loop {
        let events = run(&mut sim, 1);
        let war = sim.hud().war;
        if let Some(coming) = war.coming {
            assert_eq!(coming.known, coming.foes == band(5));
            assert!(coming.known || war.here.is_empty(), "nor does anything else tell");
            dark += u32::from(!coming.known);
        }
        let begins = events.into_iter().find_map(|event| match event {
            Event::RaidBegins { foes, .. } => Some(foes),
            _ => None,
        });
        if let Some(foes) = begins {
            break foes;
        }
    };
    assert_eq!(begun, band(5));
    assert!((100..230).contains(&dark), "dark for {dark} ticks");

    // By day, with a scout, and before the wyrm there is no such riddle.
    let known = |mut sim: Sim, foes: Vec<FoeCount>| {
        sim.announce(foes, true);
        sim.hud().war.coming.unwrap().known
    };
    assert!(known(journey(7), band(3)));
    assert!(known(at_night(7), vec![FoeCount { kind: FoeKind::Wyrm, count: 1 }]));
    let mut watched = at_night(7);
    let lookout = put(&mut watched, BuildingKind::Lookout, 14, 0);
    watched.town.get_mut(lookout).unwrap().active = 100;
    assert!(known(watched, band(3)));
}

#[test]
fn it_is_hard_to_aim_in_the_dark_unless_something_burns() {
    let mut sim = at_night(8);
    let aim = |sim: &Sim| sim.climate().of(SkyPower::Aim, 1_000);
    assert_eq!(aim(&sim), 700);
    sim.town.buildings[1].fire = TORCH_FIRE;
    assert_eq!(aim(&sim), 1_000);
}

#[test]
fn more_hounds_roam_at_night() {
    let howls = |time: u32| {
        let mut sim = journey(9);
        sim.route.index = 2;
        sim.hounds.pause = 100;
        (1..2_000)
            .find(|_| {
                (sim.sky.time, sim.war.quiet) = (time, PEACE);
                (sim.war.plans, sim.war.planned_for, sim.route.frost_x) = (vec![], 2, sim.beast.x - 3_000_000);
                run(&mut sim, 1);
                sim.hounds.howl.is_some()
            })
            .unwrap()
    };
    let (day, night) = (howls(DAY[0] + 10), howls(NIGHT_BEGINS + 10));
    assert!(night * 3 < day * 2, "{night} at night and {day} by day");
}

// ----------------------------------------------------- the evening circle

/// A town that stands on an evening on which nothing is the matter.
fn evening(seed: u32) -> Sim {
    let mut sim = journey(seed);
    sim.sky.time = DAY[0] + DAY[1] + 1;
    sim.apply(&Command::SetPace { pace: Pace::Rest }).unwrap();
    while sim.beast.speed > 0 {
        stroll(&mut sim);
    }
    sim
}

fn told(event: &Event) -> bool {
    matches!(event, Event::EveningCircle { .. })
}

#[test]
fn whoever_stands_in_the_evening_sits_down_by_the_fire_once_a_night() {
    let mut sim = evening(10);
    sim.grieve(200);
    sim.people[0].mourns = MOURN_TICKS;
    sim.tales.wayside = None;
    let left = sim.hud().sky.circle.unwrap();
    assert!(left > CIRCLE_STANDS - 3);
    let joy = sim.joy;
    assert_eq!(until(&mut sim, told), left, "as long as it was said");
    assert!(sim.joy > joy + CIRCLE_CHEERS * 900 && sim.grief == 0);
    assert!(sim.people.iter().all(|person| person.mourns == 0));
    let sits = sim.people.iter().filter(|person| matches!(person.act, Act::Sit { .. })).count();
    assert!(sits > 1, "only {sits} sit");

    assert_eq!(sim.hud().sky.circle, None);
    let again = until(&mut sim, told);
    assert!(again > DAY_TICKS - 400, "the next one only comes on the next evening, not after {again}");
}

#[test]
fn nobody_sits_down_while_something_threatens_or_the_beast_walks_on() {
    let mut sim = evening(11);
    run_strolling(&mut sim, 60);
    let left = sim.hud().sky.circle.unwrap();
    assert!(left < CIRCLE_STANDS - 50);
    sim.apply(&Command::SetPace { pace: Pace::Slow }).unwrap();
    run_strolling(&mut sim, 5);
    assert_eq!(sim.hud().sky.circle, Some(CIRCLE_STANDS), "from the beginning");
    sim.announce(band(3), false);
    assert_eq!(sim.hud().sky.circle, None);
    sim.war.coming = None;
    assert!(sim.hud().sky.circle.is_some());
    // Nor does anybody tell stories on an empty stomach.
    let fed: Vec<i32> = sim.people.iter_mut().map(|person| std::mem::take(&mut person.fed)).collect();
    assert_eq!(sim.hud().sky.circle, None);
    sim.people.iter_mut().zip(fed).for_each(|(person, fed)| person.fed = fed);
    sim.route.frost = crate::route::FrostStage::Near;
    assert_eq!(sim.hud().sky.circle, None);

    // Nobody attacks while they come together.
    let mut sim = evening(11);
    run_strolling(&mut sim, 10);
    sim.war.quiet = PEACE;
    assert!(!sim.at_peace());

    for (time, open) in [(DAY[0] + 5, false), (NIGHT_BEGINS + 5, true), (NIGHT_BEGINS + CIRCLE_LATEST + 5, false)] {
        let mut sim = journey(11);
        sim.sky.time = time;
        assert_eq!(sim.hud().sky.circle.is_some(), open, "at {time}");
    }
}

#[test]
fn by_the_fire_they_tell_of_the_dead_and_of_what_we_have_done() {
    let mut sim = evening(12);
    sim.record.tales = vec![Ending::WellSaved, Ending::GiantPassed];
    let deed = FireTale::Choice { ending: Ending::WellSaved };
    let stories = [(); 2].map(|()| next_tale(&mut sim));
    assert_eq!(stories, [deed.clone(), deed.clone()], "to walk past a giant is no story");

    let (gone, left) = (sim.people[0].name(), sim.people[1].name());
    sim.people[0].gone = Some(Loss::Fell);
    sim.people[1].gone = Some(Loss::GaveUp);
    run(&mut sim, 1);
    let stories = [(); 6].map(|()| next_tale(&mut sim));
    assert_eq!(stories[0], FireTale::Dead { name: gone, loss: Loss::Fell }, "what is new comes first");
    let known = |tale: &FireTale| !matches!(tale, FireTale::Dead { name, .. } if *name == left);
    assert!(stories.iter().all(known), "{left} is not dead: {stories:?}");
    assert!(stories[1..].contains(&deed) && !stories.contains(&FireTale::Road));

    assert_eq!(next_tale(&mut evening(13)), FireTale::Road, "nothing has happened yet");
}

/// What is told on the next evening.
fn next_tale(sim: &mut Sim) -> FireTale {
    for time in [DAY[0] - 1, DAY[0] + DAY[1] - 1] {
        sim.sky.time = time;
        run_strolling(sim, 2);
    }
    loop {
        for event in stroll(sim) {
            if let Event::EveningCircle { tale } = event {
                return tale;
            }
        }
    }
}

// ------------------------------------------------------- the lone light

#[test]
fn a_light_on_the_road_turns_out_to_be_something() {
    let (mut kinds, mut seen, mut reached) = (BTreeSet::new(), 0, 0);
    for seed in 0..80 {
        let mut sim = at_night(seed);
        sim.sky.time = NIGHT_BEGINS - 1;
        sim.beast.x = sim.route.leg.start + 200_000 + (seed % 5) as i32 * 100_000;
        let mut ahead = false;
        for _ in 0..DAY[3] + DAY[0] {
            let joy = sim.joy;
            for event in stroll(&mut sim) {
                match event {
                    Event::LightSeen { kind } => {
                        assert!(kind.is_none() && !ahead, "nobody can tell without a scout");
                        let light = sim.lone_light().unwrap();
                        // Where there is room for it, and we have taken a step.
                        let ahead_of_us = LIGHT_AHEAD.0 - PACE_SPEED[2]..LIGHT_AHEAD.1 + TALE_ROOM;
                        assert!(ahead_of_us.contains(&(light.x - sim.beast.x)));
                        let camps = |site: &Site| site.kind == SiteKind::Travellers && site.x == light.x;
                        assert_eq!(light.kind == LoneLight::Camp, sim.route.sites.iter().any(camps));
                        assert_eq!(sim.frame()[crate::frame::Head::LightX as usize], light.x);
                        (ahead, seen) = (true, seen + 1);
                    }
                    Event::LightReached { kind } => {
                        assert!(ahead && sim.night() > 0, "whoever walks on gets there in the dark");
                        assert_eq!(kind == LoneLight::Fireflies, sim.joy > joy);
                        kinds.insert(kind);
                        reached += 1;
                    }
                    _ => {}
                }
            }
        }
    }
    assert_eq!(kinds.into_iter().collect::<Vec<LoneLight>>(), LoneLight::ALL);
    assert!(seen > 40 && reached == seen, "{seen} seen, {reached} reached");
}

#[test]
fn nothing_else_asks_for_us_where_a_light_turns_out_to_be_something() {
    let mut beside = 0;
    for seed in 0..240 {
        let mut sim = at_night(seed);
        // The next encounter comes as soon as it can.
        sim.tales = Tales::new(0, &[]);
        sim.sky.time = NIGHT_BEGINS - 1;
        let over = |event: &Event| matches!(event, Event::DayTurns { part: DayPart::Morning, .. });
        until(&mut sim, |event| over(event) || matches!(event, Event::LightSeen { .. }));
        if sim.lone_light().is_none() || sim.tales.wayside.is_none() {
            continue;
        }
        until(&mut sim, |event| matches!(event, Event::LightReached { .. }));
        assert!(!sim.tales.asks(), "in world {seed}");
        beside += 1;
    }
    assert!(beside > 12, "only {beside} beside an encounter");
}

#[test]
fn whoever_rests_until_it_is_light_finds_only_a_tree() {
    let found = |rests: bool| {
        (0..200).find_map(|seed| {
            let mut sim = at_night(seed);
            sim.sky.time = NIGHT_BEGINS - 1;
            stroll(&mut sim);
            until(&mut sim, |event| matches!(event, Event::LightSeen { .. } | Event::DayTurns { .. }));
            sim.lone_light().filter(|light| light.kind == LoneLight::Fireflies)?;
            if rests {
                sim.sky.time = 1;
            }
            until(&mut sim, |event| matches!(event, Event::LightReached { .. }));
            Some(sim.lone_light().is_some())
        })
    };
    assert_eq!([found(false), found(true)], [Some(true), Some(false)]);
}

#[test]
fn no_night_and_no_weather_changes_the_pace_of_the_frost() {
    let mut sim = at_night(14);
    let usual = journey(14).route.frost_speed();
    let x = sim.beast.x;
    for kind in Weather::ALL {
        sim.sky.front = Some(Front::new(*kind, x - FRONT_LENGTH, x + FRONT_LENGTH));
        assert!((sim.route.frost_speed() - usual).abs() <= 1, "{kind:?}");
    }
}

#[test]
fn the_dead_are_carried_down_at_night_as_well() {
    let mut sim = at_night(15);
    sim.people[0].gone = Some(Loss::Fell);
    for person in &mut sim.people[1..] {
        person.rest = NIGHT_SLEEP_BELOW - 1;
    }
    run_strolling(&mut sim, 500);
    let lies = sim.war.bodies.iter().any(|body| body.ours() && matches!(body.rest, Rest::Lies) && body.lies_on_back());
    assert!(!lies, "{:?}", sim.war.bodies);
}
