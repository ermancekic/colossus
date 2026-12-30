//! Rules of the Dune Sea: heat and shade, those who lie in it, and what only seems
//! to be there.

use super::{game, newcomers, only_site, put, rich_game, run};
use crate::Sim;
use crate::api::*;
use crate::foes::{Aim, Foe};
use crate::frame::Head;
use crate::people::Act;
use crate::raids::Plan;
use crate::rng::Rng;
use crate::route::{Landmark, Leg, Site};
use crate::sky::Front;
use crate::tales::Tales;
use crate::tuning::*;
use crate::war::Mark;

const NOON: u32 = 1_000;
const MIDNIGHT: u32 = 2_800;

/// A town of ten that has just come into the dunes at noon, with the next ribs so many
/// units ahead and so many of the Dry under them.
fn dunes(ribs: i32, sleepers: u32) -> Sim {
    let mut sim = rich_game();
    newcomers(&mut sim, 4);
    for person in &mut sim.people {
        (person.fed, person.rest) = (FULL, FULL);
    }
    sim.beast.x = 6_000_000;
    sim.route.frost_x = sim.beast.x - 9_000_000;
    sim.route.sites.clear();
    sim.guests.clear();
    sim.route.options.clear();
    (sim.route.before, sim.route.index) = (Some(Biome::Meadow), 3);
    (sim.route.leg.biome, sim.route.leg.start, sim.route.leg.length) = (Biome::Desert, 5_000_000, 90_000_000);
    sim.route.marks = vec![Landmark { sleepers, ..Landmark::new(MarkKind::Ribs, sim.beast.x + ribs * 1_000) }];
    sim.sky.time = NOON;
    // Nothing else happens in there.
    (sim.beast.wish_pause, sim.war.wyrm_leg, sim.war.planned_for) = (u32::MAX, u32::MAX, 3);
    sim.war.plans.clear();
    sim.tales = Tales::new(i32::MAX, &[]);
    run(&mut sim, 1);
    sim
}

fn land(sim: &Sim) -> LandHud {
    sim.hud().land.expect("a number of its own")
}

fn cause(sim: &Sim, cause: LandCause) -> Option<i32> {
    land(sim).causes.iter().find(|reason| reason.cause == cause).map(|reason| reason.change)
}

fn go(sim: &mut Sim, pace: Pace) {
    let _ = sim.apply(&Command::SetPace { pace });
    run(sim, 60);
}

/// Ticks until it is so, with a beast that wants for nothing.
fn until(sim: &mut Sim, happens: impl Fn(&Sim) -> bool) -> u32 {
    (0..3_000)
        .find(|_| {
            (sim.beast.satiety, sim.beast.stamina, sim.beast.anger) = (FULL, FULL, 0);
            let now = happens(sim);
            if !now {
                sim.step();
            }
            now
        })
        .expect("it never happens")
}

fn site_ahead(sim: &mut Sim, ahead: i32) -> u32 {
    sim.route.sites = game().route.sites;
    only_site(sim, SiteKind::Berries, ahead)
}

fn dry(sim: &Sim) -> usize {
    sim.war.foes.iter().filter(|foe| foe.kind == FoeKind::Dry && foe.hostile()).count()
}

// -------------------------------------------------------------- the heat

#[test]
fn the_sun_heats_every_pace_and_the_shade_cools() {
    let mut sim = dunes(20_000, 0);
    for (pace, expected) in [(Pace::Steady, 16), (Pace::Fast, 22), (Pace::Slow, 13), (Pace::Rest, 10)] {
        go(&mut sim, pace);
        assert_eq!(land(&sim).trend, expected, "{pace:?}");
        assert_eq!(cause(&sim, LandCause::Sun), Some(10));
        assert_eq!(sim.frame()[Head::Heat as usize], land(&sim).value);
    }
    let x = sim.beast.x;
    sim.route.marks = vec![Landmark::new(MarkKind::Ribs, x)];
    assert_eq!((land(&sim).trend, cause(&sim, LandCause::Shade)), (-50, Some(-50)));
    sim.route.marks = vec![Landmark::new(MarkKind::Ribs, x + 2 * RIBS_HALF)];
    go(&mut sim, Pace::Steady);
    until(&mut sim, |sim| land(sim).out.is_some());
    assert_eq!((land(&sim).trend, cause(&sim, LandCause::Shade)), (-10, Some(-10)));
}

#[test]
fn the_beast_wants_to_rest_only_where_a_rest_does_it_good() {
    let wants = |ribs: i32, sleepers: u32, time: u32| {
        let mut sim = dunes(ribs, sleepers);
        (sim.sky.time, sim.beast.stamina) = (time, FULL / 2);
        (0..200).filter(|_| matches!(sim.think_of_wish(), Some(Wish::Rest | Wish::Stroll))).count()
    };
    assert!(wants(0, 0, NOON) > 50, "in the shade, and nobody lies there");
    assert_eq!([wants(900, 0, NOON), wants(0, 3, NOON), wants(0, 0, MIDNIGHT)], [0, 0, 0]);
}

#[test]
fn night_sand_and_the_clouds_of_the_frost_keep_the_sun_off() {
    let mut sim = dunes(20_000, 0);
    let cools = |sim: &Sim, why| (land(sim).trend, cause(sim, why)) == (-30, Some(-30));
    sim.sky.time = MIDNIGHT;
    assert!(cools(&sim, LandCause::Night), "{:?}", land(&sim));
    assert!(sim.cold() == DUNES_CHILL && sim.frame()[Head::Cold as usize] == 0);
    sim.sky.time = NOON;
    sim.route.frost_x = sim.beast.x + TAIL - 700 * sim.route.frost_speed();
    assert!(cools(&sim, LandCause::FrostNear), "{:?}", land(&sim));
    sim.route.frost_x = sim.beast.x - 9_000_000;
    let x = sim.beast.x;
    sim.sky.front = Some(Front::new(Weather::Sandstorm, x + 100_000, x + 1_500_000));
    until(&mut sim, |sim| sim.weather_power() == 1_000);
    assert!(cools(&sim, LandCause::Sandstorm), "{:?}", land(&sim));
}

#[test]
fn heat_makes_everything_dearer_and_a_rest_is_only_worth_something_in_the_shade() {
    let mut sim = dunes(20_000, 0);
    let powers = |sim: &Sim| {
        [SkyPower::Strain, SkyPower::Hunger, SkyPower::Garden, SkyPower::Recovery].map(|p| sim.climate().of(p, 1_000))
    };
    assert_eq!(powers(&sim), [1_000, 1_000, 1_000, 400]);
    sim.lands.desert.heat = FULL;
    assert_eq!(powers(&sim), [1_800, 1_500, 0, 400]);
    sim.lands.desert.heat = HEAT_TELLS;
    let x = sim.beast.x;
    sim.route.marks = vec![Landmark::new(MarkKind::Ribs, x)];
    assert_eq!(powers(&sim), [1_000; 4]);
    // The night turns it around: walking is easy, and as long as somebody is on the way to
    // us lying there is worth next to nothing.
    for (sleepers, recovery) in [(0, 1_400), (3, 280)] {
        let mut sim = dunes(900, sleepers);
        sim.sky.time = MIDNIGHT;
        run(&mut sim, 1);
        assert_eq!(powers(&sim), [300, 500, 1_000, recovery]);
    }
}

#[test]
fn what_is_told_about_the_next_shade_comes_true() {
    for (pace, time) in [(Pace::Steady, NOON), (Pace::Fast, NOON), (Pace::Slow, NOON), (Pace::Steady, 2_150)] {
        let mut sim = dunes(900, 0);
        sim.sky.time = time;
        go(&mut sim, pace);
        let shade = land(&sim).shade.unwrap();
        let ticks = until(&mut sim, |sim| land(sim).out.is_some());
        assert!(ticks.abs_diff(shade.ticks) <= 12, "{pace:?} at {time}: {ticks} instead of {}", shade.ticks);
        let value = land(&sim).value;
        assert!((value - shade.value).abs() <= 20, "{pace:?} at {time}: {value} instead of {}", shade.value);
        // And how long until we are out of it.
        let out = land(&sim).out.unwrap();
        let ticks = until(&mut sim, |sim| land(sim).out.is_none());
        assert!(ticks.abs_diff(out) <= 12, "{ticks} instead of {out}");
    }
}

#[test]
fn a_beast_that_is_let_go_in_this_very_tick_does_not_need_for_ever() {
    let mut sim = dunes(900, 0);
    go(&mut sim, Pace::Rest);
    until(&mut sim, |sim| sim.beast.speed == 0);
    let told = land(&sim).shade.unwrap().ticks;
    // The end of an encounter does it after the beast has had its turn.
    sim.beast.pace = Pace::Steady;
    assert_eq!(land(&sim).shade.unwrap().ticks, told);
}

