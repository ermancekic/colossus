//! Rules of the Dune Sea: heat and shade, those who lie in it, and what only seems
//! to be there.

use super::{game, newcomers, only_site, put, rich_game, run};
use crate::Sim;
use crate::api::*;
use crate::foes::Aim;
use crate::frame::Head;
use crate::route::{Landmark, Site};
use crate::sky::Front;
use crate::tales::Tales;
use crate::tuning::*;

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
    assert_eq!((land(&sim).trend, cause(&sim, LandCause::Shade)), (-70, Some(-70)));
    sim.route.marks = vec![Landmark::new(MarkKind::Ribs, x + 2 * RIBS_HALF)];
    go(&mut sim, Pace::Steady);
    until(&mut sim, |sim| land(sim).out.is_some());
    assert_eq!((land(&sim).trend, cause(&sim, LandCause::Shade)), (-15, Some(-15)));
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
    assert_eq!(powers(&sim), [1_800, 2_000, 0, 400]);
    sim.lands.desert.heat = HEAT_TELLS;
    let x = sim.beast.x;
    sim.route.marks = vec![Landmark::new(MarkKind::Ribs, x)];
    assert_eq!(powers(&sim), [1_000, 1_000, 1_000, 1_300]);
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
fn whoever_works_in_the_heat_drops_and_nobody_climbs_down_any_more() {
    let mut sim = dunes(20_000, 0);
    sim.lands.desert.heat = HEAT_FELLS;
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

// ------------------------------------------------------------ the shade

/// The first way into the dunes in this world, right behind the signpost.
fn way_there(seed: u32) -> Option<Sim> {
    let mut sim = Sim::new(&NewGame { seed: format!("dunes {seed}"), beast_name: String::new(), known: vec![] });
    while !sim.route.last_leg() {
        let desert = sim.route.options.iter().position(|leg| leg.biome == Biome::Desert);
        assert!(desert.is_none() || sim.route.index > 0, "there is no wood in there to build with");
        sim.route.choice = Some(desert.unwrap_or(0) as u8);
        sim.beast.x = sim.route.leg.end() - 1_000;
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
        assert!((MIRAGES.0..=MIRAGES.1).contains(&mirages), "{mirages}");
    }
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
fn at_night_they_come_out_of_the_shade_and_the_morning_sweeps_them_away() {
    let mut sim = dunes(700, 4);
    sim.sky.time = MIDNIGHT - 300;
    until(&mut sim, |sim| dry(sim) == 4);
    assert!(sim.route.marks[0].x - sim.beast.x > RIBS_HALF, "before we are there");
    until(&mut sim, |sim| sim.war.foes.iter().any(|foe| foe.aboard()));
    // Lanterns and starlight do them no harm.
    run(&mut sim, 40);
    assert!(dry(&sim) > 0);
    sim.sky.time = DAY_TICKS - 200;
    let told = land(&sim).light.unwrap();
    let light = until(&mut sim, |sim| land(sim).light == Some(0));
    assert!(told > 0 && light.abs_diff(told) <= 5, "{light} instead of {told}");
    until(&mut sim, |sim| dry(sim) == 0);
}

#[test]
fn the_frost_goes_around_the_dunes_as_the_fork_has_told() {
    let mut told = 0;
    for mut sim in (0..12).filter_map(way_there) {
        let gain = sim.catch_of(&sim.route.newest_leg().0).unwrap().gain;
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