#[test]
fn it_also_comes_true_with_sand_on_the_way_frost_behind_us_and_a_beast_that_lies_down() {
    let told = |sim: &mut Sim, case: &str| {
        go(sim, Pace::Steady);
        let shade = land(sim).shade.unwrap();
        let ticks = until(sim, |sim| land(sim).out.is_some());
        let value = land(sim).value;
        assert!(ticks.abs_diff(shade.ticks) <= 25, "{case}: {ticks} instead of {}", shade.ticks);
        assert!((value - shade.value).abs() <= 40, "{case}: {value} instead of {}", shade.value);
        shade.value
    };
    let quiet = told(&mut dunes(1_300, 0), "sun");
    let mut sim = dunes(1_300, 0);
    let x = sim.beast.x;
    sim.sky.front = Some(Front::new(Weather::Sandstorm, x + 700_000, x + 1_500_000));
    run(&mut sim, 1);
    assert!(told(&mut sim, "sand") < quiet - 200);
    let mut sim = dunes(1_300, 0);
    sim.route.frost_x = sim.beast.x + TAIL - 400 * sim.route.frost_speed();
    let near = told(&mut sim, "frost");
    assert!(near < quiet - 50, "{near} and {quiet}");
}

#[test]
fn the_time_a_beast_lies_there_is_part_of_the_way_to_the_next_shade() {
    // Whether it lies down once more just before the shade hangs by a hair.
    let mut late = 0;
    for ahead in (900..1_500).step_by(50) {
        let mut sim = dunes(ahead, 0);
        sim.lands.desert.heat = HEAT_KEEPS;
        let shade = land(&sim).shade.unwrap();
        let ticks = until(&mut sim, |sim| land(sim).out.is_some());
        assert!(sim.take_events().iter().any(|event| matches!(event, Event::BeastSinks { .. })));
        let wrong = ticks.abs_diff(shade.ticks);
        assert!(wrong < 130, "{ticks} instead of {}", shade.ticks);
        late += u32::from(wrong > 25);
    }
    assert!(late <= 2, "{late} of 12 are wrong");
}

#[test]
fn how_long_until_it_is_cool_and_when_the_dunes_end_comes_true() {
    let mut sim = dunes(0, 0);
    sim.route.leg.length = sim.beast.x + 900_000 - sim.route.leg.start;
    sim.lands.desert.heat = HEAT_WARNS;
    go(&mut sim, Pace::Rest);
    let told = land(&sim).cools.unwrap();
    let ticks = until(&mut sim, |sim| land(sim).value == 0);
    assert!(ticks.abs_diff(told) <= 2 && land(&sim).cools.is_none(), "{ticks} instead of {told}");
    go(&mut sim, Pace::Steady);
    let LandHud { border, cools, .. } = land(&sim);
    let border = border.expect("there is no shade ahead any more");
    assert!(cools.is_none());
    let end = sim.route.leg.end();
    let ticks = until(&mut sim, |sim| sim.beast.x >= end - sim.beast.speed);
    assert!(ticks.abs_diff(border.ticks) <= 12, "{ticks} instead of {}", border.ticks);
    assert!((land(&sim).value - border.value).abs() <= 20, "{} instead of {}", land(&sim).value, border.value);
}

#[test]
fn a_beast_whose_strength_ends_beside_the_mounds_is_told_so_before() {
    // Strength, who lies there, and whether we get through.
    for (stamina, sleepers, passes) in [(60_000, 3, false), (300_000, 3, true), (60_000, 0, false)] {
        let mut sim = dunes(300, sleepers);
        sim.beast.stamina = stamina;
        let told = sim.hud().alerts.iter().any(|alert| alert.code == AlertCode::Trapped);
        assert_eq!(told, !passes && sleepers > 0, "{stamina} beside {sleepers}");
        let through = (0..1_200).any(|_| {
            sim.step();
            sim.beast.motion == BeastMotion::Exhausted || sim.route.marks[0].state == MarkState::Over
        });
        assert!(through && passes == (sim.beast.motion != BeastMotion::Exhausted), "{stamina}");
        assert!(passes || land(&sim).out.is_some(), "it lies there beside them");
    }
}

#[test]
fn the_rest_of_a_worn_out_beast_is_told_whatever_hour_comes() {
    let mut longest = 0;
    for time in (0..DAY_TICKS).step_by(150) {
        for (ribs, sleepers) in [(20_000, 0), (20_000, 6), (0, 0)] {
            let mut sim = dunes(ribs, 0);
            // Far away, so that somebody is about at night.
            sim.route.marks.push(Landmark { sleepers, ..Landmark::new(MarkKind::Ribs, sim.beast.x + 30_000_000) });
            sim.sky.time = time;
            (sim.beast.stamina, sim.beast.speed) = (0, 0);
            run(&mut sim, 1);
            assert_eq!(sim.beast.motion, BeastMotion::Exhausted);
            let told = sim.hud().beast.motion_left;
            let (mut took, mut before) = (0, told);
            while sim.beast.motion == BeastMotion::Exhausted {
                (sim.beast.satiety, sim.beast.anger) = (FULL, 0);
                // They get up, but never set out.
                (sim.lands.desert.heat, sim.lands.desert.dark) = (0, false);
                sim.step();
                took += 1;
                let left = sim.stands_for();
                assert!(left <= before + 1, "at {time}, {took}: {left} after {before}");
                before = left;
            }
            assert!(told.abs_diff(took) <= 3 + took / 50, "at {time}, {ribs} and {sleepers}: {took} instead of {told}");
            longest = longest.max(took);
        }
    }
    assert!(longest > 800, "{longest}");
}

#[test]
fn whoever_is_told_that_the_strength_lasts_gets_to_the_shade() {
    let (mut seen, mut needless) = ([0; 2], 0);
    for ahead in [250, 420, 600] {
        for strength in 1..24 {
            for time in [NOON, 2_050, MIDNIGHT] {
                let mut sim = dunes(ahead, 0);
                (sim.beast.stamina, sim.sky.time, sim.lands.desert.heat) = (strength * 6_000, time, 350_000);
                run(&mut sim, 1);
                let shade = land(&sim).shade.unwrap();
                let gets_there = |rests: u32| {
                    let mut sim = sim.clone();
                    sim.beast.satiety = FULL;
                    let _ = sim.apply(&Command::SetPace { pace: if rests > 0 { Pace::Rest } else { Pace::Steady } });
                    let mut left = rests;
                    // The heat may be too much for it as well, but that is over soon.
                    let drops = |sim: &Sim| sim.beast.motion == BeastMotion::Exhausted && !sim.lands.desert.lies;
                    while land(&sim).out.is_none() && !drops(&sim) {
                        if left == 1 {
                            let _ = sim.apply(&WALK);
                        }
                        left = left.saturating_sub(1);
                        sim.step();
                    }
                    !drops(&sim)
                };
                let case = format!("{ahead} units with {strength} at {time}: {shade:?}");
                seen[usize::from(shade.rest > 0)] += 1;
                assert!(gets_there(shade.rest), "{case}");
                // Nobody is sent to a rest without need.
                needless += u32::from(shade.rest > 60 && gets_there(0));
            }
        }
    }
    assert!(seen[0] > 40 && seen[1] > 40 && needless == 0, "{seen:?}, {needless} for nothing");
}

#[test]
fn whoever_works_in_the_heat_drops_and_nobody_climbs_down_any_more() {
    let mut sim = dunes(20_000, 0);
    let site = site_ahead(&mut sim, 400);
    sim.apply(&Command::MarkSite { site, on: true }).unwrap();
    until(&mut sim, |sim| sim.people.iter().any(|person| person.doing == Doing::Gather));
    let fainted = |event: &Event| match event {
        Event::Fainted { resident, .. } => Some(*resident),
        _ => None,
    };
    let below: Vec<u32> = sim.people.iter().filter(|p| p.place == Place::Ground).map(|person| person.id).collect();
    sim.lands.desert.heat = HEAT_FELLS;
    let first = (0..200).find_map(|_| {
        sim.lands.desert.heat = HEAT_FELLS;
        run(&mut sim, 1).iter().find_map(fainted)
    });
    let first = first.expect("somebody drops");
    let person = sim.person(first).unwrap();
    assert!(person.lies() && person.life <= FAINT_LEAVES + 1_000 && person.carry.is_none(), "{person:?}");
    assert!(below.contains(&first) || sim.people.iter().all(|person| person.place != Place::Ground));
    sim.lands.desert.heat = HEAT_KEEPS;
    assert_eq!(sim.site(site).and_then(|site| site.hindrance), Some(Hindrance::Heat));
}

#[test]
fn two_of_us_carry_whoever_drops_up_here_to_bed() {
    let mut sim = dunes(20_000, 0);
    let id = sim.people[0].id;
    for (turn, person) in sim.people.iter_mut().enumerate() {
        (person.place, person.level, person.x) = (Place::Back, 0, 20_000 * turn as i32 - 90_000);
        (person.job, person.act) = (None, Act::Stand { left: 900 });
    }
    sim.faint(id, FAINT_LEAVES);
    let mut carried = 0;
    let ticks = until(&mut sim, |sim| sim.person(id).unwrap().place == Place::Inside);
    assert!(ticks > DOWN_TICKS as u32);
    // The same once more, now with an eye on those who come.
    let person = sim.people.iter_mut().find(|person| person.id == id).unwrap();
    (person.place, person.x, person.life) = (Place::Back, 100_000, FULL);
    sim.faint(id, FAINT_LEAVES);
    for _ in 0..ticks + 200 {
        let before = sim.person(id).unwrap().x;
        run(&mut sim, 1);
        let person = sim.person(id).unwrap();
        let hands = sim.people.iter().filter(|other| matches!(other.act, Act::Carry { who, .. } if who == id)).count();
        assert!(hands == 0 || hands == 2, "{hands}");
        carried += u32::from(person.doing == Doing::Down && person.x != before && hands == 2);
    }
    assert!(carried > 10, "carried for {carried} ticks");
    assert_eq!(sim.person(id).unwrap().place, Place::Inside);
    assert!(sim.people.iter().all(|person| !matches!(person.act, Act::Carry { .. })));
}

#[test]
fn whoever_has_no_bed_is_not_carried_around_for_ever() {
    let mut sim = dunes(20_000, 0);
    sim.town.buildings.retain(|building| spec_of(building.kind).beds == 0);
    let id = sim.people[0].id;
    for (turn, person) in sim.people.iter_mut().enumerate() {
        (person.place, person.level, person.x) = (Place::Back, 0, 20_000 * turn as i32 - 90_000);
        (person.job, person.home, person.act) = (None, None, Act::Stand { left: 900 });
    }
    sim.faint(id, FAINT_LEAVES);
    let carries = |sim: &Sim| sim.people.iter().any(|person| matches!(person.act, Act::Carry { .. }));
    until(&mut sim, carries);
    until(&mut sim, |sim| !carries(sim));
    let lies = |sim: &Sim| matches!(sim.person(id).unwrap().act, Act::Recover { at: None, .. });
    assert!(lies(&sim), "{:?}", sim.person(id).unwrap().act);
    for _ in 0..200 {
        run(&mut sim, 1);
        assert!(!lies(&sim) || !carries(&sim), "they have put them down already");
    }
}

#[test]
fn at_the_limit_the_beast_lies_down_and_no_command_helps() {
    let mut sim = dunes(20_000, 0);
    sim.lands.desert.heat = FULL - 5_000;
    let mut events = Vec::new();
    until(&mut sim, |sim| sim.lands.desert.lies);
    events.extend(sim.take_events());
    assert!(events.iter().any(|event| matches!(event, Event::BeastSinks { ticks: 95..=101 })), "{events:?}");
    let hud = land(&sim);
    assert_eq!((hud.awake, hud.limit, sim.hud().beast.motion), (true, 850, BeastMotion::Exhausted));
    assert!(sim.hud().beast.motion_left.abs_diff(100) <= 2);
    // Neither food nor a scratch brings it up any sooner.
    let _ = sim.apply(&Command::Feed);
    let _ = sim.apply(&Command::Pet);
    assert_eq!(sim.apply(&Command::Roar), Err(Reject::BeastUnwilling));
    run(&mut sim, 90);
    assert_eq!(sim.beast.motion, BeastMotion::Exhausted);
    run(&mut sim, 15);
    assert_eq!(sim.beast.motion, BeastMotion::Walking);
    assert!((850..=870).contains(&land(&sim).value));
    // That is what those before us did, and the record knows it.
    assert!(sim.lands.desert.sunk);
}

#[test]
fn lying_down_in_the_sun_is_neither_a_loop_nor_the_end() {
    // As hot as it gets, on the longest way through the sun, and nobody helps.
    for (stamina, satiety, lead) in [(FULL, FULL, 900), (60, 300, 900), (200, 300, 1_200), (0, 300, 1_800)] {
        let mut sim = dunes(780, 0);
        (sim.route.leg.steep, sim.lands.desert.heat) = (150, FULL);
        (sim.beast.stamina, sim.beast.satiety) = (stamina.min(1_000) * 1_000, satiety.min(1_000) * 1_000);
        sim.route.frost_x = sim.beast.x + TAIL - lead * sim.route.frost_speed();
        let (mut sinks, mut walked) = (0, 0);
        let arrives = (0..3_000).find(|_| {
            for person in &mut sim.people {
                person.fed = FULL;
            }
            sinks += run(&mut sim, 1).iter().filter(|event| matches!(event, Event::BeastSinks { .. })).count();
            walked += i32::from(sim.beast.speed > 0);
            land(&sim).out.is_some()
        });
        let case = format!("strength {stamina}, fed {satiety}, frost {lead}");
        assert!(arrives.is_some(), "{case}: still {} units away", (sim.route.marks[0].x - sim.beast.x) / 1_000);
        assert!((1..=6).contains(&sinks), "{case}: it lies down {sinks} times");
        assert!(sim.route.frost_distance(sim.beast.x) > 0 && sim.beast.health > FULL / 2, "{case}: {:?}", sim.beast);
    }
}

#[test]
fn haste_costs_less_heat_and_time_for_a_little_more_strength() {
    let crossed = |pace: Pace| {
        let mut sim = dunes(20_000, 0);
        go(&mut sim, pace);
        (sim.lands.desert.heat, sim.beast.stamina, sim.beast.satiety) = (0, FULL, FULL);
        let end = sim.beast.x + 500_000;
        while sim.beast.x < end {
            sim.step();
        }
        (land(&sim).value, 1_000 - sim.hud().beast.stamina)
    };
    let ((steady, walk), (fast, run)) = (crossed(Pace::Steady), crossed(Pace::Fast));
    let told = format!("heat {steady} and {fast}, strength {walk} and {run}");
    assert!(fast * 10 < steady * 9 && run > walk && run < walk * 2, "{told}");
}

#[test]
fn only_a_strong_beast_runs_easily_and_the_time_it_can_is_told() {
    for (stamina, longest) in [(950_000, 1_000), (450_000, 250)] {
        let mut sim = dunes(20_000, 0);
        go(&mut sim, Pace::Fast);
        (sim.beast.stamina, sim.lands.desert.heat) = (stamina, 0);
        let told = sim.hud().beast.haste;
        let mut took = 0;
        while sim.beast.stamina > HURT_TIRED_BELOW {
            // Heat makes every step harder, and that is told by its own number.
            (sim.beast.satiety, sim.beast.anger, sim.lands.desert.heat) = (FULL, 0, 0);
            sim.step();
            took += 1;
        }
        assert!(told.abs_diff(took) <= 5 + took / 50 && took < longest, "with {stamina}: {took} instead of {told}");
    }
}

#[test]
fn nobody_learns_the_way_through_the_dunes_in_vain() {
    // Without a halt and without haste, on the first way through, whenever in the morning:
    // somebody drops, and the sky takes nothing from the sun.
    let mut ways = 0;
    for (turn, mut sim) in (0..30).filter_map(way_there).enumerate() {
        let leg = sim.route.newest_leg().0;
        let storms = sim.sky.front.is_some_and(|front| front.kind == Weather::Sandstorm);
        assert!(!storms, "the first dunes lie in the sun");
        sim.sky.time = turn as u32 * 20;
        sim.war.wyrm_leg = u32::MAX;
        sim.tales = Tales::new(i32::MAX, &[]);
        sim.route.frost_x = sim.beast.x - 9_000_000;
        let (mut hottest, mut dropped) = (0, 0);
        while sim.beast.x < leg.end() - 10_000 {
            (sim.beast.satiety, sim.beast.stamina, sim.beast.anger) = (FULL, FULL, 0);
            (sim.beast.wish, sim.beast.wish_pause) = (None, u32::MAX);
            sim.war.plans.clear();
            let events = run(&mut sim, 1);
            dropped += events.iter().filter(|event| matches!(event, Event::Fainted { .. })).count();
            hottest = hottest.max(sim.lands.desert.heat);
        }
        assert!(hottest > HEAT_FELLS && dropped > 0, "{turn}: {hottest}, {dropped} dropped on {leg:?}");
        ways += 1;
    }
    assert!(ways > 12, "{ways}");
}

#[test]
fn nobody_is_lost_on_the_ground_in_heat_or_sand() {
    let (mut fainted, mut home) = (0, 0);
    for step in 0..40 {
        let mut sim = dunes(20_000, 0);
        let sand = step % 2 == 0;
        let x = sim.beast.x + step * 25_000;
        if sand {
            sim.sky.front = Some(Front::new(Weather::Sandstorm, x, x + FRONT_LENGTH));
        } else {
            sim.lands.desert.heat = HEAT_WARNS + step * 5_000;
        }
        let site = site_ahead(&mut sim, 420);
        sim.apply(&Command::MarkSite { site, on: true }).unwrap();
        for _ in 0..600 {
            (sim.beast.satiety, sim.beast.stamina, sim.beast.anger) = (FULL, FULL, 0);
            sim.lands.desert.heat = sim.lands.desert.heat.min(FULL - 20_000);
            for event in run(&mut sim, 1) {
                assert!(!matches!(event, Event::PersonLost { .. }), "{step}: {event:?}");
                fainted += u32::from(matches!(event, Event::Fainted { .. }));
                home += u32::from(matches!(event, Event::Delivered { .. }));
            }
        }
        assert!(sim.people.iter().all(crate::people::Resident::on_back), "{step}: somebody is still down there");
        assert!(sim.people.iter().all(|person| person.life >= FAINT_LEAVES.min(SAND_LEAVES)), "{step}");
    }
    assert!(fainted > 5 && home > 20, "{fainted} faint, {home} come home with something");
}

#[test]
fn travellers_who_run_through_the_sand_come_up_worn() {
    let life = |storm: bool| {
        let mut sim = dunes(20_000, 0);
        sim.people.truncate(3);
        let site = {
            sim.route.sites = game().route.sites;
            only_site(&mut sim, SiteKind::Travellers, 400)
        };
        sim.pitch_camps();
        let x = sim.beast.x;
        if storm {
            sim.sky.front = Some(Front::new(Weather::Sandstorm, x - 2_000_000, x + 2_000_000));
        }
        let before = sim.people.len();
        sim.apply(&Command::MarkSite { site, on: true }).unwrap();
        until(&mut sim, |sim| sim.people.len() > before);
        sim.people[before].life
    };
    let (sun, sand) = (life(false), life(true));
    assert!(sun == FULL && (FULL - SAND_WEARS..FULL - 10_000).contains(&sand), "{sun} and {sand}");
}

#[test]
fn a_sandstorm_leaves_a_wreck_on_the_road() {
    let mut sim = dunes(20_000, 0);
    sim.route.sites = game().route.sites;
    only_site(&mut sim, SiteKind::Rock, 5_000);
    let x = sim.beast.x;
    sim.sky.front = Some(Front::new(Weather::Sandstorm, x - 1_100_000, x + 100_000));
    let mut bared = None;
    until(&mut sim, |sim| sim.sky.front.is_none());
    for event in sim.take_events() {
        if let Event::StormBares { site } = event {
            bared = Some(site);
        }
    }
    let site = sim.site(bared.expect("something lies there")).unwrap();
    assert_eq!((site.kind, site.amount, site.mirage), (SiteKind::Grove, WRECK_WOOD, false));
    assert!((READY_AHEAD * 6 / 10..=SIGHT).contains(&(site.ahead * 1_000)), "{site:?}");
    assert_eq!(site.chance, Chance::Coming, "there is time to send for it");
}

// ------------------------------------------------------------ the shade

/// The first way into the dunes in this world, right behind the signpost.
fn way_there(seed: u32) -> Option<Sim> {
    let mut sim = Sim::new(&NewGame { seed: format!("dunes {seed}"), beast_name: String::new(), known: vec![] });
    while !sim.route.last_leg() {
        let desert = sim.route.options.iter().position(|leg| leg.biome == Biome::Desert);
        assert!(desert.is_none() || sim.route.index > 0, "there is no wood in there to build with");
        sim.route.choice = Some(desert.unwrap_or(0) as u8);
        sim.beast.x = sim.route.leg.end() - if desert.is_some() { FORK_LOCK } else { 1_000 };
        sim.step();
        if desert.is_some() {
            return Some(sim);
        }
        sim.step();
    }
    None
}

#[test]
fn three_ribs_lie_on_the_way_and_one_of_them_is_free_but_never_the_middle() {
    let mut free = [0; 3];
    let mut without = 0;
    for sim in (0..60).filter_map(way_there) {
        let leg = sim.route.newest_leg().0;
        let ribs: Vec<Landmark> = sim.route.marks.iter().copied().filter(|mark| mark.x > leg.start).collect();
        let [first, middle, last] = ribs[..] else { panic!("{ribs:?}") };
        for (one, other) in [(leg.start, first.x - RIBS_HALF), (first.x + RIBS_HALF, middle.x - RIBS_HALF)] {
            assert!((190_000..=660_000).contains(&(other - one)), "{ribs:?}");
        }
        let groups = [first, middle, last].map(|mark| mark.sleepers);
        let empty = groups.iter().position(|group| *group == 0).unwrap();
        free[empty] += 1;
        let taken: Vec<u32> = groups.into_iter().filter(|group| *group > 0).collect();
        assert!(taken.len() == 2 && taken[0] < taken[1], "each group is larger than the one before: {groups:?}");
        let mirages = sim.route.sites.iter().filter(|site| site.mirage).count() as i32;
        assert!(mirages <= MIRAGES.1, "{mirages}");
        without += u32::from(mirages < MIRAGES.0);
    }
    assert!(without <= 3, "only where the road is too full for one: {without}");
    assert!(free[0] > 5 && free[1] == 0 && free[2] > 5, "{free:?}");
}

#[test]
fn whatever_asks_for_an_answer_stands_in_the_sun_and_well_within_the_dunes() {
    let mut found = 0;
    for sim in (0..12).filter_map(way_there) {
        let leg = sim.route.newest_leg().0;
        for x in (leg.start..leg.end()).step_by(50_000) {
            let Some(spot) = sim.route.room_for_tale(x, 0) else { continue };
            assert!(spot - leg.start >= 200_000 && leg.end() - spot >= 200_000, "{spot} in {leg:?}");
            assert!(sim.route.marks.iter().all(|mark| (mark.x - spot).abs() > RIBS_HALF), "{spot} in the shade");
            found += 1;
        }
    }
    assert!(found > 100, "{found}");
}

#[test]
fn who_lies_there_is_known_from_close_by_or_from_the_lookout() {
    let mut sim = dunes(900, 3);
    let told = |sim: &Sim| (land(sim).shade.unwrap().sleepers, sim.hud().route.marks[0].sleepers);
    assert_eq!(told(&sim), (None, None));
    let lookout = put(&mut sim, BuildingKind::Lookout, 16, 0);
    sim.apply(&Command::SetWorkers { building: lookout, count: 1 }).unwrap();
    run(&mut sim, 100);
    assert_eq!(told(&sim), (Some(3), Some(3)));
    sim.apply(&Command::Demolish { building: lookout }).unwrap();
    until(&mut sim, |sim| sim.route.marks[0].x - sim.beast.x <= MOUNDS_KNOWN);
    assert_eq!(told(&sim), (Some(3), Some(3)));
}

#[test]
fn the_dry_get_up_where_we_rest_drink_and_turn_to_dust_in_the_light() {
    let mut sim = dunes(200, 3);
    until(&mut sim, |sim| sim.beast.x >= sim.route.marks[0].x - 20_000);
    assert_eq!((dry(&sim), sim.war.foes.len()), (0, 3), "whoever walks through wakes nobody");
    go(&mut sim, Pace::Rest);
    let events = run(&mut sim, 30);
    assert!(events.contains(&Event::DryRise { count: 3 }), "{events:?}");
    assert_eq!((dry(&sim), sim.route.marks[0].state), (3, MarkState::Active));
    let food = sim.stores.get(Good::Food);
    until(&mut sim, |sim| sim.war.foes.iter().any(|foe| foe.look == 1));
    assert!(food - sim.stores.get(Good::Food) >= DRY_THIRST);
    // In the shade nothing happens to them.
    assert_eq!(dry(&sim), 3);
    sim.take_events();
    sim.apply(&Command::SetPace { pace: Pace::Fast }).unwrap();
    let ticks = until(&mut sim, |sim| dry(sim) == 0);
    let events = run(&mut sim, 20);
    assert!(ticks < 400 && sim.war.foes.is_empty() && sim.war.raid.is_none(), "{ticks}");
    assert!(events.iter().any(|event| matches!(event, Event::DryCrumbles { .. })), "{events:?}");
}

#[test]
fn whoever_walks_by_wakes_nobody_from_the_first_sight_to_the_last() {
    let mut sim = dunes(1_300, 9);
    // Nobody lies down on the way.
    sim.lands.desert.quenched = true;
    let ribs = sim.route.marks[0].x;
    let lying = |sim: &Sim| sim.war.foes.iter().filter(|foe| foe.lies_in_the_sand()).count();
    until(&mut sim, |sim| lying(sim) > 0);
    until(&mut sim, |sim| {
        let past = sim.beast.x - ribs;
        assert!(past > DRY_LIES || lying(sim) == 9, "{} left at {past}", lying(sim));
        past > FOE_GONE + RIBS_HALF
    });
    assert!(sim.war.foes.is_empty());
    assert!(!sim.take_events().iter().any(|event| matches!(event, Event::DryRise { .. })));
}

#[test]
fn a_stomp_on_the_mounds_kills_and_wakes_the_rest() {
    let mut sim = dunes(200, 6);
    until(&mut sim, |sim| sim.beast.x >= sim.route.marks[0].x - 60_000);
    let under = sim.hud().war.blows.under_hooves as usize;
    assert!(under > 0 && under < 6 && sim.hud().war.here.is_empty(), "{under}");
    sim.apply(&Command::Stomp).unwrap();
    run(&mut sim, STOMP_RISE.cast_unsigned() + 2);
    assert_eq!(dry(&sim), 6 - under);
}

#[test]
fn a_place_beside_the_mounds_says_who_gets_up_and_so_it_is() {
    let told = |sim: &Sim| sim.hud().route.sites[0].wakes;
    let mut woken = 0;
    for beside in (-300..=300).step_by(60) {
        let mut sim = dunes(540, 4);
        let site = site_ahead(&mut sim, 540 + beside);
        let wakes = told(&sim).expect("close enough to tell");
        assert_eq!(sim.site(site).unwrap().wakes, Some(wakes));
        sim.apply(&Command::MarkSite { site, on: true }).unwrap();
        let mut up = 0;
        while sim.route.marks[0].x > sim.beast.x - 200_000 {
            sim.beast.stamina = FULL;
            for event in run(&mut sim, 1) {
                up += if let Event::DryRise { count } = event { count } else { 0 };
            }
        }
        assert_eq!(up, wakes, "{beside} from the middle");
        woken += u32::from(up > 0);
    }
    assert!((3..9).contains(&woken), "{woken} of 11 places");
    // From further away nobody can tell, unless there is no shade near it at all.
    let mut sim = dunes(850, 4);
    site_ahead(&mut sim, 850);
    assert_eq!(told(&sim), None);
    site_ahead(&mut sim, 400);
    assert_eq!(told(&sim), Some(0));
}

#[test]
fn the_edge_of_the_light_gets_everybody_where_they_stand() {
    // One at the head and one at the tail, who have nothing to do but stand there, and
    // one in the middle who has drunk.
    let mut sim = dunes(0, 0);
    go(&mut sim, Pace::Rest);
    for (x, look) in [(100_000, 0), (-100_000, 0), (0, 1)] {
        let id = sim.war.next_id();
        let foe =
            Foe { place: Place::Back, x, aim: Aim::Kill, frozen: 9_999, look, ..Foe::new(id, FoeKind::Dry, 0, x, 0) };
        sim.war.foes.push(foe);
    }
    sim.route.marks[0].x = sim.beast.x;
    assert_eq!(run(&mut sim, 60).iter().filter(|event| matches!(event, Event::DryCrumbles { .. })).count(), 0);
    let _ = sim.apply(&Command::SetPace { pace: Pace::Steady });
    let mut dust = Vec::new();
    let ticks = until(&mut sim, |sim| dry(sim) == 0);
    for event in sim.take_events() {
        if let Event::DryCrumbles { x } = event {
            dust.push(x);
        }
    }
    assert_eq!(dust, [100_000, -100_000, 0], "from the head to the tail, and whoever has drunk last");
    // Between the first two the beast has walked on by its own length.
    assert!((150..400).contains(&ticks), "{ticks}");
}

#[test]
fn by_day_they_do_not_leave_the_shade_and_lie_down_again() {
    let mut sim = dunes(500, 3);
    // Somebody digs beside them, far ahead of the beast.
    let ribs = sim.route.marks[0].x;
    until(&mut sim, |sim| sim.war.foes.len() == 3);
    let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
    run(&mut sim, 60);
    let ahead = (ribs + RIBS_HALF - sim.beast.x) / 1_000;
    let site = site_ahead(&mut sim, ahead);
    let digger = &mut sim.people[0];
    (digger.place, digger.x, digger.doing) = (Place::Ground, ribs + RIBS_HALF, Doing::Gather);
    digger.act = Act::Gather { site, left: 30 };
    let events = run(&mut sim, 2);
    assert!(events.iter().any(|event| matches!(event, Event::DryRise { count: 3 })) && dry(&sim) == 3, "{events:?}");
    for _ in 0..400 {
        sim.step();
        for foe in &sim.war.foes {
            assert!((foe.x - ribs).abs() <= RIBS_HALF && foe.act != FoeAct::Crumble, "{foe:?}");
        }
    }
    assert_eq!((dry(&sim), sim.route.marks[0].sleepers, sim.war.foes.len()), (0, 3, 3), "asleep again");
    assert!(sim.war.raid.is_none());
    // And they get up again.
    let _ = sim.apply(&Command::SetPace { pace: Pace::Steady });
    until(&mut sim, |sim| sim.beast.x >= ribs);
    go(&mut sim, Pace::Rest);
    until(&mut sim, |sim| dry(sim) == 3);
}

#[test]
fn how_long_we_can_stand_beside_them_is_told_and_comes_true() {
    let mut sim = dunes(200, 3);
    until(&mut sim, |sim| sim.beast.x >= sim.route.marks[0].x - 60_000);
    assert_eq!(land(&sim).stirs, None, "nobody stands");
    let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
    until(&mut sim, |sim| land(sim).stirs.is_some());
    let told = land(&sim).stirs.unwrap();
    let ticks = until(&mut sim, |sim| dry(sim) > 0);
    assert!(told >= 40 && ticks.abs_diff(told) <= 1, "{ticks} instead of {told}");
    assert_eq!(land(&sim).stirs, None);
}

#[test]
fn nobody_gets_hold_of_a_beast_that_walks() {
    for (pace, boards) in [(Pace::Steady, false), (Pace::Slow, true)] {
        let mut sim = dunes(300, 5);
        sim.sky.time = MIDNIGHT - 400;
        go(&mut sim, pace);
        until(&mut sim, |sim| dry(sim) > 0);
        let boarded = (0..500).any(|_| {
            (sim.beast.stamina, sim.beast.satiety) = (FULL, FULL);
            sim.step();
            sim.war.foes.iter().any(|foe| foe.place != Place::Ground)
        });
        assert_eq!(boarded, boards, "{pace:?}");
        if !boards {
            assert!(sim.war.raid.is_none() && dry(&sim) == 0, "they have lost us");
        }
    }
}

/// Two ribs with somebody under them, four units of time before it is dark.
fn dusk(first: i32, second: i32) -> Sim {
    let mut sim = dunes(first, 5);
    sim.route.marks.push(Landmark { sleepers: 3, ..Landmark::new(MarkKind::Ribs, sim.beast.x + second * 1_000) });
    sim.sky.time = DAY_TICKS - DAY[3] - 100;
    sim
}

#[test]
fn the_night_wakes_whoever_is_left_on_this_leg_in_growing_groups() {
    // One group lies behind us, the other far ahead, and we rest in the sun.
    let mut sim = dusk(2_400, -700);
    let events = run(&mut sim, 10);
    let told = events.iter().find_map(|event| match event {
        Event::NightRaises { count, ticks } => Some((*count, *ticks)),
        _ => None,
    });
    let (count, ticks) = told.expect("the night is announced");
    assert_eq!(count, 8);
    assert!(land(&sim).light.unwrap().abs_diff(ticks) <= 10);
    assert_eq!(land(&sim).tonight, 8);
    let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
    let (mut groups, mut swept, mut boarded) = (Vec::new(), None, 0);
    for tick in 0..ticks + 60 {
        (sim.beast.satiety, sim.beast.stamina, sim.beast.anger) = (FULL, FULL, 0);
        for person in &mut sim.people {
            (person.life, person.fed) = (FULL, FULL);
        }
        for event in run(&mut sim, 1) {
            match event {
                Event::DryRise { count } => groups.push(count),
                Event::LightSweeps { count } => swept = Some((tick, count)),
                Event::DryCrumbles { .. } => panic!("the morning speaks for all of them"),
                _ => {}
            }
        }
        boarded = boarded.max(sim.war.aboard().count());
        assert!(swept.is_some() || sim.war.foes.iter().all(|foe| foe.act != FoeAct::Crumble));
    }
    assert_eq!(groups, [3, 5], "each group is larger than the one before");
    assert!(boarded >= 3, "whoever rests has visitors");
    // The morning comes when it was told, and nobody is left.
    let (tick, _) = swept.expect("the first light");
    assert!((tick + 10).abs_diff(ticks) <= 15, "{tick} instead of {ticks}");
    assert!(sim.war.foes.is_empty() && sim.war.raid.is_none());
    assert_eq!((land(&sim).tonight, land(&sim).light), (0, Some(0)));
    assert!(sim.route.marks.iter().all(|mark| mark.sleepers == 0), "from now on every shade is free");
}

#[test]
fn the_first_light_spares_neither_the_shade_nor_those_who_have_drunk() {
    let mut sim = dunes(0, 0);
    (sim.sky.time, sim.lands.desert.dark) = (DAY_TICKS - 110, true);
    let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
    for (place, x, look) in [(Place::Back, 100_000, 1), (Place::Back, -100_000, 0), (Place::Ground, 0, 1)] {
        let id = sim.war.next_id();
        let x = if place == Place::Ground { sim.beast.x - 300_000 } else { x };
        sim.war.foes.push(Foe { place, look, frozen: 999, ..Foe::new(id, FoeKind::Dry, 0, x, 0) });
    }
    sim.route.marks = vec![Landmark::new(MarkKind::Ribs, sim.beast.x)];
    until(&mut sim, |sim| sim.frame()[Head::Dawn as usize] != 0);
    assert!(sim.take_events().contains(&Event::LightSweeps { count: 3 }));
    assert!(sim.frame()[Head::Dawn as usize] > sim.beast.x);
    let mut order = Vec::new();
    for _ in 0..DAWN_LASTS {
        sim.step();
        let falls = sim.war.foes.iter().filter(|foe| foe.act == FoeAct::Crumble);
        order.extend(falls.map(|foe| foe.id).filter(|id| !order.contains(id)).collect::<Vec<u32>>());
    }
    assert!(order.is_sorted() && order.len() == 3, "from ahead to behind: {order:?}");
    run(&mut sim, DRY_CRUMBLES);
    assert_eq!((sim.war.foes.len(), sim.frame()[Head::Dawn as usize]), (0, 0));
}

#[test]
fn a_cleared_leg_has_a_quiet_night_and_only_then_somebody_tells_a_story() {
    let mut sim = dusk(2_400, -700);
    sim.sky.time += 100;
    let circle = |sim: &Sim| sim.hud().sky.circle.is_some();
    run(&mut sim, 1);
    assert!(!circle(&sim) && land(&sim).tonight == 8);
    for mark in &mut sim.route.marks {
        mark.sleepers = 0;
    }
    assert!(circle(&sim) && land(&sim).tonight == 0);
    go(&mut sim, Pace::Rest);
    assert!(!run(&mut sim, 700).iter().any(|event| matches!(event, Event::DryRise { .. })));
}

#[test]
fn nobody_is_told_of_a_quiet_night_while_they_wait_for_the_clan_to_leave() {
    let mut sim = dusk(2_400, -700);
    sim.sky.time += 100;
    sim.announce(vec![FoeCount { kind: FoeKind::Archer, count: 2 }], false);
    run(&mut sim, 1);
    assert!(!sim.lands.desert.dark && land(&sim).tonight == 8);
}

#[test]
fn the_dry_and_the_clan_never_come_together() {
    // With axes on the way nobody gets up, however long we stand there.
    let mut sim = dunes(0, 4);
    run(&mut sim, 1);
    sim.announce(vec![FoeCount { kind: FoeKind::Archer, count: 2 }], false);
    go(&mut sim, Pace::Rest);
    run(&mut sim, 60);
    assert_eq!((dry(&sim), land(&sim).stirs), (0, None));
    // And while they are up no attack begins.
    let mut sim = dunes(0, 4);
    go(&mut sim, Pace::Rest);
    until(&mut sim, |sim| dry(sim) > 0);
    sim.war.quiet = 9_999;
    assert!(!sim.at_peace());
}

#[test]
fn at_night_the_clan_keeps_to_its_fires_until_it_is_light() {
    let mut sim = dunes(20_000, 0);
    sim.sky.time = MIDNIGHT;
    let plan = Plan { x: sim.beast.x, danger: 20, wyrm: false, scout: false };
    sim.war.plans = vec![plan];
    let morning = (0..1_000).find(|_| {
        (sim.war.quiet, sim.beast.stamina) = (PEACE_LATE + PEACE, FULL);
        run(&mut sim, 1);
        sim.war.coming.is_some()
    });
    let morning = morning.expect("they come as soon as they can");
    assert!(sim.night() < DRY_DARK && morning > 100, "{} after {morning} ticks", sim.night());
}

#[test]
fn before_the_gate_the_cart_leads_by_day_and_the_dry_come_at_night() {
    for (time, dark) in [(NOON, false), (MIDNIGHT, true)] {
        let mut sim = dunes(20_000, 0);
        (sim.route.index, sim.war.planned_for, sim.sky.time) = (LEGS - 1, LEGS - 1, time);
        sim.war.last_lead = Some(FoeKind::Cart);
        sim.war.quiet = 9_999;
        run(&mut sim, 2);
        sim.war.quiet = 9_999;
        sim.war.plans = vec![Plan { x: 0, danger: 60, wyrm: false, scout: false }];
        run(&mut sim, 1);
        let cart = sim.war.coming.as_ref().is_some_and(|raid| raid.foes.iter().any(|foes| foes.kind == FoeKind::Cart));
        assert_eq!((cart, dry(&sim) >= DRY_GATE.0 as usize), (!dark, dark));
    }
}

#[test]
fn whoever_has_slept_in_the_shade_may_walk_through_the_night() {
    for (ribs, sleepless) in [(0, 0), (20_000, 1)] {
        let mut sim = dunes(ribs, 0);
        go(&mut sim, Pace::Rest);
        run(&mut sim, BEAST_SLEEPS + 60);
        go(&mut sim, Pace::Steady);
        sim.sky.time = MIDNIGHT;
        assert_eq!(sim.hud().sky.sleeps == 0, sleepless == 0);
        until(&mut sim, |sim| sim.sky.time < 10);
        assert_eq!(sim.sky.sleepless, sleepless);
    }
}

#[test]
fn whoever_has_climbed_up_comes_along_over_the_border_and_ends_there() {
    let mut sim = dunes(0, 4);
    go(&mut sim, Pace::Rest);
    until(&mut sim, |sim| sim.war.aboard().count() > 0);
    (sim.route.before, sim.route.leg.biome) = (Some(Biome::Desert), Biome::Highland);
    (sim.route.leg.start, sim.lands.desert.heat) = (sim.beast.x, 0);
    sim.route.index += 1;
    sim.war.planned_for = sim.route.index;
    let _ = sim.apply(&Command::SetPace { pace: Pace::Steady });
    run(&mut sim, 2);
    assert!(dry(&sim) > 0 && sim.hud().land.is_some());
    until(&mut sim, |sim| dry(sim) == 0);
    run(&mut sim, 20);
    assert!(sim.war.raid.is_none() && sim.war.foes.is_empty());
}

#[test]
fn arrows_find_us_half_as_often_between_the_ribs_and_never_in_the_sand() {
    let hits = |ribs: i32, storm: bool| {
        let mut sim = dunes(ribs, 0);
        let x = sim.beast.x;
        if storm {
            sim.sky.front = Some(Front::new(Weather::Sandstorm, x - 2_000_000, x + 2_000_000));
            run(&mut sim, 2);
        }
        let _ = sim.apply(&Command::SetPace { pace: Pace::Rest });
        run(&mut sim, 60);
        let (target, from) = (sim.people[0].id, sim.beast.x - 200_000);
        let person = sim.people[0];
        let goal = person.world(sim.beast.x);
        let straight = (0..2_000).filter(|_| {
            sim.war.shots.clear();
            sim.loose(ShotKind::Arrow, from, 14_000, Mark::Person(target), 1);
            let shot = sim.war.shots[0];
            (shot.x + shot.vx * shot.left.cast_signed() - goal).abs() < 21_000
        });
        straight.count()
    };
    let (sun, shade, sand) = (hits(20_000, false), hits(0, false), hits(20_000, true));
    assert!(sand == 0 && (shade * 2).abs_diff(sun) < sun / 6, "{sun}, {shade} and {sand}");
}

#[test]
fn the_frost_goes_around_the_dunes_as_the_fork_has_told() {
    let mut told = 0;
    for mut sim in (0..12).filter_map(way_there) {
        let gain = sim.catch_of(&sim.route.newest_leg().0).unwrap().gain;
        sim.beast.x = sim.route.leg.end() - 1_000;
        sim.route.frost_x = sim.beast.x - 2_000_000;
        let before = sim.route.lead(sim.beast.x).cast_signed();
        let events = run(&mut sim, 60);
        let Some(ticks) = events.iter().find_map(|event| match event {
            Event::FrostGoesAround { ticks } => Some(*ticks),
            _ => None,
        }) else {
            panic!("{events:?}")
        };
        assert!(ticks.abs_diff(gain) <= 5, "{ticks} instead of {gain}");
        run(&mut sim, 60);
        assert!(sim.route.lead(sim.beast.x).cast_signed() - before > gain.cast_signed() * 8 / 10);
        told += 1;
    }
    assert!(told > 3);
}

/// The beast stands under ribs and is still too hot for the next stretch.
fn needs_shade(sim: &Sim, leg: &Leg) -> bool {
    let x = sim.beast.x;
    let ribs = sim.route.marks.iter().find(|mark| (mark.x - x).abs() < RIBS_HALF).map(|mark| mark.x);
    let next = sim.route.marks.iter().map(|mark| mark.x - RIBS_HALF).filter(|from| *from > x).min();
    let sun = ribs.map(|ribs| next.unwrap_or(leg.end()) - ribs - RIBS_HALF);
    let speed = leg.climbs(PACE_SPEED[2]);
    let warms = sun.map_or(0, |sun| sun / speed * (HEAT_SUN + HEAT_PACE[2]));
    // It also gets cooler while we walk out.
    let warms = warms + ribs.map_or(0, |ribs| (ribs + RIBS_HALF - x) / speed * HEAT_SHADE[1]);
    ribs.is_some_and(|ribs| x >= ribs - 20_000) && sim.lands.desert.heat + warms > HEAT_FELLS
}

/// Through the whole leg, with stops in the shade as long as the next stretch needs them.
fn cross(mut sim: Sim, leg: &Leg) -> (u32, u32, i32) {
    (sim.route.before, sim.route.leg, sim.route.next) = (Some(Biome::Meadow), *leg, None);
    (sim.beast.x, sim.route.frost_x) = (leg.start, leg.start - 9_000_000);
    sim.route.index += 1;
    sim.war.planned_for = sim.route.index;
    (sim.beast.wish_pause, sim.war.wyrm_leg) = (u32::MAX, u32::MAX);
    sim.war.plans.clear();
    sim.tales = Tales::new(i32::MAX, &[]);
    sim.sky.front = None;
    for mark in &mut sim.route.marks {
        mark.sleepers = 0;
    }
    let _ = sim.apply(&Command::SetPace { pace: Pace::Steady });
    let (mut stops, mut stood, mut hottest) = (0, 0, 0);
    while sim.beast.x < leg.end() - 20_000 {
        (sim.beast.satiety, sim.beast.stamina, sim.beast.anger) = (FULL, FULL, 0);
        // Clouds have a sign of their own.
        sim.sky.front = None;
        run(&mut sim, 1);
        hottest = hottest.max(sim.lands.desert.heat / 1_000);
        let waits = needs_shade(&sim, leg);
        let rests = sim.beast.pace == Pace::Rest;
        if waits != rests {
            stops += u32::from(waits);
            let _ = sim.apply(&Command::SetPace { pace: if waits { Pace::Rest } else { Pace::Steady } });
        }
        stood += u32::from(waits);
    }
    (stops, stood, hottest)
}

#[test]
fn whoever_stops_as_the_fork_has_told_gets_through_without_harm() {
    let mut stopped = 0;
    for mut sim in (0..14).filter_map(way_there) {
        sim.sky.time = NOON - 600;
        let leg = sim.route.newest_leg().0;
        // Told at the signpost, where the beast is now.
        let begins = (leg.start - sim.beast.x) / leg.climbs(PACE_SPEED[2]);
        let told = sim.catch_of(&leg).unwrap();
        sim.sky.time += begins.max(0).cast_unsigned();
        let (stops, stood, hottest) = cross(sim, &leg);
        let wrong = stood.abs_diff(told.ticks);
        assert!(wrong <= 60, "{stood} instead of {}", told.ticks);
        // A stop of a moment may turn out to be none.
        assert!(stops == told.stops || wrong <= 30 || told.ticks.max(stood) < 60, "{stops} stops, {stood}: {told:?}");
        assert!(hottest <= 730, "{hottest}");
        stopped += stops;
    }
    assert!(stopped > 5, "{stopped}");
}

/// From the signpost there and through with the strength the beast has, after a rest of
/// so many ticks. Ticks from border to border, and strength it has left, 0 if it drops.
fn walk_through(mut sim: Sim, leg: &Leg, rest: u32) -> (u32, i32) {
    (sim.beast.wish_pause, sim.war.wyrm_leg) = (u32::MAX, u32::MAX);
    sim.tales = Tales::new(i32::MAX, &[]);
    sim.route.frost_x = sim.beast.x - 9_000_000;
    let (mut took, mut rests) = (0, rest);
    while sim.beast.x < leg.end() - 10_000 {
        (sim.beast.satiety, sim.beast.anger, sim.sky.front) = (FULL, 0, None);
        sim.war.plans.clear();
        sim.route.sites.clear();
        for mark in &mut sim.route.marks {
            mark.sleepers = 0;
        }
        let there = sim.route.leg.start == leg.start;
        // A halt counts from where it stands.
        rests -= u32::from(rests > 0 && sim.beast.speed == 0);
        let pace = if rests > 0 || there && needs_shade(&sim, leg) { Pace::Rest } else { Pace::Steady };
        let _ = sim.apply(&Command::SetPace { pace });
        sim.step();
        took += u32::from(there);
        if sim.beast.motion == BeastMotion::Exhausted {
            return (took, 0);
        }
    }
    (took, sim.beast.stamina)
}

#[test]
fn a_tired_beast_gets_through_the_dunes_as_the_fork_has_told() {
    let (mut tired, mut told_so, mut warned) = (0, 0, 0);
    for (turn, sim) in (0..36).filter_map(way_there).enumerate() {
        for stamina in [150_000, 350_000, 600_000, 850_000] {
            let mut sim = sim.clone();
            (sim.beast.stamina, sim.sky.time) = (stamina, 400 * turn as u32 % DAY_TICKS);
            let leg = sim.route.newest_leg().0;
            let told = sim.catch_of(&leg).unwrap();
            let case = format!("{turn} with {stamina}: {told:?}");
            let (took, left) = walk_through(sim.clone(), &leg, told.rest);
            assert!(left > CROSSED_WITH / 2, "{case}: {left} left");
            let promised = leg.ticks() + told.ticks;
            assert!(took.abs_diff(promised) < 40 + promised / 25, "{case}: {took} instead of {promised}");
            tired += 1;
            if told.rest > 0 {
                told_so += 1;
                assert!(!told.suits, "{case}");
                // Nobody is sent to a long rest that is not needed. Whoever goes without comes to
                // the ribs at another hour, and may stand there for longer.
                let (_, left) = walk_through(sim, &leg, 0);
                assert!(left < CROSSED_WITH || told.rest < 150, "{case}: {left} left without a rest");
                warned += u32::from(left == 0);
            }
        }
    }
    assert!(tired > 60 && told_so > 20 && warned > 10, "{tired} ways, {told_so} rests, {warned} break downs");
}

#[test]
fn a_cool_hour_needs_fewer_stops_and_the_fork_says_so() {
    let mut sim = dunes(20_000, 0);
    let leg = crate::route::Leg { length: 2_800_000, start: sim.beast.x, steep: 0, ..sim.route.leg };
    let by_day = sim.catch_of(&leg).unwrap();
    assert!(by_day.stops > 0 && by_day.ticks > 0 && !by_day.suits && by_day.amount > 700, "{by_day:?}");
    sim.sky.time = MIDNIGHT - 400;
    let by_night = sim.catch_of(&leg).unwrap();
    assert!(by_night.stops < by_day.stops && by_night.amount < by_day.amount, "{by_night:?}");
}

// ----------------------------------------------------------- the mirages

fn mirage(sim: &mut Sim, ahead: i32) -> u32 {
    let id = site_ahead(sim, ahead);
    let site = sim.route.sites[0].clone();
    sim.route.sites = vec![Site { mirage: true, amount: 30, max: 30, ..site }];
    id
}

#[test]
fn whoever_goes_down_for_a_mirage_brings_back_sand() {
    let mut sim = dunes(20_000, 0);
    let site = mirage(&mut sim, 500);
    assert!(sim.hud().route.sites[0].mirage && sim.site(site).unwrap().mirage);
    sim.apply(&Command::MarkSite { site, on: true }).unwrap();
    let food = sim.stores.get(Good::Food);
    let grief = sim.grief;
    let names = (0..600).find_map(|_| {
        run(&mut sim, 1).into_iter().find_map(|event| match event {
            Event::MirageFades { names, .. } => Some(names),
            _ => None,
        })
    });
    assert!(names.is_some_and(|names| !names.is_empty()));
    assert!(sim.grief > grief && sim.route.sites.is_empty() && sim.stores.get(Good::Food) <= food);
    // They come home all the same.
    until(&mut sim, |sim| sim.people.iter().all(crate::people::Resident::on_back));
}

#[test]
fn a_mirage_nobody_goes_for_fades_from_close_by_and_at_night() {
    for (ahead, time) in [(400, NOON), (700, 2_195)] {
        let mut sim = dunes(20_000, 0);
        sim.sky.time = time;
        let site = mirage(&mut sim, ahead);
        run(&mut sim, 1);
        assert!(sim.site(site).is_some());
        let fades = until(&mut sim, |sim| sim.route.sites.is_empty());
        assert!(fades < 80, "{fades}");
        assert!(sim.take_events().contains(&Event::MirageFades { site, names: vec![] }));
    }
    // What was never in sight is not worth a word.
    let mut sim = dunes(20_000, 0);
    mirage(&mut sim, 2_000);
    sim.sky.time = MIDNIGHT;
    let events = run(&mut sim, 1);
    assert!(sim.route.sites.is_empty() && events.is_empty(), "{events:?}");
}

#[test]
fn nothing_shimmers_behind_whoever_waits_by_the_road() {
    for (beside, stays) in [(100, false), (200, true)] {
        let mut sim = dunes(20_000, 0);
        let site = mirage(&mut sim, 1_200);
        let x = sim.route.site(site).unwrap().x;
        sim.raise(Encounter::TheShip, x + beside * 1_000);
        assert_eq!(sim.route.site(site).is_some(), stays, "{beside}");
    }
}

#[test]
fn heat_goes_beyond_the_border_and_fades_there() {
    let mut sim = dunes(20_000, 0);
    sim.lands.desert.heat = HEAT_FELLS;
    (sim.route.before, sim.route.leg.biome) = (Some(Biome::Desert), Biome::Highland);
    sim.route.index += 1;
    sim.war.planned_for = sim.route.index;
    let hud = {
        run(&mut sim, 1);
        land(&sim)
    };
    assert_eq!((hud.gauge, hud.trend, hud.shade.is_none()), (Gauge::Heat, -30, true));
    run(&mut sim, 240);
    assert!(sim.hud().land.is_none() && sim.frame()[Head::Heat as usize] == -1);
}

#[test]
fn a_save_in_the_middle_of_it_goes_on_just_there() {
    let mut sim = dunes(200, 4);
    until(&mut sim, |sim| sim.beast.x >= sim.route.marks[0].x);
    go(&mut sim, Pace::Rest);
    until(&mut sim, |sim| sim.war.foes.iter().any(|foe| foe.aim == Aim::Rob));
    sim.take_events();
    let mut copy = Sim::load(&sim.save()).unwrap();
    for _ in 0..600 {
        sim.step();
        copy.step();
        assert_eq!(copy.take_events(), sim.take_events());
    }
    assert_eq!(copy.hash(), sim.hash());
}

// ------------------------------------------------------------ the advice

/// What a minute costs a town that gives these commands: life, provisions, and those who
/// do not come back. In many worlds, after the same beginning.
fn price(begin: impl Fn() -> Sim, deeds: &[(u32, Command)]) -> i32 {
    let minute = |seed: u32| {
        let mut sim = begin();
        sim.rng = Rng::new([seed, 7], 1);
        let (people, food) = (sim.people.len(), sim.stores.get(Good::Food));
        for tick in 0..600 {
            for (_, command) in deeds.iter().filter(|(at, _)| *at == tick) {
                let _ = sim.apply(command);
            }
            sim.step();
        }
        let alive = || sim.people.iter().filter(|person| person.gone.is_none());
        let hurt: i32 = alive().map(|person| (FULL - person.life) / 1_000).sum();
        hurt + 20 * (food - sim.stores.get(Good::Food)) + 3_000 * (people - alive().count()) as i32
    };
    (0..24).map(minute).sum::<i32>() / 24
}

/// The beast has rested under the ribs, and somebody has got up there.
fn woken() -> Sim {
    let mut sim = dunes(0, 6);
    sim.lands.desert.heat = HEAT_WARNS;
    go(&mut sim, Pace::Rest);
    until(&mut sim, |sim| dry(sim) > 0);
    sim.take_events();
    sim
}

const WALK: Command = Command::SetPace { pace: Pace::Steady };
const REST: Command = Command::SetPace { pace: Pace::Rest };

#[test]
fn whoever_walks_on_into_the_light_loses_less_than_whoever_stays_or_fights() {
    let walks = price(woken, &[(10, WALK)]);
    let fights = price(woken, &[(10, Command::Arms { on: true })]);
    let stays = price(woken, &[]);
    assert!(walks * 3 < fights * 2 && walks * 3 < stays * 2, "{walks} on the way, {fights} fighting, {stays} asleep");
}

#[test]
fn hooves_in_a_hurry_wake_whoever_lies_ahead_and_they_hold_on_to_the_legs() {
    let runs = |pace: Pace| {
        let mut sim = dunes(560, 6);
        go(&mut sim, pace);
        let first = until(&mut sim, |sim| dry(sim) > 0 || sim.route.marks[0].x + RIBS_HALF < sim.beast.x);
        let ahead = sim.route.marks[0].x - RIBS_HALF - sim.beast.x;
        let mut slowest = i32::MAX;
        for _ in 0..200 {
            sim.beast.anger = 0;
            sim.step();
            if sim.dry_cling() {
                slowest = slowest.min(sim.beast.speed);
            }
        }
        (first, ahead, slowest)
    };
    let (_, ahead, slowest) = runs(Pace::Fast);
    assert!((100_000..=DRY_HEARS_HOOVES).contains(&ahead), "they are up {ahead} before it gets there");
    assert!(slowest <= PACE_SPEED[1], "it runs on at {slowest} with them on its legs");
    let (_, ahead, slowest) = runs(Pace::Steady);
    assert!(ahead < 0 && slowest == i32::MAX, "whoever walks wakes nobody");
}

#[test]
fn whoever_stops_running_before_such_a_shade_loses_less() {
    // They hear it 320 units before the middle of the ribs.
    for ahead in [420, 560] {
        let arrives = || {
            let mut sim = dunes(ahead, 8);
            let _ = sim.apply(&Command::SetPace { pace: Pace::Fast });
            run(&mut sim, 20);
            sim
        };
        let (walks, runs) = (price(arrives, &[(1, WALK)]), price(arrives, &[]));
        assert!(walks * 2 < runs, "{ahead}: {walks} at a walk, {runs} in a hurry");
        // Even once they are up it is not too late.
        let risen = || {
            let mut sim = arrives();
            until(&mut sim, |sim| dry(sim) > 0);
            sim
        };
        let (walks, runs) = (price(risen, &[(8, WALK)]), price(risen, &[]));
        assert!(walks * 3 < runs * 2, "{ahead}, up: {walks} at a walk, {runs} in a hurry");
    }
}

#[test]
fn whoever_wants_to_stay_there_stomps_first() {
    let arrives = || {
        let mut sim = dunes(120, 6);
        until(&mut sim, |sim| sim.hud().war.blows.under_hooves > 1);
        sim
    };
    let stomps = price(arrives, &[(1, Command::Stomp), (STOMP_RISE.cast_unsigned() + 4, REST)]);
    let sleeps = price(arrives, &[(STOMP_RISE.cast_unsigned() + 4, REST)]);
    assert!(stomps * 5 < sleeps * 4, "{stomps} after a stomp, {sleeps} without");
}

#[test]
fn at_night_whoever_walks_leaves_them_behind_and_whoever_lies_there_has_visitors() {
    let night = || {
        let mut sim = dusk(-400, 900);
        sim.sky.time = MIDNIGHT - 300;
        go(&mut sim, Pace::Steady);
        sim
    };
    let (walks, rests) = (price(night, &[]), price(night, &[(1, REST)]));
    assert!(walks * 2 < rests, "{walks} on the way, {rests} asleep");
}

#[test]
fn a_rest_is_worth_the_way_to_the_shade() {
    // Tired in the sun: here, or under the ribs which are half a minute away.
    let strong = |walks: bool| {
        let mut sim = dunes(600, 0);
        sim.beast.stamina = 350_000;
        let pace = if walks { Pace::Steady } else { Pace::Rest };
        let _ = sim.apply(&Command::SetPace { pace });
        for tick in 1.. {
            (sim.beast.satiety, sim.beast.anger) = (FULL, 0);
            sim.step();
            if walks && sim.beast.x == sim.route.marks[0].x.min(sim.beast.x) && land(&sim).out.is_some() {
                let _ = sim.apply(&REST);
            }
            if sim.beast.stamina > 800_000 {
                return (tick, land(&sim).value, sim.lands.desert.sunk);
            }
        }
        unreachable!()
    };
    let ((walk, cool, _), (rest, hot, sunk)) = (strong(true), strong(false));
    assert!(walk < rest && cool < hot && (hot > 800 || sunk), "{walk} ticks to {cool}, {rest} ticks to {hot}");
}
